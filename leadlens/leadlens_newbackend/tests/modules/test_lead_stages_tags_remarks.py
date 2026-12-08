import pytest
import pytest_asyncio
import os
from datetime import timedelta
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from app.core.database import TenantBase, tenant_db_manager
from app.core.security import create_access_token
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.autodialer.models import (
    LeadStage,
    Lead,
    Campaign,
    CampaignStatus,
    StageBehavior,
    StageTriggerEvent,
    LeadStatus,
    DialerSession,
    SessionStatus,
    LeadTag,
    LeadTagLink,
    LeadRemark,
    LeadStageHistory,
)
from app.modules.crm_stages.repository import LeadStageRepository
from app.modules.autodialer.service import AutodialerService
from app.modules.autodialer.repository import AutodialerRepository
from app.modules.master_settings.repository import MasterSettingsRepository
from app.modules.master_settings.service import MasterSettingsService
from app.modules.autodialer.dependencies import require_dialer_agent, require_dialer_manager, DialerUserContext
from app.core.datetime_utils import now_ist


@pytest_asyncio.fixture
async def stages_tags_remarks_tenant(db_session):
    tenant_url = "sqlite+aiosqlite:///./test_tenant_stages_tags_remarks.db"
    engine = create_async_engine(tenant_url, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(TenantBase.metadata.drop_all)
        await conn.run_sync(TenantBase.metadata.create_all)

    Session = async_sessionmaker(engine, expire_on_commit=False)
    async with Session() as session:
        # Seed default settings in tenant
        await MasterSettingsRepository.seed_default_definitions(session)

        # Create Admin and Agent users
        admin = User(
            full_name="CRM Admin",
            email="stages_admin@test.com",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
        )
        agent = User(
            full_name="CRM Agent",
            email="stages_agent@test.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
        )
        session.add_all([admin, agent])
        await session.flush()

        # Create test campaign
        now = now_ist()
        campaign = Campaign(
            name="Q4 Enterprise Campaign",
            status=CampaignStatus.ONGOING.value,
            start_date=now.date(),
            end_date=now.date(),
            calling_hours_start="09:00",
            calling_hours_end="20:00",
            created_by=admin.id,
            created_at=now,
            updated_at=now,
        )
        session.add(campaign)
        await session.flush()

        # Seed initial stage
        new_stage = LeadStage(
            name="New Lead",
            slug="new-lead",
            behavior=StageBehavior.NONE.value,
            sort_order=1,
            is_active=True,
            is_system=True,
            color="#3B82F6",
        )
        session.add(new_stage)
        await session.flush()

        # Seed test leads assigned to agent
        lead_1 = Lead(
            campaign_id=campaign.id,
            assigned_user_id=agent.id,
            stage_id=new_stage.id,
            first_name="Alice",
            last_name="Johnson",
            phone="+919876543210",
            status=LeadStatus.ASSIGNED.value,
        )
        lead_2 = Lead(
            campaign_id=campaign.id,
            assigned_user_id=agent.id,
            stage_id=new_stage.id,
            first_name="Bob",
            last_name="Smith",
            phone="+919876543211",
            status=LeadStatus.ASSIGNED.value,
        )
        lead_3 = Lead(
            campaign_id=campaign.id,
            assigned_user_id=agent.id,
            stage_id=new_stage.id,
            first_name="Charlie",
            last_name="Brown",
            phone="+919876543212",
            status=LeadStatus.ASSIGNED.value,
        )
        session.add_all([lead_1, lead_2, lead_3])
        await session.commit()

        u_admin_id = admin.id
        u_agent_id = agent.id
        c_id = campaign.id
        l1_id = lead_1.id
        l2_id = lead_2.id
        l3_id = lead_3.id
        s_id = new_stage.id

    tenant_db_manager._sessionmaker_cache[tenant_url] = Session
    tenant_db_manager._engine_cache[tenant_url] = engine

    from app.modules.hierarchy.dependencies import get_tenant_db
    from app.main import app

    async def _get_test_tenant_db():
        async with Session() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    async def _mock_require_dialer_agent():
        async with Session() as session:
            u = await session.get(User, u_agent_id)
            return DialerUserContext(user=u, db=session, scope="own", allowed_user_ids=[u_agent_id])

    async def _mock_require_dialer_manager():
        async with Session() as session:
            u = await session.get(User, u_admin_id)
            return DialerUserContext(user=u, db=session, scope="all", allowed_user_ids=None)

    app.dependency_overrides[get_tenant_db] = _get_test_tenant_db
    app.dependency_overrides[require_dialer_agent] = _mock_require_dialer_agent
    app.dependency_overrides[require_dialer_manager] = _mock_require_dialer_manager

    yield {
        "admin_id": u_admin_id,
        "agent_id": u_agent_id,
        "campaign_id": c_id,
        "lead_1_id": l1_id,
        "lead_2_id": l2_id,
        "lead_3_id": l3_id,
        "initial_stage_id": s_id,
        "session_maker": Session,
    }

    await engine.dispose()
    app.dependency_overrides.pop(get_tenant_db, None)
    app.dependency_overrides.pop(require_dialer_agent, None)
    app.dependency_overrides.pop(require_dialer_manager, None)
    if os.path.exists("./test_tenant_stages_tags_remarks.db"):
        try:
            os.remove("./test_tenant_stages_tags_remarks.db")
        except OSError:
            pass


def _auth(user_id: int, role: str) -> dict:
    token = create_access_token({
        "sub": str(user_id),
        "org_id": 1,
        "role": role.lower(),
        "scope": "full_access",
    })
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


# ==============================================================================
# TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_standard_set_loading_and_reorder(client: AsyncClient, stages_tags_remarks_tenant):
    """Admin can load the standard stages set and reorder them."""
    headers = _auth(stages_tags_remarks_tenant["admin_id"], "admin")

    res = await client.post("/api/v1/admin/lead-stages/load-standard-set", headers=headers)
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data) >= 6

    stage_names = [s["name"] for s in data]
    assert any("Follow Up" in n for n in stage_names)
    assert any("Converted" in n for n in stage_names)
    assert any("Do Not Call" in n for n in stage_names)

    # Check Follow Up behavior and sort_order
    follow_up = next(s for s in data if "Follow Up" in s["name"])
    assert follow_up["behavior"] == "followup"

    # Check Do Not Call behavior
    dnc = next(s for s in data if "Do Not Call" in s["name"])
    assert dnc["behavior"] == "do_not_call"

    # Reorder stages
    stage_ids = [s["id"] for s in data]
    reordered_ids = list(reversed(stage_ids))
    reorder_payload = {
        "items": [{"id": s_id, "sort_order": idx + 1} for idx, s_id in enumerate(reordered_ids)]
    }
    reorder_res = await client.patch(
        "/api/v1/admin/lead-stages/reorder", json=reorder_payload, headers=headers
    )
    assert reorder_res.status_code == 200
    reordered_data = reorder_res.json()["data"]
    assert reordered_data[0]["id"] == reordered_ids[0]
    assert reordered_data[0]["sort_order"] == 1


