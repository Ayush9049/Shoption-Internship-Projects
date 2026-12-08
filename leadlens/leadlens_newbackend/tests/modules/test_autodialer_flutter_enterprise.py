import io
import uuid
import math
from datetime import datetime, timezone, timedelta, date
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.database import TenantBase, tenant_db_manager
from app.core.security import create_access_token
from app.core.datetime_utils import now_ist, org_now, make_org_aware
from app.modules.organizations.models import Organization
from app.modules.payment_flow.models import Plan, PlanFeature, BillingCycle
from app.modules.hierarchy.models import Designation, DesignationPermission, PermissionScope
from app.modules.master_settings.models import SettingScopeType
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
    DialerSessionEvent,
    DialerCallLog,
)
from app.modules.autodialer.config import resolve_dialer_config


@pytest_asyncio.fixture
async def setup_flutter_dialer_env(client: AsyncClient, db_session):
    """
    Sets up a fully configured multi-tenant environment with:
    - Silver Plan (with 'auto_dialer') and Bronze Plan (without 'auto_dialer')
    - Tenant A (Active) with Super Admin, Manager, Agent 1 (Sales), Agent 2 (Sales), Agent 3 (Support)
    - Tenant B (Active) for cross-tenant isolation testing
    """
    await seed_plans_and_pricing(db_session)

    # Resolve plans
    silver_stmt = select(Plan.id).join(PlanFeature, Plan.id == PlanFeature.plan_id).where(PlanFeature.feature_key == "auto_dialer")
    silver_plan_id = (await db_session.execute(silver_stmt)).scalars().first()

    bronze_stmt = select(Plan.id).where(Plan.name == "Bronze")
    bronze_plan_id = (await db_session.execute(bronze_stmt)).scalars().first()

    uid_a = uuid.uuid4().hex[:6]
    uid_b = uuid.uuid4().hex[:6]

    # --- Setup Tenant A ---
    reg_a = await client.post("/register", json={
        "org_name": f"Org A {uid_a}",
        "gst_number": f"27AAAAA{hash(uid_a) % 9000 + 1000}A1Z1",
        "contact_name": "Admin A",
        "email": f"admin_a_{uid_a}@orga.com",
        "phone": "+919876543201",
    })
    req_a_id = reg_a.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token_owner = owner_login.json()["access_token"]

    approve_a = await client.post(
        f"/owner/registrations/{req_a_id}/approve",
        headers={"Authorization": f"Bearer {token_owner}"}
    )
    org_a_id = approve_a.json()["organization_id"]
    await activate_subscription(db_session, org_a_id, amount=999.00, gateway="mock")

    # --- Setup Tenant B ---
    reg_b = await client.post("/register", json={
        "org_name": f"Org B {uid_b}",
        "gst_number": f"27BBBBB{hash(uid_b) % 9000 + 1000}B1Z2",
        "contact_name": "Admin B",
        "email": f"admin_b_{uid_b}@orgb.com",
        "phone": "+919876543202",
    })
    req_b_id = reg_b.json()["id"]
    approve_b = await client.post(
        f"/owner/registrations/{req_b_id}/approve",
        headers={"Authorization": f"Bearer {token_owner}"}
    )
    org_b_id = approve_b.json()["organization_id"]
    await activate_subscription(db_session, org_b_id, amount=999.00, gateway="mock")

    # Provision Tenant A
    tenant_a_session = await tenant_db_manager.get_tenant_session_by_org_id(org_a_id, db_session)
    async with tenant_a_session:
        engine_a = tenant_a_session.bind
        async with engine_a.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)
        await seed_permissions(tenant_a_session)
        await MasterSettingsRepository.seed_default_definitions(tenant_a_session)

        # Admin user
        admin_a = (await tenant_a_session.execute(select(User).where(User.email == f"admin_a_{uid_a}@orga.com"))).scalar_one()
        admin_a.plan_id = silver_plan_id

        # Designations
        system_desig = (await tenant_a_session.execute(select(Designation).where(Designation.is_system == True))).scalar_one_or_none()
        if not system_desig:
            system_desig = Designation(title="Super Admin", level=0, is_system=True)
            tenant_a_session.add(system_desig)
            await tenant_a_session.flush()
        admin_a.designation_id = system_desig.id

        sales_desig = Designation(title="Sales", level=2, is_system=False)
        support_desig = Designation(title="Support", level=2, is_system=False)
        manager_desig = Designation(title="Manager", level=1, is_system=False)
        tenant_a_session.add_all([sales_desig, support_desig, manager_desig])
        await tenant_a_session.flush()

        # Manager designation permission: manage_campaigns with team scope
        tenant_a_session.add(DesignationPermission(
            designation_id=manager_desig.id,
            permission_key="manage_campaigns",
            scope=PermissionScope.TEAM,
        ))
        tenant_a_session.add(DesignationPermission(
            designation_id=manager_desig.id,
            permission_key="view_leads",
            scope=PermissionScope.TEAM,
        ))

        # Manager user
        manager_user = User(
            full_name="Manager Maya",
            email=f"manager_maya_{uid_a}@orga.com",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            plan_id=silver_plan_id,
            designation_id=manager_desig.id,
        )
        tenant_a_session.add(manager_user)
        await tenant_a_session.flush()

        # Agent 1 (Sales, reports to Manager)
        agent1 = User(
            full_name="Agent One Sales",
            email=f"agent1_{uid_a}@orga.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            plan_id=silver_plan_id,
            designation_id=sales_desig.id,
            reports_to_user_id=manager_user.id,
        )
        # Agent 2 (Sales, reports to Manager)
        agent2 = User(
            full_name="Agent Two Sales",
            email=f"agent2_{uid_a}@orga.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            plan_id=silver_plan_id,
            designation_id=sales_desig.id,
            reports_to_user_id=manager_user.id,
        )
        # Agent 3 (Support, does NOT report to Manager)
        agent3 = User(
            full_name="Agent Three Support",
            email=f"agent3_{uid_a}@orga.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            plan_id=silver_plan_id,
            designation_id=support_desig.id,
            reports_to_user_id=None,
        )
        # Agent 4 (Bronze plan - no auto_dialer)
        agent4 = User(
            full_name="Agent Four Bronze",
            email=f"agent4_{uid_a}@orga.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            plan_id=bronze_plan_id,
            designation_id=sales_desig.id,
        )
        tenant_a_session.add_all([agent1, agent2, agent3, agent4])
        await tenant_a_session.flush()

        admin_a_id = admin_a.id
        manager_id = manager_user.id
        agent1_id = agent1.id
        agent2_id = agent2.id
        agent3_id = agent3.id
        agent4_id = agent4.id
        sales_desig_id = sales_desig.id
        support_desig_id = support_desig.id
        await tenant_a_session.commit()

    # Provision Tenant B
    tenant_b_session = await tenant_db_manager.get_tenant_session_by_org_id(org_b_id, db_session)
    async with tenant_b_session:
        engine_b = tenant_b_session.bind
        async with engine_b.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)
        await seed_permissions(tenant_b_session)
        await MasterSettingsRepository.seed_default_definitions(tenant_b_session)
        admin_b = (await tenant_b_session.execute(select(User).where(User.email == f"admin_b_{uid_b}@orgb.com"))).scalar_one()
        admin_b.plan_id = silver_plan_id
        admin_b_id = admin_b.id
        await tenant_b_session.commit()

    # Tokens
    def make_token(uid: int, org_id: int, role: str = "employee", scope: str = "full_access"):
        return create_access_token({
            "sub": str(uid),
            "tenant_id": org_id,
            "scope": scope,
            "role": role,
        })

    return {
        "org_a_id": org_a_id,
        "org_b_id": org_b_id,
        "silver_plan_id": silver_plan_id,
        "bronze_plan_id": bronze_plan_id,
        "admin_a_id": admin_a_id,
        "manager_id": manager_id,
        "agent1_id": agent1_id,
        "agent2_id": agent2_id,
        "agent3_id": agent3_id,
        "agent4_id": agent4_id,
        "sales_desig_id": sales_desig_id,
        "admin_token": make_token(admin_a_id, org_a_id, role="super_admin"),
        "manager_token": make_token(manager_id, org_a_id, role="admin"),
        "agent1_token": make_token(agent1_id, org_a_id),
        "agent2_token": make_token(agent2_id, org_a_id),
        "agent3_token": make_token(agent3_id, org_a_id),
        "agent4_token": make_token(agent4_id, org_a_id),
        "pw_reset_token": make_token(agent1_id, org_a_id, scope="password_reset_only"),
        "tenant_b_admin_token": make_token(admin_b_id, org_b_id, role="super_admin"),
    }


