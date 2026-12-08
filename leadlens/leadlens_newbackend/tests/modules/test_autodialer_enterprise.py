import io
import uuid
from datetime import datetime, timezone, timedelta, date
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.database import TenantBase, tenant_db_manager
from app.core.security import create_access_token
from app.core.datetime_utils import now_ist
from app.modules.organizations.models import Organization
from app.modules.payment_flow.models import Plan, PlanFeature
from app.modules.hierarchy.models import Designation
from app.modules.master_settings.repository import MasterSettingsRepository
from app.modules.payment_flow.service import seed_plans_and_pricing, activate_subscription
from app.modules.tenant_users.models import User, TenantUserStatus, UserRole
from app.modules.hierarchy.service import seed_permissions
from app.modules.autodialer.models import (
    Campaign,
    Lead,
    DialerSession,
    LeadStatus,
    SessionStatus,
    CallCategory,
    NotConnectedSubReason,
    CallDisposition,
)


@pytest_asyncio.fixture
async def setup_autodialer_tenant(client: AsyncClient, db_session):
    """
    Sets up a tenant with a super admin and a regular employee agent,
    provisions tenant tables, and returns auth tokens for both.
    """
    await seed_plans_and_pricing(db_session)

    # Find plan with auto_dialer feature
    plan_stmt = select(Plan.id).join(PlanFeature, Plan.id == PlanFeature.plan_id).where(PlanFeature.feature_key == "auto_dialer")
    silver_plan_id = (await db_session.execute(plan_stmt)).scalars().first()

    uid = uuid.uuid4().hex[:6]
    admin_email = f"dialer_admin_{uid}@testcorp.com"
    agent_email = f"dialer_agent_{uid}@testcorp.com"
    org_name = f"Dialer Corp {uid}"
    digits = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits}A1Z9"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Dialer Admin",
        "email": admin_email,
        "phone": "+919876543210",
    })
    req_id = reg_res.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token_owner = owner_login.json()["access_token"]

    approve_res = await client.post(
        f"/owner/registrations/{req_id}/approve",
        headers={"Authorization": f"Bearer {token_owner}"}
    )
    org_id = approve_res.json()["organization_id"]

    # Activate organization subscription
    await activate_subscription(db_session, org_id, amount=999.00, gateway="mock")

    # Provision tenant tables
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        engine = tenant_session.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(tenant_session)
        await MasterSettingsRepository.seed_default_definitions(tenant_session)
        await tenant_session.flush()

        # Admin user
        user_res = await tenant_session.execute(select(User).where(User.email == admin_email))
        super_admin = user_res.scalar_one()
        super_admin.plan_id = silver_plan_id

        # Ensure system designation for super_admin
        desig_res = await tenant_session.execute(select(Designation).where(Designation.is_system == True))
        system_desig = desig_res.scalar_one_or_none()
        if not system_desig:
            system_desig = Designation(title="Super Admin", level=0, is_system=True)
            tenant_session.add(system_desig)
            await tenant_session.flush()
        super_admin.designation_id = system_desig.id

        # Agent user
        agent = User(
            full_name="Agent Rajesh",
            email=agent_email,
            phone="+919811122233",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            plan_id=silver_plan_id,
        )
        tenant_session.add(agent)
        await tenant_session.flush()

        admin_id = super_admin.id
        agent_id = agent.id
        await tenant_session.commit()

    admin_token = create_access_token({
        "sub": str(admin_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "super_admin",
    })

    agent_token = create_access_token({
        "sub": str(agent_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "employee",
    })

    return {
        "org_id": org_id,
        "admin_id": admin_id,
        "admin_token": admin_token,
        "agent_id": agent_id,
        "agent_token": agent_token,
        "silver_plan_id": silver_plan_id,
    }


# ==============================================================================
# TEST 1: MASTER CONFIG GET & UPDATE
# ==============================================================================

@pytest.mark.asyncio
async def test_master_config_lifecycle(client: AsyncClient, setup_autodialer_tenant):
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_headers = {"Authorization": f"Bearer {data['agent_token']}"}

    # 1. Admin gets default master config
    get_res = await client.get("/api/v1/admin/autodialer/config", headers=admin_headers)
    assert get_res.status_code == 200
    cfg = get_res.json()
    assert cfg["calling_hours_start"] in ["10:00", "09:30"]
    assert cfg["calling_hours_end"] in ["19:00", "18:30", "20:00"]
    assert cfg["call_gap_seconds"] in [30, 15, 45]

    # 2. Super Admin updates master config
    update_res = await client.put(
        "/api/v1/admin/autodialer/config",
        headers=admin_headers,
        json={
            "calling_hours_start": "09:30",
            "calling_hours_end": "20:00",
            "call_gap_seconds": 45,
            "max_retries": 5,
        },
    )
    assert update_res.status_code == 200
    updated_cfg = update_res.json()
    assert updated_cfg["calling_hours_start"] == "09:30"
    assert updated_cfg["calling_hours_end"] == "20:00"
    assert updated_cfg["call_gap_seconds"] == 45
    assert updated_cfg["max_retries"] == 5

    # 3. Employee/Agent forbidden from accessing admin master config
    agent_get = await client.get("/api/v1/admin/autodialer/config", headers=agent_headers)
    assert agent_get.status_code == 403


# ==============================================================================
# TEST 2: CAMPAIGN CREATE, UPDATE, AND DELETE
# ==============================================================================

@pytest.mark.asyncio
async def test_campaign_admin_crud(client: AsyncClient, setup_autodialer_tenant):
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_id = data["agent_id"]

    # 1. Create Campaign scoped to agent
    create_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Festival Personal Loan Outreach",
            "description": "Diwali campaign for pre-approved loans",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=30)),
            "calling_hours_start": "10:00",
            "calling_hours_end": "19:00",
            "call_gap_seconds": 25,
            "assigned_user_ids": [agent_id],
        },
    )
    assert create_res.status_code == 201
    camp = create_res.json()
    camp_id = camp["id"]
    assert camp["name"] == "Festival Personal Loan Outreach"
    assert camp["assigned_to_all"] is False
    assert camp["assigned_agents_count"] == 1

    # 2. Update Campaign timings and convert to assigned_to_all
    update_res = await client.put(
        f"/api/v1/admin/campaigns/{camp_id}",
        headers=admin_headers,
        json={
            "calling_hours_end": "20:30",
            "assigned_user_ids": [],
        },
    )
    assert update_res.status_code == 200
    updated = update_res.json()
    assert updated["calling_hours_end"] == "20:30"
    assert updated["assigned_to_all"] is True

    # 3. Delete Campaign requires reason
    del_fail = await client.request(
        "DELETE",
        f"/api/v1/admin/campaigns/{camp_id}",
        headers=admin_headers,
        json={"reason": ""},  # empty reason
    )
    assert del_fail.status_code == 422 or del_fail.status_code == 400

    del_success = await client.request(
        "DELETE",
        f"/api/v1/admin/campaigns/{camp_id}",
        headers=admin_headers,
        json={"reason": "Campaign targets achieved ahead of schedule", "notify_agents": False},
    )
    assert del_success.status_code == 200
    del_resp = del_success.json()
    assert del_resp["status"] == "deleted"
    assert del_resp["deletion_reason"] == "Campaign targets achieved ahead of schedule"