@pytest.mark.asyncio
async def test_stage_behavior_followup_gating(client: AsyncClient, stages_tags_remarks_tenant):
    """Transitioning to a followup stage requires a valid callback_at between 5min and 30days."""
    admin_headers = _auth(stages_tags_remarks_tenant["admin_id"], "admin")
    agent_headers = _auth(stages_tags_remarks_tenant["agent_id"], "employee")
    lead_id = stages_tags_remarks_tenant["lead_1_id"]

    # 1. Create a stage with behavior="followup"
    create_stage_res = await client.post(
        "/api/v1/admin/lead-stages",
        json={
            "name": "Callback Requested",
            "behavior": "followup",
            "color": "#F59E0B",
            "sort_order": 2,
        },
        headers=admin_headers,
    )
    assert create_stage_res.status_code in [200, 201]
    followup_stage_id = create_stage_res.json()["data"]["id"]

    # 2. Attempt transition without callback_at -> 422
    fail_res_1 = await client.patch(
        f"/api/v1/autodialer/leads/{lead_id}/stage",
        json={"stage_id": followup_stage_id},
        headers=agent_headers,
    )
    assert fail_res_1.status_code == 422
    assert fail_res_1.json()["code"] == "CALLBACK_REQUIRED"

    # 3. Attempt transition with callback_at in past -> 422
    past_time = (now_ist() - timedelta(minutes=10)).isoformat()
    fail_res_2 = await client.patch(
        f"/api/v1/autodialer/leads/{lead_id}/stage",
        json={"stage_id": followup_stage_id, "callback_at": past_time},
        headers=agent_headers,
    )
    assert fail_res_2.status_code == 422
    assert fail_res_2.json()["code"] == "CALLBACK_OUT_OF_RANGE"

    # 4. Valid callback_at (now + 2 hours) -> succeeds
    valid_time = (now_ist() + timedelta(hours=2)).isoformat()
    success_res = await client.patch(
        f"/api/v1/autodialer/leads/{lead_id}/stage",
        json={"stage_id": followup_stage_id, "callback_at": valid_time},
        headers=agent_headers,
    )
    assert success_res.status_code == 200
    res_data = success_res.json()
    assert res_data["new_stage_id"] == followup_stage_id
    assert res_data["behavior"] == "followup"

    # Verify lead.retry_after in DB
    Session = stages_tags_remarks_tenant["session_maker"]
    async with Session() as session:
        lead = await session.scalar(select(Lead).where(Lead.id == lead_id))
        assert lead.stage_id == followup_stage_id
        assert lead.retry_after is not None


