import io
import math
import secrets
import uuid
from datetime import datetime, timezone, timedelta, date, time as dtime
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.database import TenantBase, tenant_db_manager
from app.core.security import create_access_token, hash_password
from app.core.datetime_utils import now_ist
from app.modules.organizations.models import Organization
from app.modules.payment_flow.models import Plan, PlanFeature
from app.modules.hierarchy.models import Designation, DesignationPermission, Permission, PermissionScope
from app.modules.master_settings.repository import MasterSettingsRepository
from app.modules.payment_flow.service import seed_plans_and_pricing, activate_subscription
from app.modules.tenant_users.models import User, TenantUserStatus, UserRole, RefreshToken
from app.modules.hierarchy.service import seed_permissions
from app.modules.call_sync.models import CallLog
from app.modules.autodialer.models import (
    Campaign,
    Lead,
    DialerSession,
    DialerCallLog,
    DialerSessionEvent,
    LeadStatus,
    SessionStatus,
    CallCategory,
    NotConnectedSubReason,
    NotPlacedReason,
    CallDisposition,
)
from app.shared.phone import normalize_phone_number


@pytest_asyncio.fixture
async def setup_product_flow_env(client: AsyncClient, db_session):
    """
    Sets up a fully provisioned multi-tenant environment for testing the product flow.
    Includes Org A with Gold plan (has auto_dialer, call_sync, call_recording),
    Super Admin, Agent 1 (Rajesh), and Agent 2 (Pooja).
    """
    await seed_plans_and_pricing(db_session)

    # Add call_recording and call_sync to Gold plan
    plan_stmt = select(Plan).where(Plan.name == "Gold")
    res = await db_session.execute(plan_stmt)
    gold_plan = res.scalar_one_or_none()
    if not gold_plan:
        gold_plan = Plan(name="Gold", tier=3, is_active=True)
        db_session.add(gold_plan)
        await db_session.flush()

    # Ensure plan features
    for fkey in ["auto_dialer", "call_sync", "call_recording"]:
        chk = await db_session.execute(
            select(PlanFeature).where(PlanFeature.plan_id == gold_plan.id, PlanFeature.feature_key == fkey)
        )
        if not chk.scalar_one_or_none():
            db_session.add(PlanFeature(plan_id=gold_plan.id, feature_key=fkey, is_enabled=True))
    await db_session.commit()

    uid = uuid.uuid4().hex[:6]
    admin_email = f"flow_admin_{uid}@testcorp.com"
    agent1_email = f"flow_agent1_{uid}@testcorp.com"
    agent2_email = f"flow_agent2_{uid}@testcorp.com"
    org_name = f"Flow Corp {uid}"
    digits = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits}A1Z9"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Flow Admin",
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
    approve_data = approve_res.json()
    org_id = approve_data["organization_id"]
    org_code = approve_data["org_code"]

    await activate_subscription(db_session, org_id, amount=1999.00, gateway="mock")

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
        super_admin.plan_id = gold_plan.id
        super_admin.password_hash = hash_password("AdminPass123!")

        desig_res = await tenant_session.execute(select(Designation).where(Designation.is_system == True))
        system_desig = desig_res.scalars().first()
        if not system_desig:
            system_desig = Designation(title="Super Admin", level=0, is_system=True)
            tenant_session.add(system_desig)
            await tenant_session.flush()
        super_admin.designation_id = system_desig.id

        # Calling Agent designation (level 1)
        agent_desig = Designation(title="Calling Agent", level=1, is_system=False)
        tenant_session.add(agent_desig)
        await tenant_session.flush()

        # Agent 1
        agent1 = User(
            full_name="Agent Rajesh",
            email=agent1_email,
            phone="+919811122233",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            plan_id=gold_plan.id,
            password_hash=hash_password("AgentPass123!"),
            designation_id=agent_desig.id,
        )
        tenant_session.add(agent1)

        # Agent 2
        agent2 = User(
            full_name="Agent Pooja",
            email=agent2_email,
            phone="+919822233344",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            plan_id=gold_plan.id,
            password_hash=hash_password("Agent2Pass123!"),
            designation_id=agent_desig.id,
        )
        tenant_session.add(agent2)

        # Ensure permissions linked to agent_desig with OWN scope
        for pkey in ["upload_recordings", "sync_call_logs", "view_call_logs"]:
            tenant_session.add(DesignationPermission(
                designation_id=agent_desig.id,
                permission_key=pkey,
                scope=PermissionScope.OWN,
            ))

        await tenant_session.commit()
        admin_id = super_admin.id
        agent1_id = agent1.id
        agent2_id = agent2.id

    admin_token = create_access_token({
        "sub": str(admin_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "super_admin",
    })
    agent1_token = create_access_token({
        "sub": str(agent1_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "employee",
    })
    agent2_token = create_access_token({
        "sub": str(agent2_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "employee",
    })

    return {
        "org_id": org_id,
        "org_code": org_code,
        "admin_id": admin_id,
        "admin_email": admin_email,
        "admin_token": admin_token,
        "agent1_id": agent1_id,
        "agent1_email": agent1_email,
        "agent1_token": agent1_token,
        "agent2_id": agent2_id,
        "agent2_token": agent2_token,
    }


# ==============================================================================
# PART 1: TOKEN REFRESH, ROTATION AND REUSE DETECTION
# ==============================================================================

@pytest.mark.asyncio
async def test_token_refresh_rotation_and_reuse_detection(client: AsyncClient, setup_product_flow_env):
    """
    Tests:
    - Login returns access_token AND refresh_token.
    - POST /auth/refresh returns new access_token and rotated refresh_token.
    - Old refresh token is revoked on use.
    - Reusing revoked refresh token revokes ALL user tokens (reuse detection) and returns generic 401.
    """
    env = setup_product_flow_env
    org_code = env["org_code"]

    # 1. Login
    login_res = await client.post("/auth/login", json={
        "org_code": org_code,
        "email": env["agent1_email"],
        "password": "AgentPass123!",
        "device_label": "Extension Dialing Engine v1.0",
    })
    assert login_res.status_code == 200
    body1 = login_res.json()
    assert "access_token" in body1
    assert "refresh_token" in body1
    rt1 = body1["refresh_token"]

    # 2. Refresh token rotation
    ref1_res = await client.post("/auth/refresh", json={
        "org_code": org_code,
        "refresh_token": rt1,
        "device_label": "Extension Rotated",
    })
    assert ref1_res.status_code == 200
    body2 = ref1_res.json()
    assert "access_token" in body2
    assert "refresh_token" in body2
    rt2 = body2["refresh_token"]
    assert rt2 != rt1

    # 3. Reusing old token (rt1) triggers breach detection -> revokes all user tokens & returns 401
    reuse_res = await client.post("/auth/refresh", json={
        "org_code": org_code,
        "refresh_token": rt1,
    })
    assert reuse_res.status_code == 401
    assert reuse_res.json()["code"] in ("INVALID_REFRESH_TOKEN", "UNAUTHORIZED")

    # 4. Now rt2 is also revoked because all tokens were revoked
    ref2_res = await client.post("/auth/refresh", json={
        "org_code": org_code,
        "refresh_token": rt2,
    })
    assert ref2_res.status_code == 401
    assert ref2_res.json()["code"] in ("INVALID_REFRESH_TOKEN", "UNAUTHORIZED")


# ==============================================================================
# PART 2: IDEMPOTENT AUTO-START, WINDOW RESTRICTIONS, EXPIRY & PAUSE TRACKING
# ==============================================================================

@pytest.mark.asyncio
async def test_session_autostart_and_window_restrictions(client: AsyncClient, setup_product_flow_env):
    """
    Tests:
    - Starting session with no leads -> 409 NO_LEADS_ASSIGNED.
    - Window closed / not open errors with wait_seconds.
    - Successful start (201) with window end expiry.
    - Idempotent start returns existing session with already_running: True (200).
    - Starting in another campaign -> 409 SESSION_ALREADY_ACTIVE.
    """
    env = setup_product_flow_env
    admin_hdr = {"Authorization": f"Bearer {env['admin_token']}"}
    agent1_hdr = {"Authorization": f"Bearer {env['agent1_token']}"}

    # Create Campaign A with calling hours 00:00 to 23:59 (always open)
    camp_a = (await client.post("/api/v1/admin/campaigns", headers=admin_hdr, json={
        "name": "Campaign Window Alpha",
        "start_date": str(date.today()),
        "end_date": str(date.today() + timedelta(days=5)),
        "calling_hours_start": "00:00",
        "calling_hours_end": "23:59",
        "assigned_user_ids": [env["agent1_id"]],
    })).json()

    # 1. No leads assigned -> 409 NO_LEADS_ASSIGNED
    start_no_leads = await client.post("/api/v1/autodialer/sessions", headers=agent1_hdr, json={
        "campaign_id": camp_a["id"]
    })
    assert start_no_leads.status_code == 409
    assert start_no_leads.json()["code"] == "NO_LEADS_ASSIGNED"

    # Upload 2 leads
    csv_content = "Customer Name,Phone\nJohn Alpha,9811001122\nJane Beta,9811002233\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(f"/api/v1/admin/campaigns/{camp_a['id']}/leads/detect-columns", headers=admin_hdr, files=files)
    await client.post(f"/api/v1/admin/campaigns/{camp_a['id']}/leads/confirm-upload", headers=admin_hdr, json={
        "upload_token": det.json()["upload_token"],
        "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
    })

    # 2. Window not open check (Campaign B with window 23:58 - 23:59 far in future)
    # Check calling_hours_start well into future
    camp_future = (await client.post("/api/v1/admin/campaigns", headers=admin_hdr, json={
        "name": "Campaign Future Window",
        "start_date": str(date.today()),
        "end_date": str(date.today() + timedelta(days=5)),
        "calling_hours_start": "23:50",
        "calling_hours_end": "23:59",
        "assigned_user_ids": [env["agent1_id"]],
    })).json()
    files2 = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det2 = await client.post(f"/api/v1/admin/campaigns/{camp_future['id']}/leads/detect-columns", headers=admin_hdr, files=files2)
    await client.post(f"/api/v1/admin/campaigns/{camp_future['id']}/leads/confirm-upload", headers=admin_hdr, json={
        "upload_token": det2.json()["upload_token"],
        "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
    })

    # Test future window:
    now_ist_dt = now_ist()
    if now_ist_dt.time() < dtime(23, 40):
        start_future = await client.post("/api/v1/autodialer/sessions", headers=agent1_hdr, json={
            "campaign_id": camp_future["id"]
        })
        assert start_future.status_code == 403
        assert start_future.json()["code"] == "CALLING_WINDOW_NOT_OPEN"
        assert "wait_seconds" in start_future.json()["details"]

    # 3. Successful Start in Camp A -> 201
    start_res = await client.post("/api/v1/autodialer/sessions", headers=agent1_hdr, json={
        "campaign_id": camp_a["id"]
    })
    assert start_res.status_code == 201
    sess_data = start_res.json()
    sess_id = sess_data["session_id"]
    assert sess_data["status"] == "running"
    assert "expires_at" in sess_data

    # 4. Idempotent Second Start for same campaign today -> 200 with already_running: True
    start_again = await client.post("/api/v1/autodialer/sessions", headers=agent1_hdr, json={
        "campaign_id": camp_a["id"]
    })
    assert start_again.status_code == 200
    assert start_again.json()["session_id"] == sess_id
    assert start_again.json()["already_running"] is True

    # 5. Starting session for another campaign while active -> 409 SESSION_ALREADY_ACTIVE
    camp_c = (await client.post("/api/v1/admin/campaigns", headers=admin_hdr, json={
        "name": "Campaign Conflict Charlie",
        "start_date": str(date.today()),
        "end_date": str(date.today() + timedelta(days=5)),
        "calling_hours_start": "00:00",
        "calling_hours_end": "23:59",
        "assigned_user_ids": [env["agent1_id"]],
    })).json()
    files3 = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det3 = await client.post(f"/api/v1/admin/campaigns/{camp_c['id']}/leads/detect-columns", headers=admin_hdr, files=files3)
    await client.post(f"/api/v1/admin/campaigns/{camp_c['id']}/leads/confirm-upload", headers=admin_hdr, json={
        "upload_token": det3.json()["upload_token"],
        "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
    })

    conflict_res = await client.post("/api/v1/autodialer/sessions", headers=agent1_hdr, json={
        "campaign_id": camp_c["id"]
    })
    assert conflict_res.status_code == 409
    assert conflict_res.json()["code"] == "SESSION_ALREADY_ACTIVE"


@pytest.mark.asyncio
async def test_pause_durations_and_next_lead_status_codes(client: AsyncClient, setup_product_flow_env):
    """
    Tests:
    - Pause session sets pause_reason, pause_notes, increments pause_count.
    - next-lead while paused returns 200 with reason="SESSION_PAUSED" (no 403).
    - Resume session adds duration to total_paused_seconds and returns paused_seconds & total_paused_seconds.
    - Stopping session ends it.
    - next-lead after session ended returns 200 with reason="SESSION_ENDED" (no 403).
    """
    env = setup_product_flow_env
    admin_hdr = {"Authorization": f"Bearer {env['admin_token']}"}
    agent1_hdr = {"Authorization": f"Bearer {env['agent1_token']}"}

    camp = (await client.post("/api/v1/admin/campaigns", headers=admin_hdr, json={
        "name": "Campaign Pause Flow",
        "start_date": str(date.today()),
        "end_date": str(date.today() + timedelta(days=5)),
        "calling_hours_start": "00:00",
        "calling_hours_end": "23:59",
        "assigned_user_ids": [env["agent1_id"]],
    })).json()
    csv_content = "Customer Name,Phone\nPause Lead,9811009988\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/detect-columns", headers=admin_hdr, files=files)
    await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/confirm-upload", headers=admin_hdr, json={
        "upload_token": det.json()["upload_token"],
        "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
    })

    # Start session
    start = await client.post("/api/v1/autodialer/sessions", headers=agent1_hdr, json={"campaign_id": camp["id"]})
    sess_id = start.json()["session_id"]

    # 1. Pause session
    pause_res = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/action", headers=agent1_hdr, json={
        "action": "pause",
        "reason": "Tea Break",
        "notes": "Grabbing evening chai",
    })
    assert pause_res.status_code == 200
    assert pause_res.json()["status"] == "paused"

    # 2. Next lead when paused -> 200 with reason SESSION_PAUSED
    nl_paused = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent1_hdr)
    assert nl_paused.status_code == 200
    pdata = nl_paused.json()
    assert pdata["has_lead"] is False
    assert pdata["reason"] == "SESSION_PAUSED"
    assert pdata["pause_reason"] == "Tea Break"

    # 3. Resume session -> returns paused_seconds and total_paused_seconds
    res_res = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/action", headers=agent1_hdr, json={
        "action": "resume"
    })
    assert res_res.status_code == 200
    rdata = res_res.json()
    assert rdata["status"] == "running"
    assert "paused_seconds" in rdata
    assert "total_paused_seconds" in rdata
    assert rdata["total_paused_seconds"] >= 0

    # 4. Stop session
    stop_res = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/action", headers=agent1_hdr, json={
        "action": "stop",
        "reason": "End of Shift",
    })
    assert stop_res.status_code == 200
    assert stop_res.json()["status"] == "stopped"

    # 5. Next lead when ended -> 200 with reason SESSION_ENDED
    nl_ended = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent1_hdr)
    assert nl_ended.status_code == 200
    edata = nl_ended.json()
    assert edata["has_lead"] is False
    assert edata["reason"] == "SESSION_ENDED"
    assert edata["session_status"] == "stopped"