# ==============================================================================
# TEST 3: TWO-STEP LEAD UPLOAD & ROUND-ROBIN DISTRIBUTION
# ==============================================================================

@pytest.mark.asyncio
async def test_two_step_lead_upload_and_distribution(client: AsyncClient, setup_autodialer_tenant):
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_id = data["agent_id"]

    # 1. Create a campaign
    camp_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Auto Loan Drive",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=15)),
            "assigned_user_ids": [agent_id],
        },
    )
    camp_id = camp_res.json()["id"]

    # 2. Step 1: Detect Columns from CSV
    csv_content = (
        "Customer Name,Contact Number,City,Product\n"
        "Suresh Kumar,9876543210,Mumbai,Car Loan\n"
        "Anita Roy,9812345678,Pune,Two Wheeler Loan\n"
        "Ravi Verma,9876543210,Delhi,Car Loan\n"  # Duplicate phone
    )
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    detect_res = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/detect-columns",
        headers=admin_headers,
        files=files,
    )
    assert detect_res.status_code == 200
    det = detect_res.json()
    assert det["total_rows_detected"] == 3
    assert "Contact Number" in det["columns_detected"]
    token = det["upload_token"]

    # 3. Step 2: Confirm Upload
    confirm_res = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/confirm-upload",
        headers=admin_headers,
        json={
            "upload_token": token,
            "confirmed_mapping": {
                "name": "Customer Name",
                "phone": "Contact Number",
                "city": "City",
            },
            "skip_duplicates": True,
        },
    )
    assert confirm_res.status_code == 201
    summary = confirm_res.json()
    assert summary["successfully_imported"] == 2
    assert summary["skipped_duplicates"] == 1
    assert summary["distribution_summary"]["agents"][0]["leads_assigned"] == 2