# ==============================================================================
# TEST 1: PRECEDENCE HIERARCHY, CAMPAIGN OVERRIDE & MULTI-TENANT ISOLATION
# ==============================================================================

@pytest.mark.asyncio
async def test_precedence_hierarchy_and_multi_tenant_isolation(client: AsyncClient, setup_flutter_dialer_env, db_session):
    data = setup_flutter_dialer_env
    org_a_id = data["org_a_id"]
    org_b_id = data["org_b_id"]

    tenant_a_db = await tenant_db_manager.get_tenant_session_by_org_id(org_a_id, db_session)
    async with tenant_a_db:
        # 1. Tenant A Org Global: max_call_gap_seconds = 30
        await MasterSettingsRepository.upsert_setting_value(tenant_a_db, "max_call_gap_seconds", SettingScopeType.GLOBAL, None, 30, data["admin_a_id"])

        # 2. Designation "Sales": max_call_gap_seconds = 20
        await MasterSettingsRepository.upsert_setting_value(tenant_a_db, "max_call_gap_seconds", SettingScopeType.GROUP, data["sales_desig_id"], 20, data["admin_a_id"])

        # 3. User 1: max_call_gap_seconds = 10
        await MasterSettingsRepository.upsert_setting_value(tenant_a_db, "max_call_gap_seconds", SettingScopeType.USER, data["agent1_id"], 10, data["admin_a_id"])
        await tenant_a_db.commit()

    tenant_b_db = await tenant_db_manager.get_tenant_session_by_org_id(org_b_id, db_session)
    async with tenant_b_db:
        # Tenant B Org Global: max_call_gap_seconds = 60
        await MasterSettingsRepository.upsert_setting_value(tenant_b_db, "max_call_gap_seconds", SettingScopeType.GLOBAL, None, 60, None)
        await tenant_b_db.commit()

    # Precedence tests without campaign:
    # Agent 1 (user override 10) -> gets 10, source 'user'
    me1 = await client.get("/api/v1/autodialer/me", headers={"Authorization": f"Bearer {data['agent1_token']}"})
    assert me1.status_code == 200
    assert me1.json()["config"]["call_gap_seconds"] == 10
    assert me1.json()["config_sources"]["call_gap_seconds"] == "user"

    # Agent 2 (colleague in Sales, no user override) -> gets 20, source 'group'
    me2 = await client.get("/api/v1/autodialer/me", headers={"Authorization": f"Bearer {data['agent2_token']}"})
    assert me2.status_code == 200
    assert me2.json()["config"]["call_gap_seconds"] == 20
    assert me2.json()["config_sources"]["call_gap_seconds"] == "group"

    # Agent 3 (Support, no designation override) -> gets 30, source 'global'
    me3 = await client.get("/api/v1/autodialer/me", headers={"Authorization": f"Bearer {data['agent3_token']}"})
    assert me3.status_code == 200
    assert me3.json()["config"]["call_gap_seconds"] == 30
    assert me3.json()["config_sources"]["call_gap_seconds"] == "global"

    # Multi-tenant isolation: Tenant B admin gets 60 from Tenant B, Tenant A unchanged
    me_b = await client.get("/api/v1/autodialer/me", headers={"Authorization": f"Bearer {data['tenant_b_admin_token']}"})
    assert me_b.status_code == 200
    assert me_b.json()["config"]["call_gap_seconds"] == 60

    # Campaign override ranking: user (10) > campaign (25) > designation (20) > org global (30)
    camp_res = await client.post(
        "/api/v1/admin/campaigns",
        headers={"Authorization": f"Bearer {data['admin_token']}"},
        json={
            "name": "Ranking Test Campaign",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=10)),
            "call_gap_seconds": 25,
            "assigned_user_ids": [data["agent1_id"], data["agent2_id"], data["agent3_id"]],
        },
    )
    assert camp_res.status_code == 201
    camp_id = camp_res.json()["id"]

    # Agent 1 with campaign: user 10 beats campaign 25!
    me1_camp = await client.get(f"/api/v1/autodialer/me?campaign_id={camp_id}", headers={"Authorization": f"Bearer {data['agent1_token']}"})
    assert me1_camp.json()["config"]["call_gap_seconds"] == 10
    assert me1_camp.json()["config_sources"]["call_gap_seconds"] == "user"

    # Agent 2 with campaign: campaign 25 beats designation 20!
    me2_camp = await client.get(f"/api/v1/autodialer/me?campaign_id={camp_id}", headers={"Authorization": f"Bearer {data['agent2_token']}"})
    assert me2_camp.json()["config"]["call_gap_seconds"] == 25
    assert me2_camp.json()["config_sources"]["call_gap_seconds"] == "campaign"

    # Agent 3 with campaign: campaign 25 beats global 30!
    me3_camp = await client.get(f"/api/v1/autodialer/me?campaign_id={camp_id}", headers={"Authorization": f"Bearer {data['agent3_token']}"})
    assert me3_camp.json()["config"]["call_gap_seconds"] == 25
    assert me3_camp.json()["config_sources"]["call_gap_seconds"] == "campaign"

    # Snapshot immutability: Agent 1 starts session
    sess_res = await client.post(
        "/api/v1/autodialer/sessions",
        headers={"Authorization": f"Bearer {data['agent1_token']}"},
        json={"campaign_id": camp_id},
    )
    assert sess_res.status_code == 201
    sess_id = sess_res.json()["session_id"]
    assert sess_res.json()["effective_config"]["call_gap_seconds"] == 10

    # Admin changes User 1 setting from 10 to 5 while session is active
    tenant_a_db2 = await tenant_db_manager.get_tenant_session_by_org_id(org_a_id, db_session)
    async with tenant_a_db2:
        await MasterSettingsRepository.upsert_setting_value(tenant_a_db2, "max_call_gap_seconds", SettingScopeType.USER, data["agent1_id"], 5, data["admin_a_id"])
        await tenant_a_db2.commit()

    # Active session sync MUST still report snapshot value 10, never re-resolving mid-session!
    sync_res = await client.get("/api/v1/autodialer/sessions/active", headers={"Authorization": f"Bearer {data['agent1_token']}"})
    assert sync_res.status_code == 200
    assert sync_res.json()["session"]["effective_config"]["call_gap_seconds"] == 10