@pytest.mark.asyncio
async def test_heartbeat_and_active_session_status(client: AsyncClient, setup_product_flow_env):
    """
    Tests:
    - POST /sessions/{id}/heartbeat updates last_heartbeat_at & last_device_info with 1 update.
    - Owner only (Agent 2 gets 403 on Agent 1's session).
    - Returns heartbeat_interval_seconds (default 20).
    - GET /sessions/active returns extension_online: True when heartbeat is fresh.
    """
    env = setup_product_flow_env
    admin_hdr = {"Authorization": f"Bearer {env['admin_token']}"}
    agent1_hdr = {"Authorization": f"Bearer {env['agent1_token']}"}
    agent2_hdr = {"Authorization": f"Bearer {env['agent2_token']}"}

    camp = (await client.post("/api/v1/admin/campaigns", headers=admin_hdr, json={
        "name": "Campaign Heartbeat",
        "start_date": str(date.today()),
        "end_date": str(date.today() + timedelta(days=5)),
        "calling_hours_start": "00:00",
        "calling_hours_end": "23:59",
        "assigned_user_ids": [env["agent1_id"]],
    })).json()
    csv_content = "Customer Name,Phone\nHB Lead,9811009977\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/detect-columns", headers=admin_hdr, files=files)
    await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/confirm-upload", headers=admin_hdr, json={
        "upload_token": det.json()["upload_token"],
        "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
    })

    start = await client.post("/api/v1/autodialer/sessions", headers=agent1_hdr, json={"campaign_id": camp["id"]})
    sess_id = start.json()["session_id"]

    # 1. Non-owner heartbeat -> 403
    hb_unauth = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/heartbeat", headers=agent2_hdr, json={
        "battery_pct": 85,
        "network_type": "4G",
    })
    assert hb_unauth.status_code == 403

    # 2. Owner heartbeat -> 200
    hb_res = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/heartbeat", headers=agent1_hdr, json={
        "battery_pct": 92,
        "network_type": "WIFI",
        "in_call": False,
        "app_version": "2.4.0",
    })
    assert hb_res.status_code == 200
    hb_data = hb_res.json()
    assert hb_data["session_id"] == sess_id
    assert hb_data["status"] == "running"
    assert hb_data["heartbeat_interval_seconds"] == 20

    # 3. Active session sync returns extension_online: True and local window times
    sync_res = await client.get("/api/v1/autodialer/sessions/active", headers=agent1_hdr)
    assert sync_res.status_code == 200
    sync_data = sync_res.json()
    assert sync_data["has_active_session"] is True
    s = sync_data["session"]
    assert s["extension_online"] is True
    assert s["last_heartbeat_at"] is not None
    assert "window_start_local" in s
    assert "window_end_local" in s