@pytest.mark.asyncio
async def test_stage_behavior_stop_dialing_and_dnc(client: AsyncClient, stages_tags_remarks_tenant):
    """stop_dialing and do_not_call mark dialer_blocked=True and exclude from next-lead checkout."""
    admin_headers = _auth(stages_tags_remarks_tenant["admin_id"], "admin")
    agent_headers = _auth(stages_tags_remarks_tenant["agent_id"], "employee")
    lead_1_id = stages_tags_remarks_tenant["lead_1_id"]
    lead_2_id = stages_tags_remarks_tenant["lead_2_id"]

    # Create Stop Dialing Stage
    stop_res = await client.post(
        "/api/v1/admin/lead-stages",
        json={"name": "Deal Closed Won", "behavior": "stop_dialing", "color": "#10B981"},
        headers=admin_headers,
    )
    assert stop_res.status_code in [200, 201]
    stop_stage_id = stop_res.json()["data"]["id"]

    # Create DNC Stage
    dnc_res = await client.post(
        "/api/v1/admin/lead-stages",
        json={"name": "Blacklisted / DNC", "behavior": "do_not_call", "color": "#EF4444"},
        headers=admin_headers,
    )
    assert dnc_res.status_code in [200, 201]
    dnc_stage_id = dnc_res.json()["data"]["id"]

    # Move Lead 1 to Stop Dialing
    t1 = await client.patch(
        f"/api/v1/autodialer/leads/{lead_1_id}/stage",
        json={"stage_id": stop_stage_id},
        headers=agent_headers,
    )
    assert t1.status_code == 200

    # Move Lead 2 to DNC
    t2 = await client.patch(
        f"/api/v1/autodialer/leads/{lead_2_id}/stage",
        json={"stage_id": dnc_stage_id},
        headers=agent_headers,
    )
    assert t2.status_code == 200

    Session = stages_tags_remarks_tenant["session_maker"]
    async with Session() as session:
        lead_1 = await session.scalar(select(Lead).where(Lead.id == lead_1_id))
        assert lead_1.dialer_blocked is True
        assert lead_1.status == LeadStatus.CALL_DONE.value

        lead_2 = await session.scalar(select(Lead).where(Lead.id == lead_2_id))
        assert lead_2.dialer_blocked is True
        assert lead_2.dnc_flagged is True
        assert lead_2.status == LeadStatus.CALL_DONE.value