# ==============================================================================
# TEST 4: USER AUTODIALER PERMISSIONS
# ==============================================================================

@pytest.mark.asyncio
async def test_user_permissions_enforcement(client: AsyncClient, setup_autodialer_tenant):
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_id = data["agent_id"]

    # 1. Fetch default permissions
    perm_res = await client.get(
        f"/api/v1/admin/autodialer/users/{agent_id}/permissions",
        headers=admin_headers,
    )
    assert perm_res.status_code == 200
    perms = perm_res.json()["autodialer_permissions"]
    assert perms["can_start"] is True
    assert perms["can_pause"] is True

    # 2. Admin restricts can_pause
    update_res = await client.put(
        f"/api/v1/admin/autodialer/users/{agent_id}/permissions",
        headers=admin_headers,
        json={"can_pause": False},
    )
    assert update_res.status_code == 200
    updated_perms = update_res.json()["autodialer_permissions"]
    assert updated_perms["can_pause"] is False
    assert updated_perms["can_start"] is True


# ==============================================================================
# TEST 5: AGENT WORKSPACE (KANBAN CAMPAIGNS & LEADS)
# ==============================================================================

@pytest.mark.asyncio
async def test_agent_workspace_kanban_views(client: AsyncClient, setup_autodialer_tenant):
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_headers = {"Authorization": f"Bearer {data['agent_token']}"}
    agent_id = data["agent_id"]

    # Setup campaign & 1 lead for agent
    camp_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Kanban Test Campaign",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=5)),
            "assigned_user_ids": [agent_id],
        },
    )
    camp_id = camp_res.json()["id"]

    csv_content = "Customer Name,Phone\nDeepak Joshi,9988776655\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/detect-columns",
        headers=admin_headers,
        files=files,
    )
    await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/confirm-upload",
        headers=admin_headers,
        json={
            "upload_token": det.json()["upload_token"],
            "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
        },
    )

    # 1. Agent views Campaigns Kanban
    kanban_camps = await client.get("/api/v1/autodialer/campaigns?view=kanban", headers=agent_headers)
    assert kanban_camps.status_code == 200
    k_data = kanban_camps.json()
    assert k_data["view"] == "kanban"
    assert "upcoming" in k_data["columns"]
    assert "ongoing" in k_data["columns"]
    assert "done" in k_data["columns"]

    # 2. Agent views Leads Kanban
    kanban_leads = await client.get(
        f"/api/v1/autodialer/leads?campaign_id={camp_id}&view=kanban",
        headers=agent_headers,
    )
    assert kanban_leads.status_code == 200
    kl_data = kanban_leads.json()
    assert kl_data["view"] == "kanban"
    assert kl_data["columns"]["assigned"]["count"] == 1
    assert kl_data["columns"]["assigned"]["leads"][0]["first_name"] == "Deepak Joshi"


