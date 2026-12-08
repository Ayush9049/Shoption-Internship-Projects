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
    StageTriggerEvent,
    LeadStatus,
    DialerSession,
    SessionStatus,
    CallCategory,
    NotConnectedSubReason,
    CallDisposition,
)
from app.modules.crm_stages.repository import LeadStageRepository
from app.modules.autodialer.service import AutodialerService
from app.core.datetime_utils import now_ist


@pytest_asyncio.fixture
async def crm_stages_tenant(db_session):
    tenant_url = "sqlite+aiosqlite:///./test_tenant_crm_stages.db"
    engine = create_async_engine(tenant_url, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(TenantBase.metadata.drop_all)
        await conn.run_sync(TenantBase.metadata.create_all)

    Session = async_sessionmaker(engine, expire_on_commit=False)
    async with Session() as session:
        # Seed default lead stages
        await LeadStageRepository.seed_default_stages(session)

        # Create Admin and Agent users
        admin = User(
            full_name="CRM Admin",
            email="crm_admin@test.com",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
        )
        agent = User(
            full_name="CRM Agent",
            email="crm_agent@test.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
        )
        session.add_all([admin, agent])
        await session.flush()

        # Create a test campaign
        now = now_ist()
        campaign = Campaign(
            name="Q4 Sales Campaign",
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

        # Create initial leads
        assigned_stage = await session.scalar(
            select(LeadStage).where(LeadStage.trigger_event == StageTriggerEvent.LEAD_UPLOADED.value)
        )
        lead_1 = Lead(
            campaign_id=campaign.id,
            assigned_user_id=agent.id,
            stage_id=assigned_stage.id if assigned_stage else None,
            first_name="Ramesh",
            last_name="Kumar",
            phone="+919876543210",
            status=LeadStatus.ASSIGNED.value,
        )
        lead_2 = Lead(
            campaign_id=campaign.id,
            assigned_user_id=agent.id,
            stage_id=assigned_stage.id if assigned_stage else None,
            first_name="Priya",
            last_name="Sharma",
            phone="+919876543211",
            status=LeadStatus.ASSIGNED.value,
        )
        session.add_all([lead_1, lead_2])
        await session.commit()

        u_admin_id = admin.id
        u_agent_id = agent.id
        c_id = campaign.id
        l1_id = lead_1.id
        l2_id = lead_2.id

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

    app.dependency_overrides[get_tenant_db] = _get_test_tenant_db

    yield {
        "admin_id": u_admin_id,
        "agent_id": u_agent_id,
        "campaign_id": c_id,
        "lead_1_id": l1_id,
        "lead_2_id": l2_id,
        "session_maker": Session,
    }

    await engine.dispose()
    app.dependency_overrides.pop(get_tenant_db, None)
    if os.path.exists("./test_tenant_crm_stages.db"):
        try:
            os.remove("./test_tenant_crm_stages.db")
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
async def test_triggers_discovery_api(client: AsyncClient, crm_stages_tenant):
    """Admin and UI can query all supported trigger events with metadata."""
    headers = _auth(crm_stages_tenant["admin_id"], "admin")
    res = await client.get("/api/v1/admin/lead-stages/triggers", headers=headers)
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data) >= 15

    categories = {t["category"] for t in data}
    assert "LIFECYCLE" in categories
    assert "TELEPHONY" in categories
    assert "DISPOSITION" in categories
    assert "AUTODIALER" in categories
    assert "MANUAL" in categories

    events = [t["trigger_event"] for t in data]
    assert "LEAD_UPLOADED" in events
    assert "CALL_CONNECTED" in events
    assert "CALL_BUSY" in events
    assert "CALL_UNREACHABLE" in events
    assert "DISP_INTERESTED" in events


@pytest.mark.asyncio
async def test_default_seeded_stages_list(client: AsyncClient, crm_stages_tenant):
    """Verify default seeded stages exist and display initial lead counts."""
    headers = _auth(crm_stages_tenant["admin_id"], "admin")
    res = await client.get("/api/v1/admin/lead-stages", headers=headers)
    assert res.status_code == 200
    stages = res.json()["data"]
    assert len(stages) >= 6

    slugs = [s["slug"] for s in stages]
    assert "assigned" in slugs
    assert "call_done" in slugs
    assert "busy_retry" in slugs

    # Assigned stage should count 2 leads seeded in fixture
    assigned_stage = next(s for s in stages if s["slug"] == "assigned")
    assert assigned_stage["lead_count"] == 2
    assert assigned_stage["is_default"] is True
    assert assigned_stage["is_system"] is True


@pytest.mark.asyncio
async def test_create_custom_stage_and_slug(client: AsyncClient, crm_stages_tenant):
    """Admin creates custom stage with custom color and trigger."""
    headers = _auth(crm_stages_tenant["admin_id"], "admin")
    payload = {
        "name": "High Priority Follow-up",
        "color_hex": "#ff5722",
        "order_index": 10,
        "is_default": False,
        "trigger_event": "NONE",
    }
    res = await client.post("/api/v1/admin/lead-stages", headers=headers, json=payload)
    assert res.status_code == 201
    stage = res.json()["data"]
    assert stage["name"] == "High Priority Follow-up"
    assert stage["slug"] == "high_priority_follow_up"
    assert stage["color_hex"] == "#FF5722"
    assert stage["trigger_event"] == "NONE"
    assert stage["is_system"] is False


@pytest.mark.asyncio
async def test_trigger_conflict_validation(client: AsyncClient, crm_stages_tenant):
    """Cannot map two stages to the same automated trigger."""
    headers = _auth(crm_stages_tenant["admin_id"], "admin")
    payload = {
        "name": "Another Upload Stage",
        "color_hex": "#3B82F6",
        "order_index": 11,
        "trigger_event": "LEAD_UPLOADED",  # Already claimed by 'Assigned'
    }
    res = await client.post("/api/v1/admin/lead-stages", headers=headers, json=payload)
    assert res.status_code == 409
    assert "already mapped to stage" in res.json()["detail"]


@pytest.mark.asyncio
async def test_update_and_reorder_stage(client: AsyncClient, crm_stages_tenant):
    """Admin updates name, color, and order index of a stage."""
    headers = _auth(crm_stages_tenant["admin_id"], "admin")
    # Fetch stages
    list_res = await client.get("/api/v1/admin/lead-stages", headers=headers)
    stage_id = list_res.json()["data"][0]["id"]

    update_payload = {
        "name": "Initial Leads Pool",
        "color_hex": "#6366F1",
        "order_index": 5,
    }
    res = await client.put(f"/api/v1/admin/lead-stages/{stage_id}", headers=headers, json=update_payload)
    assert res.status_code == 200
    updated = res.json()["data"]
    assert updated["name"] == "Initial Leads Pool"
    assert updated["color_hex"] == "#6366F1"
    assert updated["order_index"] == 5


@pytest.mark.asyncio
async def test_system_stage_cannot_be_deleted(client: AsyncClient, crm_stages_tenant):
    """Deleting a system stage raises 400 Bad Request."""
    headers = _auth(crm_stages_tenant["admin_id"], "admin")
    list_res = await client.get("/api/v1/admin/lead-stages", headers=headers)
    system_stage = next(s for s in list_res.json()["data"] if s["is_system"])

    del_res = await client.delete(f"/api/v1/admin/lead-stages/{system_stage['id']}", headers=headers)
    assert del_res.status_code == 400
    assert "cannot be deleted" in del_res.json()["detail"]


@pytest.mark.asyncio
async def test_delete_custom_stage_with_fallback(client: AsyncClient, crm_stages_tenant):
    """Deleting a custom stage moves its leads to fallback stage safely."""
    headers = _auth(crm_stages_tenant["admin_id"], "admin")

    # 1. Create custom stage
    create_res = await client.post(
        "/api/v1/admin/lead-stages",
        headers=headers,
        json={"name": "Temporary Bucket", "color_hex": "#AAAAAA", "trigger_event": "NONE"},
    )
    custom_stage_id = create_res.json()["data"]["id"]

    # 2. Move lead 1 to this custom stage
    lead_id = crm_stages_tenant["lead_1_id"]
    await client.patch(
        f"/api/v1/crm/leads/{lead_id}/stage",
        headers=headers,
        json={"stage_id": custom_stage_id},
    )

    # 3. Find fallback stage (Assigned)
    list_res = await client.get("/api/v1/admin/lead-stages", headers=headers)
    fallback_stage = next(s for s in list_res.json()["data"] if s["slug"] == "assigned")

    # 4. Delete custom stage with fallback
    del_res = await client.delete(
        f"/api/v1/admin/lead-stages/{custom_stage_id}?fallback_stage_id={fallback_stage['id']}",
        headers=headers,
    )
    assert del_res.status_code == 200

    # 5. Verify lead moved to fallback stage
    Session = crm_stages_tenant["session_maker"]
    async with Session() as session:
        lead = await session.scalar(select(Lead).where(Lead.id == lead_id))
        assert lead.stage_id == fallback_stage["id"]


@pytest.mark.asyncio
async def test_dynamic_kanban_board(client: AsyncClient, crm_stages_tenant):
    """CRM users can query the dynamic multi-column Kanban board."""
    headers = _auth(crm_stages_tenant["agent_id"], "employee")
    res = await client.get("/api/v1/crm/leads/kanban", headers=headers)
    assert res.status_code == 200
    board = res.json()
    assert board["success"] is True
    assert len(board["columns"]) >= 6

    # Verify column 1 contains our 2 leads
    assigned_col = next(c for c in board["columns"] if c["stage"]["slug"] == "assigned")
    assert assigned_col["total_leads"] == 2
    assert len(assigned_col["leads"]) == 2


@pytest.mark.asyncio
async def test_manual_lead_drag_and_drop_transition(client: AsyncClient, crm_stages_tenant):
    """Representative can drag-and-drop a lead to another bucket."""
    headers = _auth(crm_stages_tenant["agent_id"], "employee")
    lead_id = crm_stages_tenant["lead_1_id"]

    # Get 'call_done' stage ID
    stages_res = await client.get("/api/v1/crm/lead-stages", headers=headers)
    call_done_stage = next(s for s in stages_res.json()["data"] if s["slug"] == "call_done")

    patch_res = await client.patch(
        f"/api/v1/crm/leads/{lead_id}/stage",
        headers=headers,
        json={"stage_id": call_done_stage["id"], "notes": "Customer requested demo"},
    )
    assert patch_res.status_code == 200
    data = patch_res.json()
    assert data["new_stage_id"] == call_done_stage["id"]
    assert data["new_stage_name"] == call_done_stage["name"]

    # Verify in DB
    Session = crm_stages_tenant["session_maker"]
    async with Session() as session:
        lead = await session.scalar(select(Lead).where(Lead.id == lead_id))
        assert lead.stage_id == call_done_stage["id"]
        assert "Customer requested demo" in lead.notes


@pytest.mark.asyncio
async def test_automated_stage_transition_on_call_outcomes(client: AsyncClient, crm_stages_tenant):
    """
    Automated Engine Hook Verification:
    When a call log outcome is submitted (Connected, Busy, Unreachable, or Disposition),
    the system automatically routes the lead into the corresponding stage bucket!
    """
    Session = crm_stages_tenant["session_maker"]
    admin_id = crm_stages_tenant["admin_id"]
    agent_id = crm_stages_tenant["agent_id"]
    campaign_id = crm_stages_tenant["campaign_id"]
    lead_id = crm_stages_tenant["lead_2_id"]

    # 1. Start a dialer session & checkout lead
    async with Session() as session:
        agent_user = await session.scalar(select(User).where(User.id == agent_id))
        now = now_ist()
        session_obj = DialerSession(
            campaign_id=campaign_id,
            user_id=agent_id,
            status=SessionStatus.RUNNING.value,
            started_at=now,
            expires_at=now + timedelta(hours=2),
            config_snapshot={"max_retries": 3, "retry_gap_minutes": 60, "call_gap_seconds": 30},
        )
        session.add(session_obj)
        await session.commit()
        s_id = session_obj.id

    # Checkout next lead
    async with Session() as session:
        agent_user = await session.scalar(select(User).where(User.id == agent_id))
        checkout = await AutodialerService.get_next_lead(session, s_id, agent_user)
        assert checkout["has_lead"] is True
        target_lead_id = checkout["lead"]["id"]
        reservation_id = checkout["reservation"]["reservation_id"]

        # Check lead moved to 'dialing' stage!
        dialing_stage = await session.scalar(
            select(LeadStage).where(LeadStage.trigger_event == StageTriggerEvent.CALL_DIALING.value)
        )
        lead = await session.scalar(select(Lead).where(Lead.id == target_lead_id))
        assert lead.stage_id == dialing_stage.id

    # 2. Log outcome as CONNECTED (call done)
    async with Session() as session:
        agent_user = await session.scalar(select(User).where(User.id == agent_id))
        log_res = await AutodialerService.log_call_outcome(
            db=session,
            session_id=s_id,
            agent=agent_user,
            lead_id=target_lead_id,
            reservation_id=reservation_id,
            call_category=CallCategory.CONNECTED.value,
            call_sub_reason=None,
            system_detected_outcome="connected",
            duration_seconds=45,
            disposition=CallDisposition.CONVERTED.value,
            notes="Customer signed contract",
            callback_requested_at=None,
        )
        await session.commit()

        # Check lead automatically moved to 'call_done' stage bucket!
        call_done_stage = await session.scalar(
            select(LeadStage).where(LeadStage.trigger_event == StageTriggerEvent.CALL_CONNECTED.value)
        )
        lead = await session.scalar(select(Lead).where(Lead.id == target_lead_id))
        assert lead.stage_id == call_done_stage.id