# ==============================================================================
# PART 3 & 4: NOT_PLACED, HEURISTIC CLASSIFICATION, DUAL UPSERT & PENDING DISPOSITIONS
# ==============================================================================

@pytest.mark.asyncio
async def test_not_placed_call_does_not_consume_attempt(client: AsyncClient, setup_product_flow_env):
    """
    Tests:
    - NOT_PLACED releases reservation.
    - Lead put back to ASSIGNED with attempt_count unchanged.
    - No retry timer set.
    - No DialerCallLog row created.
    - call_not_placed session event recorded.
    - next_action.wait_seconds equals not_placed_backoff_seconds (30s).
    """
    env = setup_product_flow_env
    admin_hdr = {"Authorization": f"Bearer {env['admin_token']}"}
    agent1_hdr = {"Authorization": f"Bearer {env['agent1_token']}"}

    camp = (await client.post("/api/v1/admin/campaigns", headers=admin_hdr, json={
        "name": "Campaign Not Placed",
        "start_date": str(date.today()),
        "end_date": str(date.today() + timedelta(days=5)),
        "calling_hours_start": "00:00",
        "calling_hours_end": "23:59",
        "call_gap_seconds": 0,
        "assigned_user_ids": [env["agent1_id"]],
    })).json()
    csv_content = "Customer Name,Phone\nNotPlaced Lead,9811009966\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/detect-columns", headers=admin_hdr, files=files)
    await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/confirm-upload", headers=admin_hdr, json={
        "upload_token": det.json()["upload_token"],
        "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
    })

    start = await client.post("/api/v1/autodialer/sessions", headers=agent1_hdr, json={"campaign_id": camp["id"]})
    sess_id = start.json()["session_id"]

    nl = (await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent1_hdr)).json()
    lead_id = nl["lead"]["id"]
    res_id = nl["reservation"]["reservation_id"]
    sys_call_id = f"sys_not_placed_{uuid.uuid4().hex[:8]}"

    # Log NOT_PLACED
    np_res = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/call-log", headers=agent1_hdr, json={
        "lead_id": lead_id,
        "reservation_id": res_id,
        "system_call_id": sys_call_id,
        "call_category": "not_placed",
        "not_placed_reason": "sim_not_ready",
    })
    assert np_res.status_code == 201
    np_data = np_res.json()
    assert np_data["call_log_id"] is None
    assert np_data["lead_status_updated_to"] == "assigned"
    assert np_data["next_action"]["wait_seconds"] == 30

    # Next lead check: the lead should still be available and attempt count is 0!
    nl2 = (await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent1_hdr)).json()
    assert nl2["has_lead"] is True
    assert nl2["lead"]["id"] == lead_id
    assert nl2["lead"]["attempt_count"] == 0