# ==============================================================================
# TEST 2: GATING MATRIX AND /ME ENDPOINT
# ==============================================================================

@pytest.mark.asyncio
async def test_gating_matrix_and_me_endpoint(client: AsyncClient, setup_flutter_dialer_env, db_session):
    data = setup_flutter_dialer_env

    # 1. Full access token required: password-reset tokens rejected on /me and agent routes with 403
    pw_res = await client.get("/api/v1/autodialer/me", headers={"Authorization": f"Bearer {data['pw_reset_token']}"})
    assert pw_res.status_code == 403

    pw_sess = await client.post("/api/v1/autodialer/sessions", headers={"Authorization": f"Bearer {data['pw_reset_token']}"}, json={"campaign_id": 1})
    assert pw_sess.status_code == 403

    # 2. Agent 4: Bronze Plan (no auto_dialer)
    # /me does NOT 402; returns clear answer with FEATURE_NOT_IN_PLAN
    me_bronze = await client.get("/api/v1/autodialer/me", headers={"Authorization": f"Bearer {data['agent4_token']}"})
    assert me_bronze.status_code == 200
    res_b = me_bronze.json()
    assert res_b["eligible"] is False
    assert res_b["ineligible_code"] == "FEATURE_NOT_IN_PLAN"
    assert res_b["permissions"]["can_start"] is False

    # Agent routes for Agent 4 return 402 FEATURE_NOT_IN_PLAN
    sess_b = await client.post("/api/v1/autodialer/sessions", headers={"Authorization": f"Bearer {data['agent4_token']}"}, json={"campaign_id": 1})
    assert sess_b.status_code == 402
    assert "FEATURE_NOT_IN_PLAN" in sess_b.text

    # 3. Agent with effective autodialing disabled
    tenant_a_db = await tenant_db_manager.get_tenant_session_by_org_id(data["org_a_id"], db_session)
    async with tenant_a_db:
        await MasterSettingsRepository.upsert_setting_value(tenant_a_db, "autodialing", SettingScopeType.USER, data["agent2_id"], False, data["admin_a_id"])
        await tenant_a_db.commit()

    # /me returns AUTODIALING_DISABLED
    me_disabled = await client.get("/api/v1/autodialer/me", headers={"Authorization": f"Bearer {data['agent2_token']}"})
    assert me_disabled.status_code == 200
    res_d = me_disabled.json()
    assert res_d["eligible"] is False
    assert res_d["ineligible_code"] == "AUTODIALING_DISABLED"

    # Agent routes return 403 AUTODIALING_DISABLED
    sess_d = await client.post("/api/v1/autodialer/sessions", headers={"Authorization": f"Bearer {data['agent2_token']}"}, json={"campaign_id": 1})
    assert sess_d.status_code == 403
    assert "AUTODIALING_DISABLED" in sess_d.text

    # 4. Eligible Agent (Agent 1)
    me_ok = await client.get("/api/v1/autodialer/me", headers={"Authorization": f"Bearer {data['agent1_token']}"})
    assert me_ok.status_code == 200
    res_ok = me_ok.json()
    assert res_ok["eligible"] is True
    assert res_ok["ineligible_code"] is None
    assert res_ok["permissions"]["can_start"] is True
    assert "Lunch Break" in res_ok["pause_reasons"]
    assert "End of Shift" in res_ok["stop_reasons"]
    assert res_ok["server_time"] is not None