# ==============================================================================
# TEST 6: SESSION WORKFLOW, CHECKOUT & 10-SECOND TELECOM RULE
# ==============================================================================

@pytest.mark.asyncio
async def test_session_lifecycle_checkout_and_call_logging(client: AsyncClient, setup_autodialer_tenant):
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_headers = {"Authorization": f"Bearer {data['agent_token']}"}
    agent_id = data["agent_id"]

    # Create campaign & import 2 leads
    camp_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Live Dialing Flow",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=10)),
            "calling_hours_start": "00:00",  # Always open for test
            "calling_hours_end": "23:59",
            "call_gap_seconds": 0,
            "assigned_user_ids": [agent_id],
        },
    )
    camp_id = camp_res.json()["id"]

    csv_content = "Customer Name,Phone\nPriya Patel,9822334455\nAmit Singh,9833445566\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/detect-columns",
        headers=admin_headers,
        files=files,
    )
    await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/confirm-upload",
        headers=admin_headers,
        json={
            "upload_token": det.json()["upload_token"],
            "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
        },
    )

    # 1. Start Session
    start_res = await client.post(
        "/api/v1/autodialer/sessions",
        headers=agent_headers,
        json={"campaign_id": camp_id},
    )
    assert start_res.status_code == 201
    sess = start_res.json()
    sess_id = sess["session_id"]
    assert sess["status"] == "running"

    # 2. Sync Session State
    sync_res = await client.get("/api/v1/autodialer/sessions/active", headers=agent_headers)
    assert sync_res.status_code == 200
    sync_data = sync_res.json()
    assert sync_data["has_active_session"] is True
    assert sync_data["session"]["session_id"] == sess_id
    assert sync_data["session"]["pending_progress"]["total_remaining"] == 2

    # 3. Checkout Next Lead (Priya Patel)
    next_lead1 = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/next-lead",
        headers=agent_headers,
    )
    assert next_lead1.status_code == 200
    nl1 = next_lead1.json()
    assert nl1["has_lead"] is True
    lead1_id = nl1["lead"]["id"]
    res1_token = nl1["reservation"]["reservation_id"]
    assert nl1["lead"]["first_name"] == "Priya Patel"

    # 4. Log Call with 10-Second Telecom Rule (< 10s -> automatically converted to not_connected / connected_short)
    log1 = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/call-log",
        headers=agent_headers,
        json={
            "lead_id": lead1_id,
            "reservation_id": res1_token,
            "call_category": "connected",  # Agent picked connected, but duration was only 4s!
            "duration_seconds": 4,
            "disposition": "interested",
        },
    )
    assert log1.status_code == 201
    log1_data = log1.json()
    # 10s rule applied:
    assert log1_data["call_category"] == "not_connected"
    assert log1_data["call_sub_reason"] == "connected_short"
    assert log1_data["lead_status_updated_to"] == "retry_pending"

    # 5. Checkout Next Lead (Amit Singh)
    next_lead2 = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/next-lead",
        headers=agent_headers,
    )
    assert next_lead2.status_code == 200
    nl2 = next_lead2.json()
    assert nl2["has_lead"] is True, f"NL2 WAS: {nl2}"
    lead2_id = nl2["lead"]["id"]
    res2_token = nl2["reservation"]["reservation_id"]
    assert nl2["lead"]["first_name"] == "Amit Singh"

    # 6. Log Call with real conversation (duration 65s, disposition interested)
    log2 = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/call-log",
        headers=agent_headers,
        json={
            "lead_id": lead2_id,
            "reservation_id": res2_token,
            "call_category": "connected",
            "duration_seconds": 65,
            "disposition": "interested",
            "notes": "Requested brochure on WhatsApp",
        },
    )
    assert log2.status_code == 201
    log2_data = log2.json()
    assert log2_data["call_category"] == "connected"
    assert log2_data["lead_status_updated_to"] == "call_done"

    # 7. Pause Session (requires reason)
    pause_res = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/action",
        headers=agent_headers,
        json={"action": "pause", "reason": "Tea break"},
    )
    assert pause_res.status_code == 200
    assert pause_res.json()["status"] == "paused"

    # 8. Resume Session (no reason required)
    resume_res = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/action",
        headers=agent_headers,
        json={"action": "resume"},
    )
    assert resume_res.status_code == 200
    assert resume_res.json()["status"] == "running"

    # 9. Stop Session
    stop_res = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/action",
        headers=agent_headers,
        json={"action": "stop", "reason": "End of Shift"},
    )
    assert stop_res.status_code == 200
    assert stop_res.json()["status"] == "stopped"