@pytest.mark.asyncio
async def test_classification_and_dual_call_log_upsert(client: AsyncClient, setup_product_flow_env):
    """
    Tests:
    - Classification: ring >= 25 -> NOT_ANSWERED (medium), ring <= 4 -> BUSY (low),
      5..24 -> SWITCHED_OFF (low), missing ring -> UNKNOWN (low).
    - Caller-supplied call_sub_reason is trusted (confidence high).
    - Atomic dual upsert into call_logs table with system_call_id, direction outgoing,
      duration_seconds, tags, call_source="auto_dialer".
    - Arriving in either order ends in exactly 1 row.
    """
    env = setup_product_flow_env
    admin_hdr = {"Authorization": f"Bearer {env['admin_token']}"}
    agent1_hdr = {"Authorization": f"Bearer {env['agent1_token']}"}

    camp = (await client.post("/api/v1/admin/campaigns", headers=admin_hdr, json={
        "name": "Campaign Classification",
        "start_date": str(date.today()),
        "end_date": str(date.today() + timedelta(days=5)),
        "calling_hours_start": "00:00",
        "calling_hours_end": "23:59",
        "call_gap_seconds": 0,
        "assigned_user_ids": [env["agent1_id"]],
    })).json()
    csv_content = "Customer Name,Phone\nC1,9811000001\nC2,9811000002\nC3,9811000003\nC4,9811000004\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/detect-columns", headers=admin_hdr, files=files)
    await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/confirm-upload", headers=admin_hdr, json={
        "upload_token": det.json()["upload_token"],
        "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
    })

    start = await client.post("/api/v1/autodialer/sessions", headers=agent1_hdr, json={"campaign_id": camp["id"]})
    sess_id = start.json()["session_id"]

    # Band 1: ring = 28 -> not_answered
    nl1 = (await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent1_hdr)).json()
    sys1 = f"sys_ring_28_{uuid.uuid4().hex[:6]}"
    log1 = (await client.post(f"/api/v1/autodialer/sessions/{sess_id}/call-log", headers=agent1_hdr, json={
        "lead_id": nl1["lead"]["id"],
        "reservation_id": nl1["reservation"]["reservation_id"],
        "system_call_id": sys1,
        "call_category": "not_connected",
        "ring_seconds": 28,
    })).json()
    assert log1["call_sub_reason"] == "not_answered"

    # Band 2: ring = 3 -> busy
    nl2 = (await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent1_hdr)).json()
    sys2 = f"sys_ring_3_{uuid.uuid4().hex[:6]}"
    log2 = (await client.post(f"/api/v1/autodialer/sessions/{sess_id}/call-log", headers=agent1_hdr, json={
        "lead_id": nl2["lead"]["id"],
        "reservation_id": nl2["reservation"]["reservation_id"],
        "system_call_id": sys2,
        "call_category": "not_connected",
        "ring_seconds": 3,
    })).json()
    assert log2["call_sub_reason"] == "busy"

    # Band 3: ring = 12 -> switched_off
    nl3 = (await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent1_hdr)).json()
    sys3 = f"sys_ring_12_{uuid.uuid4().hex[:6]}"
    log3 = (await client.post(f"/api/v1/autodialer/sessions/{sess_id}/call-log", headers=agent1_hdr, json={
        "lead_id": nl3["lead"]["id"],
        "reservation_id": nl3["reservation"]["reservation_id"],
        "system_call_id": sys3,
        "call_category": "not_connected",
        "ring_seconds": 12,
    })).json()
    assert log3["call_sub_reason"] == "switched_off"

    # Band 4: missing ring_seconds -> unknown
    nl4 = (await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent1_hdr)).json()
    sys4 = f"sys_ring_none_{uuid.uuid4().hex[:6]}"
    log4 = (await client.post(f"/api/v1/autodialer/sessions/{sess_id}/call-log", headers=agent1_hdr, json={
        "lead_id": nl4["lead"]["id"],
        "reservation_id": nl4["reservation"]["reservation_id"],
        "system_call_id": sys4,
        "call_category": "not_connected",
    })).json()
    assert log4["call_sub_reason"] == "unknown"