# ==============================================================================
# TEST 3: SESSION LIFECYCLE, WINDOWS, EXPIRY, DATES & SINGLE SESSION ENFORCEMENT
# ==============================================================================

@pytest.mark.asyncio
async def test_session_lifecycle_dates_and_single_active_constraint(client: AsyncClient, setup_flutter_dialer_env):
    data = setup_flutter_dialer_env
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent1_headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    # 1. Campaign with expired dates (yesterday was end_date)
    past_camp = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Past Campaign",
            "start_date": str(date.today() - timedelta(days=10)),
            "end_date": str(date.today() - timedelta(days=1)),
            "assigned_user_ids": [data["agent1_id"]],
        },
    )
    past_camp_id = past_camp.json()["id"]

    start_past = await client.post(
        "/api/v1/autodialer/sessions",
        headers=agent1_headers,
        json={"campaign_id": past_camp_id},
    )
    assert start_past.status_code == 400
    assert "CAMPAIGN_NOT_ACTIVE" in start_past.text

    # 2. Valid Campaign
    active_camp = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Active Flow Campaign 1",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=10)),
            "calling_hours_start": "00:00",
            "calling_hours_end": "23:59",
            "assigned_user_ids": [data["agent1_id"]],
        },
    )
    active_camp_id = active_camp.json()["id"]

    # 3. Valid Campaign 2
    active_camp2 = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Active Flow Campaign 2",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=10)),
            "calling_hours_start": "00:00",
            "calling_hours_end": "23:59",
            "assigned_user_ids": [data["agent1_id"]],
        },
    )
    active_camp2_id = active_camp2.json()["id"]

    # Start session in Campaign 1 -> succeeds
    sess1 = await client.post(
        "/api/v1/autodialer/sessions",
        headers=agent1_headers,
        json={"campaign_id": active_camp_id},
    )
    assert sess1.status_code == 201
    sess1_id = sess1.json()["session_id"]

    # Starting session in Campaign 2 while Campaign 1 is active -> 409 SESSION_ALREADY_ACTIVE
    sess2 = await client.post(
        "/api/v1/autodialer/sessions",
        headers=agent1_headers,
        json={"campaign_id": active_camp2_id},
    )
    assert sess2.status_code == 409
    assert "SESSION_ALREADY_ACTIVE" in sess2.text

    # Pausing session 1 still blocks starting in another campaign!
    await client.post(
        f"/api/v1/autodialer/sessions/{sess1_id}/action",
        headers=agent1_headers,
        json={"action": "pause", "reason": "Tea Break"},
    )
    sess2_paused = await client.post(
        "/api/v1/autodialer/sessions",
        headers=agent1_headers,
        json={"campaign_id": active_camp2_id},
    )
    assert sess2_paused.status_code == 409

    # Stop session 1
    await client.post(
        f"/api/v1/autodialer/sessions/{sess1_id}/action",
        headers=agent1_headers,
        json={"action": "stop", "reason": "End of Shift"},
    )