@pytest.mark.asyncio
async def test_stage_requires_remark_enforcement(client: AsyncClient, stages_tags_remarks_tenant):
    """If a stage requires a remark, transition without remark returns 422 REMARK_REQUIRED."""
    admin_headers = _auth(stages_tags_remarks_tenant["admin_id"], "admin")
    agent_headers = _auth(stages_tags_remarks_tenant["agent_id"], "employee")
    lead_id = stages_tags_remarks_tenant["lead_3_id"]

    # Create stage with requires_remark=True
    res = await client.post(
        "/api/v1/admin/lead-stages",
        json={
            "name": "Lost to Competitor",
            "behavior": "stop_dialing",
            "requires_remark": True,
            "color": "#6B7280",
        },
        headers=admin_headers,
    )
    assert res.status_code in [200, 201]
    req_stage_id = res.json()["data"]["id"]

    # Attempt transition without remark -> 422
    fail_res = await client.patch(
        f"/api/v1/autodialer/leads/{lead_id}/stage",
        json={"stage_id": req_stage_id},
        headers=agent_headers,
    )
    assert fail_res.status_code == 422
    assert fail_res.json()["code"] == "REMARK_REQUIRED"

    # Transition with remark -> 200
    success_res = await client.patch(
        f"/api/v1/autodialer/leads/{lead_id}/stage",
        json={"stage_id": req_stage_id, "remark": "Client chose Acme Corp due to pricing"},
        headers=agent_headers,
    )
    assert success_res.status_code == 200

    # Verify remark is stored in LeadRemark
    Session = stages_tags_remarks_tenant["session_maker"]
    async with Session() as session:
        remark = await session.scalar(select(LeadRemark).where(LeadRemark.lead_id == lead_id))
        assert remark is not None
        assert "Acme Corp" in remark.remark


@pytest.mark.asyncio
async def test_tags_lifecycle_and_creation_policy(client: AsyncClient, stages_tags_remarks_tenant):
    """Tag creation policy via allow_user_created_tags master setting, attach, and merge."""
    admin_headers = _auth(stages_tags_remarks_tenant["admin_id"], "admin")
    agent_headers = _auth(stages_tags_remarks_tenant["agent_id"], "employee")
    lead_1_id = stages_tags_remarks_tenant["lead_1_id"]
    lead_2_id = stages_tags_remarks_tenant["lead_2_id"]
    Session = stages_tags_remarks_tenant["session_maker"]

    # 1. Admin creates tags
    t1_res = await client.post(
        "/api/v1/admin/tags",
        json={"name": "High Value", "color": "#10B981"},
        headers=admin_headers,
    )
    assert t1_res.status_code in [200, 201]
    tag_1_id = t1_res.json()["data"]["id"]

    t2_res = await client.post(
        "/api/v1/admin/tags",
        json={"name": "Enterprise", "color": "#6366F1"},
        headers=admin_headers,
    )
    assert t2_res.status_code in [200, 201]
    tag_2_id = t2_res.json()["data"]["id"]

    # 2. Attach existing tag to Lead 1
    attach_res = await client.post(
        f"/api/v1/autodialer/leads/{lead_1_id}/tags",
        json={"tag_ids": [tag_1_id]},
        headers=agent_headers,
    )
    assert attach_res.status_code == 200
    assert any(t["id"] == tag_1_id for t in attach_res.json()["tags"])

    # 3. Attach tag 2 to Lead 2
    await client.post(
        f"/api/v1/autodialer/leads/{lead_2_id}/tags",
        json={"tag_ids": [tag_2_id]},
        headers=agent_headers,
    )

    # 4. Agent attempts creating a new tag on the fly when setting is disabled
    async with Session() as session:
        await MasterSettingsService.update_global_settings(
            session, {"allow_user_created_tags": False}, updated_by_id=stages_tags_remarks_tenant["admin_id"]
        )
        await session.commit()

    agent_create_fail = await client.post(
        f"/api/v1/autodialer/leads/{lead_1_id}/tags",
        json={"tag_names": ["VIP Customer"]},
        headers=agent_headers,
    )
    assert agent_create_fail.status_code == 403
    assert agent_create_fail.json()["code"] == "TAG_CREATION_NOT_ALLOWED"

    # 5. Enable allow_user_created_tags and try again
    async with Session() as session:
        await MasterSettingsService.update_global_settings(
            session, {"allow_user_created_tags": True}, updated_by_id=stages_tags_remarks_tenant["admin_id"]
        )
        await session.commit()

    agent_create_ok = await client.post(
        f"/api/v1/autodialer/leads/{lead_1_id}/tags",
        json={"tag_names": ["VIP Customer"]},
        headers=agent_headers,
    )
    assert agent_create_ok.status_code == 200
    assert any(t["name"] == "VIP Customer" for t in agent_create_ok.json()["tags"])

    # 6. Admin merges Tag 1 ("High Value") into Tag 2 ("Enterprise")
    merge_res = await client.post(
        "/api/v1/admin/tags/merge",
        json={"source_tag_id": tag_1_id, "target_tag_id": tag_2_id},
        headers=admin_headers,
    )
    assert merge_res.status_code == 200

    # Verify Lead 1 now has Tag 2
    async with Session() as session:
        link = await session.scalar(
            select(LeadTagLink).where(LeadTagLink.lead_id == lead_1_id, LeadTagLink.tag_id == tag_2_id)
        )
        assert link is not None
        # Tag 1 was deleted
        old_tag = await session.scalar(select(LeadTag).where(LeadTag.id == tag_1_id))
        assert old_tag is None