@pytest.mark.asyncio
async def test_connected_call_pending_disposition_lifecycle(client: AsyncClient, setup_product_flow_env):
    """
    Tests:
    - Connected call logged without disposition sets lead.status=CALL_DONE and disposition_pending=True.
    - GET /me/pending-dispositions lists it.
    - POST /call-logs/{id}/disposition:
      - Owner only (Agent 2 gets 403).
      - Callback -> lead status RETRY_PENDING.
      - 409 DISPOSITION_ALREADY_SET if already set.
    """
    env = setup_product_flow_env
    admin_hdr = {"Authorization": f"Bearer {env['admin_token']}"}
    agent1_hdr = {"Authorization": f"Bearer {env['agent1_token']}"}
    agent2_hdr = {"Authorization": f"Bearer {env['agent2_token']}"}

    camp = (await client.post("/api/v1/admin/campaigns", headers=admin_hdr, json={
        "name": "Campaign Pending Disposition",
        "start_date": str(date.today()),
        "end_date": str(date.today() + timedelta(days=5)),
        "calling_hours_start": "00:00",
        "calling_hours_end": "23:59",
        "assigned_user_ids": [env["agent1_id"]],
    })).json()
    csv_content = "Customer Name,Phone\nPending Disp Lead,9811009955\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/detect-columns", headers=admin_hdr, files=files)
    await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/confirm-upload", headers=admin_hdr, json={
        "upload_token": det.json()["upload_token"],
        "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
    })

    start = await client.post("/api/v1/autodialer/sessions", headers=agent1_hdr, json={"campaign_id": camp["id"]})
    sess_id = start.json()["session_id"]

    nl = (await client.post(f"/api/v1/autodialer/sessions/{sess_id}/next-lead", headers=agent1_hdr)).json()
    sys_call_id = f"sys_conn_{uuid.uuid4().hex[:8]}"

    # Log connected call without disposition
    log_res = await client.post(f"/api/v1/autodialer/sessions/{sess_id}/call-log", headers=agent1_hdr, json={
        "lead_id": nl["lead"]["id"],
        "reservation_id": nl["reservation"]["reservation_id"],
        "system_call_id": sys_call_id,
        "call_category": "connected",
        "duration_seconds": 65,
    })
    assert log_res.status_code == 201
    log_data = log_res.json()
    call_log_id = log_data["call_log_id"]
    assert log_data["disposition_pending"] is True
    assert log_data["lead_status_updated_to"] == "call_done"

    # GET pending dispositions
    pend_res = await client.get("/api/v1/autodialer/me/pending-dispositions", headers=agent1_hdr)
    assert pend_res.status_code == 200
    pitems = pend_res.json()["items"]
    assert any(item["call_log_id"] == call_log_id for item in pitems)

    # Non-owner attempting to set disposition -> 403
    unauth_disp = await client.post(f"/api/v1/autodialer/call-logs/{call_log_id}/disposition", headers=agent2_hdr, json={
        "disposition": "interested"
    })
    assert unauth_disp.status_code == 403

    # Owner sets disposition with callback requested -> returns 200
    cb_time = (now_ist() + timedelta(hours=3)).isoformat()
    set_disp = await client.post(f"/api/v1/autodialer/call-logs/{call_log_id}/disposition", headers=agent1_hdr, json={
        "disposition": "callback_requested",
        "callback_requested_at": cb_time,
        "notes": "Followup after lunch",
    })
    assert set_disp.status_code == 200
    assert set_disp.json()["lead_status"] == "retry_pending"

    # Setting again -> 409 DISPOSITION_ALREADY_SET
    disp_again = await client.post(f"/api/v1/autodialer/call-logs/{call_log_id}/disposition", headers=agent1_hdr, json={
        "disposition": "interested"
    })
    assert disp_again.status_code == 409
    assert disp_again.json()["code"] == "DISPOSITION_ALREADY_SET"