# ==============================================================================
# TEST 4: CALL GAP ENFORCEMENT & COUNTDOWN ON SERVER
# ==============================================================================

@pytest.mark.asyncio
async def test_server_side_call_gap_enforcement(client: AsyncClient, setup_flutter_dialer_env):
    data = setup_flutter_dialer_env
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_headers = {"Authorization": f"Bearer {data['agent1_token']}"}
    agent_id = data["agent1_id"]

    # Campaign with 45s call gap
    camp = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Gap Enforcement Campaign",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=5)),
            "calling_hours_start": "00:00",
            "calling_hours_end": "23:59",
            "call_gap_seconds": 45,
            "assigned_user_ids": [agent_id],
        },
    )
    camp_id = camp.json()["id"]

    csv_content = "Customer Name,Phone\nLead Alpha,9800112233\nLead Beta,9800112244\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(f"/api/v1/admin/campaigns/{camp_id}/leads/detect-columns", headers=admin_headers, files=files)
    await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/confirm-upload",
        headers=admin_headers,
        json={"upload_token": det.json()["upload_token"], "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"}},
    )

    # Start session
    start_res = await client.post("/api/v1/autodialer/sessions", headers=agent_headers, json={"campaign_id": camp_id})
    sess_id = start_res.json()["session_id"]

    # Checkout lead 1
    nl1 = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent_headers)
    assert nl1.json()["has_lead"] is True
    lead1 = nl1.json()["lead"]
    res1_id = nl1.json()["reservation"]["reservation_id"]

    # Log call 1 ended 5 seconds ago
    ended_at = now_ist() - timedelta(seconds=5)
    started_at = ended_at - timedelta(seconds=20)
    log_res = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/call-log",
        headers=agent_headers,
        json={
            "lead_id": lead1["id"],
            "reservation_id": res1_id,
            "call_category": "connected",
            "duration_seconds": 20,
            "disposition": "interested",
            "call_started_at": started_at.isoformat(),
            "call_ended_at": ended_at.isoformat(),
            "duration_source": "call_log",
        },
    )
    assert log_res.status_code == 201
    log_data = log_res.json()
    # Next action returns remaining gap: <= 45s
    remaining_wait = log_data["next_action"]["wait_seconds"]
    assert 35 <= remaining_wait <= 45

    # Immediate next-lead call MUST return IN_CALL_GAP without locking any lead!
    gap_check = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent_headers)
    assert gap_check.status_code == 200
    gap_data = gap_check.json()
    assert gap_data["has_lead"] is False
    assert gap_data["reason"] == "IN_CALL_GAP"
    assert gap_data["wait_seconds"] > 0
    assert gap_data["lead"] is None

    # Clean stop session
    await client.post(f"/api/v1/autodialer/sessions/{sess_id}/action", headers=agent_headers, json={"action": "stop", "reason": "End of Shift"})