# ==============================================================================
# TEST 7: ADMIN CAMPAIGN AGENTS ROSTER & LEAD INSPECTION
# ==============================================================================

@pytest.mark.asyncio
async def test_admin_campaign_agents_and_leads_inspection(client: AsyncClient, setup_autodialer_tenant):
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_headers = {"Authorization": f"Bearer {data['agent_token']}"}
    agent_id = data["agent_id"]

    # 1. Admin creates campaign and imports 2 leads for agent
    camp_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Admin Oversight Campaign",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=10)),
            "assigned_user_ids": [agent_id],
        },
    )
    camp_id = camp_res.json()["id"]

    csv_content = "Customer Name,Phone\nRohit Sharma,9876500001\nVirat Kohli,9876500002\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/detect-columns",
        headers=admin_headers,
        files=files,
    )
    await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/confirm-upload",
        headers=admin_headers,
        json={
            "upload_token": det.json()["upload_token"],
            "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
        },
    )

    # 2. Admin calls GET /api/v1/admin/campaigns/{id}/agents
    agents_res = await client.get(
        f"/api/v1/admin/campaigns/{camp_id}/agents",
        headers=admin_headers,
    )
    assert agents_res.status_code == 200
    roster = agents_res.json()
    assert roster["campaign_id"] == camp_id
    assert roster["total_agents_count"] == 1
    agent_detail = roster["agents"][0]
    assert agent_detail["user_id"] == agent_id
    assert agent_detail["full_name"] == "Agent Rajesh"
    assert agent_detail["leads_summary"]["total_assigned"] == 2
    assert agent_detail["leads_summary"]["pending"] == 2

    # 3. Admin calls GET /api/v1/admin/campaigns/{id}/leads (all leads in campaign)
    all_leads_res = await client.get(
        f"/api/v1/admin/campaigns/{camp_id}/leads",
        headers=admin_headers,
    )
    assert all_leads_res.status_code == 200
    all_leads = all_leads_res.json()
    assert all_leads["total_count"] == 2
    assert len(all_leads["items"]) == 2
    assert all_leads["items"][0]["assigned_user_id"] == agent_id
    assert all_leads["items"][0]["assigned_user_name"] == "Agent Rajesh"

    # 4. Admin filters leads by specific agent ID
    filtered_res = await client.get(
        f"/api/v1/admin/campaigns/{camp_id}/leads?user_id={agent_id}&view=kanban",
        headers=admin_headers,
    )
    assert filtered_res.status_code == 200
    k_data = filtered_res.json()
    assert k_data["view"] == "kanban"
    assert k_data["filtered_user_id"] == agent_id
    assert k_data["columns"]["assigned"]["count"] == 2

    # 5. Non-admin (Agent) forbidden from calling admin oversight endpoints
    agent_denied_1 = await client.get(f"/api/v1/admin/campaigns/{camp_id}/agents", headers=agent_headers)
    assert agent_denied_1.status_code == 403

    agent_denied_2 = await client.get(f"/api/v1/admin/campaigns/{camp_id}/leads", headers=agent_headers)
    assert agent_denied_2.status_code == 403