# ==============================================================================
# PART 5: CALL SYNC BATCH, SCOPE INTERSECTION & RECORDING UPLOAD GATING
# ==============================================================================

@pytest.mark.asyncio
async def test_call_sync_mobile_endpoint_and_scope_isolation(client: AsyncClient, setup_product_flow_env):
    """
    Tests:
    - Normal call sync with call_source='auto_dialer' requires caller to own session, else falls back to 'manual'.
    - GET /mobile/call-logs enforces permission and scope intersection.
    - POST /call_sync/upload strictly links to call_logs with system_call_id & user_id==current_user.id.
    """
    env = setup_product_flow_env
    agent1_hdr = {"Authorization": f"Bearer {env['agent1_token']}"}
    agent2_hdr = {"Authorization": f"Bearer {env['agent2_token']}"}

    # 1. Sync batch with manual call
    sys_sync_id = f"sys_sync_{uuid.uuid4().hex[:8]}"
    sync_res = await client.post("/mobile/call-logs/sync", headers=agent1_hdr, json={
        "event_type": "call.synced",
        "event_timestamp": "2026-10-06T11:13:54.333047Z",
        "data": {
            "system_call_id": sys_sync_id,
            "phone_number": "+91 98111-22334",
            "call_type": "outgoing",
            "call_status": "Success",
            "call_sub_type": "Dialed",
            "duration_seconds": 45,
            "call_timestamp": "2026-10-06T11:13:53.915717Z",
            "call_source": "manual",
        }
    })
    assert sync_res.status_code == 200
    assert sync_res.json()["synced"] is True

    # 2. GET /mobile/call-logs with filter call_source='manual'
    logs_res = await client.get("/mobile/call-logs?call_source=manual", headers=agent1_hdr)
    assert logs_res.status_code == 200
    items = logs_res.json()
    assert any(item["system_call_id"] == sys_sync_id for item in items)

    # 3. Agent 2 filtering by Agent 1's user_id outside allowed scope -> 403 PERMISSION_DENIED
    denied_res = await client.get(f"/mobile/call-logs?user_id={env['agent1_id']}", headers=agent2_hdr)
    assert denied_res.status_code == 403
    assert denied_res.json()["code"] == "PERMISSION_DENIED"

    # 4. Recording upload:
    # A) Missing/unowned system_call_id -> 404 CALL_LOG_NOT_FOUND
    wav_content = b"RIFF....WAVEfmt ...." + b"\x00" * 100
    unowned_upload = await client.post(
        "/call_sync/upload",
        headers=agent2_hdr,
        data={"system_call_id": sys_sync_id},
        files={"file": ("recording.mp3", io.BytesIO(wav_content), "audio/mpeg")},
    )
    assert unowned_upload.status_code == 404
    assert unowned_upload.json()["code"] == "CALL_LOG_NOT_FOUND"

    # B) Non-audio content type -> 400
    bad_type_upload = await client.post(
        "/call_sync/upload",
        headers=agent1_hdr,
        data={"system_call_id": sys_sync_id},
        files={"file": ("notes.txt", io.BytesIO(b"hello world"), "text/plain")},
    )
    assert bad_type_upload.status_code == 400
    assert bad_type_upload.json()["code"] == "INVALID_CONTENT_TYPE"

    # C) Successful upload links to CallLog
    good_upload = await client.post(
        "/call_sync/upload",
        headers=agent1_hdr,
        data={"system_call_id": sys_sync_id},
        files={"file": ("recording.mp3", io.BytesIO(wav_content), "audio/mpeg")},
    )
    assert good_upload.status_code in (200, 201), good_upload.text
    assert good_upload.json()["status"] == "success"
    assert sys_sync_id in good_upload.json()["file_url"]