# ==============================================================================
# TEST 5: REASONS VALIDATION, NOTES FOR OTHER & PAUSE LIMIT
# ==============================================================================

@pytest.mark.asyncio
async def test_reasons_and_pause_limits(client: AsyncClient, setup_flutter_dialer_env, db_session):
    data = setup_flutter_dialer_env
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    # Set max_pauses_per_day = 1 for the org
    tenant_db = await tenant_db_manager.get_tenant_session_by_org_id(data["org_a_id"], db_session)
    async with tenant_db:
        await MasterSettingsRepository.upsert_setting_value(tenant_db, "max_pauses_per_day", SettingScopeType.GLOBAL, None, 1, data["admin_a_id"])
        await tenant_db.commit()

    camp = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Pause Limit Campaign",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=5)),
            "calling_hours_start": "00:00",
            "calling_hours_end": "23:59",
            "assigned_user_ids": [data["agent1_id"]],
        },
    )
    camp_id = camp.json()["id"]

    start = await client.post("/api/v1/autodialer/sessions", headers=agent_headers, json={"campaign_id": camp_id})
    sess_id = start.json()["session_id"]

    # 1. Pause without reason -> 400 REASON_REQUIRED
    p_no_reason = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/action", headers=agent_headers, json={"action": "pause"})
    assert p_no_reason.status_code == 400
    assert "REASON_REQUIRED" in p_no_reason.text

    # 2. Pause with invalid reason -> 400 REASON_INVALID
    p_invalid = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/action", headers=agent_headers, json={"action": "pause", "reason": "Sleeping"})
    assert p_invalid.status_code == 400
    assert "REASON_INVALID" in p_invalid.text

    # 3. Pause with "Other" and no notes -> 400 NOTES_REQUIRED
    p_other_no_notes = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/action", headers=agent_headers, json={"action": "pause", "reason": "Other"})
    assert p_other_no_notes.status_code == 400
    assert "NOTES_REQUIRED" in p_other_no_notes.text

    # 4. Pause with "Other" and notes -> 200 OK
    p_ok = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/action",
        headers=agent_headers,
        json={"action": "pause", "reason": "Other", "notes": "Configuring Bluetooth headset"},
    )
    assert p_ok.status_code == 200
    assert p_ok.json()["status"] == "paused"

    # Resume session
    r_ok = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/action", headers=agent_headers, json={"action": "resume"})
    assert r_ok.status_code == 200

    # 5. Attempt 2nd pause on same day -> 409 PAUSE_LIMIT_REACHED
    p_limit = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/action",
        headers=agent_headers,
        json={"action": "pause", "reason": "Tea Break"},
    )
    assert p_limit.status_code == 409
    assert "PAUSE_LIMIT_REACHED" in p_limit.text

    # Stop session with reason
    await client.post(f"/api/v1/autodialer/sessions/{sess_id}/action", headers=agent_headers, json={"action": "stop", "reason": "End of Shift"})