@pytest.mark.asyncio
async def test_remarks_and_unified_timeline(client: AsyncClient, stages_tags_remarks_tenant):
    """Remarks can be added and appear in the unified chronological timeline."""
    agent_headers = _auth(stages_tags_remarks_tenant["agent_id"], "employee")
    lead_id = stages_tags_remarks_tenant["lead_1_id"]

    # 1. Add remark
    remark_res = await client.post(
        f"/api/v1/autodialer/leads/{lead_id}/remarks",
        json={"remark": "Customer expressed strong interest in annual contract."},
        headers=agent_headers,
    )
    assert remark_res.status_code in [200, 201]
    r_data = remark_res.json()
    assert "annual contract" in r_data["remark"]
    assert r_data["user_name"] == "CRM Agent"

    # 2. Get remarks list
    list_res = await client.get(
        f"/api/v1/autodialer/leads/{lead_id}/remarks",
        headers=agent_headers,
    )
    assert list_res.status_code == 200
    assert len(list_res.json()["data"]) >= 1

    # 3. Get unified timeline
    timeline_res = await client.get(
        f"/api/v1/autodialer/leads/{lead_id}/timeline",
        headers=agent_headers,
    )
    assert timeline_res.status_code == 200
    timeline = timeline_res.json()["timeline"]
    event_types = [item["event_type"] for item in timeline]
    assert "remark" in event_types


@pytest.mark.asyncio
async def test_dialer_queue_excludes_blocked_and_dnc_leads(stages_tags_remarks_tenant):
    """Checkout next lead and pending count exclude dialer_blocked and dnc_flagged leads."""
    Session = stages_tags_remarks_tenant["session_maker"]
    campaign_id = stages_tags_remarks_tenant["campaign_id"]
    agent_id = stages_tags_remarks_tenant["agent_id"]

    async with Session() as session:
        # Create active dialer session
        now = now_ist()
        ds = DialerSession(
            campaign_id=campaign_id,
            user_id=agent_id,
            status=SessionStatus.RUNNING.value,
            started_at=now,
            expires_at=now + timedelta(hours=8),
            config_snapshot={
                "calling_hours_start": "00:00",
                "calling_hours_end": "23:59",
                "call_gap_seconds": 0,
            },
        )
        session.add(ds)
        await session.flush()
        session_id = ds.id

        # Flag lead 1 as dialer_blocked, lead 2 as dnc_flagged
        l1 = await session.scalar(select(Lead).where(Lead.id == stages_tags_remarks_tenant["lead_1_id"]))
        l1.dialer_blocked = True
        l2 = await session.scalar(select(Lead).where(Lead.id == stages_tags_remarks_tenant["lead_2_id"]))
        l2.dnc_flagged = True
        await session.commit()

        # Check pending count for agent: only lead 3 is dialable!
        pending_count = await AutodialerRepository.count_pending_leads_for_agent(session, agent_id, campaign_id)
        assert pending_count == 1

        agent_user = await session.scalar(select(User).where(User.id == agent_id))
        # Checkout next lead: must return Lead 3
        checkout = await AutodialerService.get_next_lead(session, session_id, agent_user)
        assert checkout["has_lead"] is True
        assert checkout["lead"]["id"] == stages_tags_remarks_tenant["lead_3_id"]