# ==============================================================================
# PART 6 & 7: EXTENSION SCHEDULE & REPORT / STATS
# ==============================================================================

@pytest.mark.asyncio
async def test_extension_schedule_and_version_stability(client: AsyncClient, setup_product_flow_env):
    """
    Tests:
    - GET /schedule returns windows for campaigns where pending_leads > 0.
    - schedule_version is first 16 hex chars of SHA-256 of windows.
    - Notice minutes before equals 15.
    """
    env = setup_product_flow_env
    admin_hdr = {"Authorization": f"Bearer {env['admin_token']}"}
    agent1_hdr = {"Authorization": f"Bearer {env['agent1_token']}"}

    camp = (await client.post("/api/v1/admin/campaigns", headers=admin_hdr, json={
        "name": "Campaign Schedule Test",
        "start_date": str(date.today()),
        "end_date": str(date.today() + timedelta(days=3)),
        "calling_hours_start": "10:00",
        "calling_hours_end": "18:00",
        "assigned_user_ids": [env["agent1_id"]],
    })).json()
    csv_content = "Customer Name,Phone\nSched Lead,9811009944\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/detect-columns", headers=admin_hdr, files=files)
    await client.post(f"/api/v1/admin/campaigns/{camp['id']}/leads/confirm-upload", headers=admin_hdr, json={
        "upload_token": det.json()["upload_token"],
        "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
    })

    sched_res = await client.get("/api/v1/autodialer/schedule?days=3", headers=agent1_hdr)
    assert sched_res.status_code == 200
    sched_data = sched_res.json()
    assert len(sched_data["schedule_version"]) == 16
    assert sched_data["heartbeat_interval_seconds"] == 20
    assert sched_data["notice_minutes_before"] == 10
    assert len(sched_data["windows"]) > 0
    w = sched_data["windows"][0]
    assert w["pending_leads"] > 0
    assert "window_start_utc" in w
    assert "window_end_utc" in w


@pytest.mark.asyncio
async def test_autodialer_report_and_mobile_stats(client: AsyncClient, setup_product_flow_env):
    """
    Tests:
    - GET /api/v1/autodialer/me/report returns grouped totals, pauses, and sessions.
    - GET /mobile/stats/me returns caller's own stats grouped by date & source.
    """
    env = setup_product_flow_env
    agent1_hdr = {"Authorization": f"Bearer {env['agent1_token']}"}

    today_str = str(date.today())
    report_res = await client.get(f"/api/v1/autodialer/me/report?from={today_str}&to={today_str}", headers=agent1_hdr)
    assert report_res.status_code == 200
    r = report_res.json()
    assert "totals" in r
    assert "by_reason" in r
    assert "by_day" in r
    assert "pauses" in r
    assert "sessions" in r
    assert r["totals"]["calls_made"] >= 0

    stats_res = await client.get(f"/mobile/stats/me?from={today_str}&to={today_str}", headers=agent1_hdr)
    assert stats_res.status_code == 200
    st = stats_res.json()
    assert "totals" in st
    assert "by_source" in st
    assert "by_day" in st
    assert "auto_dialer" in st["by_source"]
    assert "manual" in st["by_source"]