# ==============================================================================
# TEST 6: DURATION SOURCE ("call_log" VS "app_timer") & 10-SECOND RULE
# ==============================================================================

@pytest.mark.asyncio
async def test_duration_source_and_10s_rule(client: AsyncClient, setup_flutter_dialer_env):
    data = setup_flutter_dialer_env
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    camp = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Duration Source Campaign",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=5)),
            "calling_hours_start": "00:00",
            "calling_hours_end": "23:59",
            "call_gap_seconds": 0,
            "assigned_user_ids": [data["agent1_id"]],
        },
    )
    camp_id = camp.json()["id"]

    csv_content = "Customer Name,Phone\nTimer Lead,9811002200\nLog Lead,9811003300\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(f"/api/v1/admin/campaigns/{camp_id}/leads/detect-columns", headers=admin_headers, files=files)
    await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/confirm-upload",
        headers=admin_headers,
        json={"upload_token": det.json()["upload_token"], "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"}},
    )

    start = await client.post("/api/v1/autodialer/sessions", headers=agent_headers, json={"campaign_id": camp_id})
    sess_id = start.json()["session_id"]

    # Lead 1: duration_source == "app_timer"
    nl1 = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent_headers)
    l1 = nl1.json()["lead"]
    r1 = nl1.json()["reservation"]["reservation_id"]

    # Short call (5s) with app_timer skips 10s rule, keeping 'connected' (ringing included in app timer)
    log_timer = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/call-log",
        headers=agent_headers,
        json={
            "lead_id": l1["id"],
            "reservation_id": r1,
            "call_category": "connected",
            "duration_seconds": 5,
            "disposition": "interested",
            "duration_source": "app_timer",
        },
    )
    assert log_timer.status_code == 201
    assert log_timer.json()["call_category"] == "connected"
    assert log_timer.json()["lead_status_updated_to"] == "call_done"

    # Lead 2: duration_source == "call_log" (default)
    nl2 = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent_headers)
    l2 = nl2.json()["lead"]
    r2 = nl2.json()["reservation"]["reservation_id"]

    # Short call (5s) with call_log enforces 10s rule -> converted to not_connected / connected_short
    log_cl = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/call-log",
        headers=agent_headers,
        json={
            "lead_id": l2["id"],
            "reservation_id": r2,
            "call_category": "connected",
            "duration_seconds": 5,
            "disposition": "interested",
            "duration_source": "call_log",
        },
    )
    assert log_cl.status_code == 201
    assert log_cl.json()["call_category"] == "not_connected"
    assert log_cl.json()["call_sub_reason"] == "connected_short"
    assert log_cl.json()["lead_status_updated_to"] == "retry_pending"

    # Stop session
    await client.post(f"/api/v1/autodialer/sessions/{sess_id}/action", headers=agent_headers, json={"action": "stop", "reason": "End of Shift"})


# ==============================================================================
# TEST 7: RESERVATION SURVIVAL BEYOND 5 MINUTES & CALL LOG IDEMPOTENCY
# ==============================================================================

@pytest.mark.asyncio
async def test_reservation_survival_and_call_log_idempotency(client: AsyncClient, setup_flutter_dialer_env, db_session):
    data = setup_flutter_dialer_env
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    camp = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Reservation Test Campaign",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=5)),
            "calling_hours_start": "00:00",
            "calling_hours_end": "23:59",
            "assigned_user_ids": [data["agent1_id"]],
        },
    )
    camp_id = camp.json()["id"]

    csv_content = "Customer Name,Phone\nLong Res Lead,9812001100\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(f"/api/v1/admin/campaigns/{camp_id}/leads/detect-columns", headers=admin_headers, files=files)
    await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/confirm-upload",
        headers=admin_headers,
        json={"upload_token": det.json()["upload_token"], "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"}},
    )

    start = await client.post("/api/v1/autodialer/sessions", headers=agent_headers, json={"campaign_id": camp_id})
    sess_id = start.json()["session_id"]

    nl = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent_headers)
    assert nl.json()["has_lead"] is True
    res_id = nl.json()["reservation"]["reservation_id"]

    # Check reservation expiry: it must NOT expire in 300s; its lifetime is matched to session expiry!
    res_expires_at = make_org_aware(datetime.fromisoformat(nl.json()["reservation"]["expires_at"]), "Asia/Kolkata")
    now_org = org_now("Asia/Kolkata")
    delta = (res_expires_at - now_org).total_seconds()
    # Session duration is 480 mins (28800s), so delta should be thousands of seconds, well beyond 300s!
    assert delta > 600

    # Log call attempt
    log1 = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/call-log",
        headers=agent_headers,
        json={
            "lead_id": nl.json()["lead"]["id"],
            "reservation_id": res_id,
            "call_category": "connected",
            "duration_seconds": 45,
            "disposition": "interested",
        },
    )
    assert log1.status_code == 201
    log1_id = log1.json()["call_log_id"]

    # Repeat same call-log request with identical reservation_id -> Idempotent!
    log2 = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/call-log",
        headers=agent_headers,
        json={
            "lead_id": nl.json()["lead"]["id"],
            "reservation_id": res_id,
            "call_category": "connected",
            "duration_seconds": 45,
            "disposition": "interested",
        },
    )
    assert log2.status_code == 201
    assert log2.json()["call_log_id"] == log1_id

    # Verify database has exactly 1 call log row for this reservation
    tenant_db = await tenant_db_manager.get_tenant_session_by_org_id(data["org_a_id"], db_session)
    async with tenant_db:
        logs_stmt = select(DialerCallLog).where(DialerCallLog.reservation_id == res_id)
        logs = (await tenant_db.execute(logs_stmt)).scalars().all()
        assert len(logs) == 1

    # Stop session
    await client.post(f"/api/v1/autodialer/sessions/{sess_id}/action", headers=agent_headers, json={"action": "stop", "reason": "End of Shift"})


# ==============================================================================
# TEST 8: AGENT POOL FILTERING & TEAM SUBTREE SCOPING
# ==============================================================================

@pytest.mark.asyncio
async def test_agent_pool_filtering_and_team_scoping(client: AsyncClient, setup_flutter_dialer_env):
    data = setup_flutter_dialer_env
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    manager_headers = {"Authorization": f"Bearer {data['manager_token']}"}

    # 1. Admin assigns ineligible agent (Agent 4 has Bronze plan, lacking auto_dialer) -> 400 with specific reason
    ineligible_camp = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": "Ineligible Agent Test",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=5)),
            "assigned_user_ids": [data["agent4_id"]],
        },
    )
    assert ineligible_camp.status_code == 400
    assert "plan lacks auto_dialer" in ineligible_camp.text

    # 2. Team-scoped caller (Manager Maya) assigns agents inside her subtree (Agent 1 & Agent 2) -> succeeds
    mgr_camp = await client.post(
        "/api/v1/admin/campaigns",
        headers=manager_headers,
        json={
            "name": "Team Campaign",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=5)),
            "assigned_user_ids": [data["agent1_id"], data["agent2_id"]],
        },
    )
    assert mgr_camp.status_code == 201

    # 3. Team-scoped caller attempts to assign agent outside her subtree (Agent 3 is in Support, not in subtree) -> 403 Forbidden
    mgr_camp_outside = await client.post(
        "/api/v1/admin/campaigns",
        headers=manager_headers,
        json={
            "name": "Outside Team Campaign",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=5)),
            "assigned_user_ids": [data["agent3_id"]],
        },
    )
    assert mgr_camp_outside.status_code == 403
    assert "PERMISSION_DENIED" in mgr_camp_outside.text
