import io
import uuid
from datetime import datetime, timezone, timedelta
from app.core.datetime_utils import now_ist
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.database import TenantBase, tenant_db_manager
from app.core.security import create_access_token
from app.modules.call_sync.models import CallLog
from app.modules.call_sync.service import resolve_call_status
from app.modules.hierarchy.models import Designation, DesignationPermission, Permission, PermissionScope
from app.modules.hierarchy.service import seed_permissions
from app.modules.organizations.models import Organization, OrganizationStatus
from app.modules.payment_flow.models import Plan, PlanFeature, Subscription, SubscriptionStatus
from app.modules.payment_flow.service import seed_plans_and_pricing, activate_subscription
from app.modules.tenant_users.models import User, TenantUserStatus, UserRole


@pytest_asyncio.fixture
async def setup_sync_tenant(client: AsyncClient, db_session):
    """
    Fixture that creates an active organization, provisions tenant tables (including call_logs),
    seeds plans & permissions, activates Bronze plan (which includes call_sync feature),
    and returns org, super_admin user, and JWT token.
    """
    await seed_plans_and_pricing(db_session)

    uid = uuid.uuid4().hex[:6]
    email = f"sync_user_{uid}@testcorp.com"
    org_name = f"Sync Corp {uid}"
    digits_part = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits_part}A1Z5"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Sync Admin",
        "email": email,
        "phone": "+919876543210"
    })
    req_id = reg_res.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token_owner = owner_login.json()["access_token"]

    approve_res = await client.post(
        f"/owner/registrations/{req_id}/approve",
        headers={"Authorization": f"Bearer {token_owner}"}
    )
    org_id = approve_res.json()["organization_id"]

    # Activate subscription for org (flips org.status to ACTIVE)
    await activate_subscription(db_session, org_id, amount=499.00, gateway="mock")

    # Fetch org
    res_org = await db_session.execute(select(Organization).where(Organization.id == org_id))
    org = res_org.scalar_one()

    # Provision tenant tables (call_logs) and assign Bronze plan (id=1, includes call_sync)
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        engine = tenant_session.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(tenant_session)
        await tenant_session.flush()

        user_res = await tenant_session.execute(select(User).where(User.email == email))
        super_admin = user_res.scalar_one()

        # Fetch Bronze plan id (includes call_sync)
        res_plan = await db_session.execute(select(Plan).where(Plan.name == "Bronze"))
        bronze_plan = res_plan.scalar_one()
        super_admin.plan_id = bronze_plan.id

        await tenant_session.commit()
        admin_id = super_admin.id

    token = create_access_token({
        "sub": str(admin_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "super_admin"
    })
    return org, admin_id, token


# ==============================================================================
# TEST 1: RESOLVE CALL STATUS FUNCTION
# ==============================================================================

def test_resolve_call_status_all_combinations(caplog):
    """Test 1: resolve_call_status returns correct value for all 7 defined combinations and 'failed' with warning for unmapped."""
    assert resolve_call_status("outgoing", "Success", "Dialed") == "completed"
    assert resolve_call_status("outgoing", "UnAnswered", "Dialed") == "no_answer"
    assert resolve_call_status("outgoing", "UnAnswered", "Missed") == "no_answer"
    assert resolve_call_status("outgoing", "Success", "Dropped") == "dropped"
    assert resolve_call_status("incoming", "Success", "Answered") == "completed"
    assert resolve_call_status("incoming", "UnAnswered", "Missed") == "missed"
    assert resolve_call_status("incoming", "Success", "Dropped") == "dropped"

    # Unmapped combination
    res_failed = resolve_call_status("incoming", "Unknown", "Unknown")
    assert res_failed == "failed"
    assert "Unmapped call status combination" in caplog.text


# ==============================================================================
# TEST 2: VALID CALL SYNC CREATES ROW
# ==============================================================================

@pytest.mark.asyncio
async def test_valid_call_sync_creates_row(client: AsyncClient, db_session, setup_sync_tenant):
    """Test 2: Valid sync call creates a call_logs row with translated status and raw_payload."""
    org, admin_id, token = setup_sync_tenant
    headers = {"Authorization": f"Bearer {token}"}
    sys_call_id = f"sys_{uuid.uuid4().hex[:8]}"

    payload = {
        "event_type": "call.synced",
        "event_timestamp": "2026-10-06T11:13:54.333047Z",
        "data": {
            "system_call_id": sys_call_id,
            "phone_number": "+917002910589",
            "call_type": "incoming",
            "call_status": "Success",
            "call_sub_type": "Answered",
            "duration_seconds": 45,
            "call_timestamp": "2026-10-06T11:13:53.915717Z"
        }
    }

    res = await client.post("/mobile/call-logs/sync", json=payload, headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["synced"] is True
    assert data["already_existed"] is False
    assert data["call_log_id"] is not None

    # Check tenant DB record
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_session:
        stmt = select(CallLog).where(CallLog.system_call_id == sys_call_id)
        res_log = await tenant_session.execute(stmt)
        log_entry = res_log.scalar_one()

        assert log_entry.user_id == admin_id
        assert log_entry.phone_number == "+917002910589"
        assert log_entry.direction == "incoming"
        assert log_entry.status == "completed"
        assert log_entry.duration_seconds == 45
        assert log_entry.raw_payload["call_status"] == "Success"
        assert log_entry.raw_payload["call_sub_type"] == "Answered"


# ==============================================================================
# TEST 3: DEDUPLICATION NO-OP
# ==============================================================================

@pytest.mark.asyncio
async def test_duplicate_system_call_id_returns_already_existed(client: AsyncClient, db_session, setup_sync_tenant):
    """Test 3: Sync call with previously-seen system_call_id is a no-op returning already_existed=True."""
    org, admin_id, token = setup_sync_tenant
    headers = {"Authorization": f"Bearer {token}"}
    sys_call_id = f"sys_dup_{uuid.uuid4().hex[:8]}"

    payload = {
        "event_type": "call.synced",
        "event_timestamp": "2026-10-06T11:13:54.333047Z",
        "data": {
            "system_call_id": sys_call_id,
            "phone_number": "+917002910589",
            "call_type": "outgoing",
            "call_status": "Success",
            "call_sub_type": "Dialed",
            "duration_seconds": 60,
            "call_timestamp": "2026-10-06T11:13:53.915717Z"
        }
    }

    res1 = await client.post("/mobile/call-logs/sync", json=payload, headers=headers)
    assert res1.status_code == 200
    first_id = res1.json()["call_log_id"]

    res2 = await client.post("/mobile/call-logs/sync", json=payload, headers=headers)
    assert res2.status_code == 200
    data2 = res2.json()
    assert data2["synced"] is False
    assert data2["already_existed"] is True
    assert data2["call_log_id"] == first_id


# ==============================================================================
# TEST 4: USER WITHOUT SYNC_CALL_LOGS PERMISSION GETS 403
# ==============================================================================

@pytest.mark.asyncio
async def test_user_without_sync_permission_gets_403(client: AsyncClient, db_session, setup_sync_tenant):
    """Test 4: User without sync_call_logs permission gets 403 Forbidden."""
    org, _, _ = setup_sync_tenant

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_session:
        # Create non-system designation with NO permissions assigned
        no_perm_desig = Designation(title="Restricted Rep", level=4, is_system=False)
        tenant_session.add(no_perm_desig)
        await tenant_session.flush()

        restricted_user = User(
            full_name="Restricted User",
            email=f"rest_{uuid.uuid4().hex[:4]}@test.com",
            status=TenantUserStatus.ACTIVE,
            role=UserRole.EMPLOYEE,
            designation_id=no_perm_desig.id,
            plan_id=1,  # Has Bronze plan, but no designation permission
        )
        tenant_session.add(restricted_user)
        await tenant_session.commit()
        restricted_id = restricted_user.id

    restricted_token = create_access_token({
        "sub": str(restricted_id),
        "tenant_id": org.id,
        "scope": "full_access",
        "role": "employee"
    })
    headers = {"Authorization": f"Bearer {restricted_token}"}

    payload = {
        "event_type": "call.synced",
        "event_timestamp": "2026-10-06T11:13:54.333047Z",
        "data": {
            "system_call_id": f"sys_noperm_{uuid.uuid4().hex[:8]}",
            "phone_number": "+917002910589",
            "call_type": "outgoing",
            "call_status": "Success",
            "call_sub_type": "Dialed",
            "duration_seconds": 10,
            "call_timestamp": "2026-10-06T11:13:53.915717Z"
        }
    }

    res = await client.post("/mobile/call-logs/sync", json=payload, headers=headers)
    assert res.status_code == 403
    assert "permission to sync call logs" in res.json()["detail"]


# ==============================================================================
# TEST 5: USER PLAN WITHOUT CALL_SYNC FEATURE GETS 402
# ==============================================================================

@pytest.mark.asyncio
async def test_user_without_plan_or_feature_gets_402(client: AsyncClient, db_session, setup_sync_tenant):
    """Test 5: User whose plan doesn't include call_sync (or user has plan_id=None) gets 402."""
    org, admin_id, token = setup_sync_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # Unassign plan_id from admin_id
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_session:
        stmt_u = select(User).where(User.id == admin_id)
        u = (await tenant_session.execute(stmt_u)).scalar_one()
        u.plan_id = None
        await tenant_session.commit()

    payload = {
        "event_type": "call.synced",
        "event_timestamp": "2026-10-06T11:13:54.333047Z",
        "data": {
            "system_call_id": f"sys_noplan_{uuid.uuid4().hex[:8]}",
            "phone_number": "+917002910589",
            "call_type": "outgoing",
            "call_status": "Success",
            "call_sub_type": "Dialed",
            "duration_seconds": 10,
            "call_timestamp": "2026-10-06T11:13:53.915717Z"
        }
    }

    res = await client.post("/mobile/call-logs/sync", json=payload, headers=headers)
    assert res.status_code == 402
    assert "Call sync isn't included in your current plan" in res.json()["detail"]


# ==============================================================================
# TEST 6: INACTIVE ORG GETS 402 AT STEP 1
# ==============================================================================

@pytest.mark.asyncio
async def test_inactive_org_gets_402_at_step1(client: AsyncClient, db_session, setup_sync_tenant):
    """Test 6: An org with inactive subscription gets 402 before permission/plan checks."""
    org, _, token = setup_sync_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # Flip organization status back to SETUP (inactive)
    res_org = await db_session.execute(select(Organization).where(Organization.id == org.id))
    db_org = res_org.scalar_one()
    db_org.status = OrganizationStatus.SETUP
    await db_session.commit()

    payload = {
        "event_type": "call.synced",
        "event_timestamp": "2026-10-06T11:13:54.333047Z",
        "data": {
            "system_call_id": f"sys_inactive_{uuid.uuid4().hex[:8]}",
            "phone_number": "+917002910589",
            "call_type": "outgoing",
            "call_status": "Success",
            "call_sub_type": "Dialed",
            "duration_seconds": 10,
            "call_timestamp": "2026-10-06T11:13:53.915717Z"
        }
    }

    res = await client.post("/mobile/call-logs/sync", json=payload, headers=headers)
    assert res.status_code == 402
    assert "subscription isn't active" in res.json()["detail"]


# ==============================================================================
# TEST 7: CRITICAL MULTI-TENANT ISOLATION TEST
# ==============================================================================

@pytest.mark.asyncio
async def test_multi_tenant_isolation_org_a_never_touches_org_b(client: AsyncClient, db_session, setup_sync_tenant):
    """
    Test 7: MULTI-TENANT ISOLATION TEST
    Creates two separate tenant DBs (Org A and Org B). Log in as Org A user, call sync_call,
    and assert call_logs row exists ONLY in Org A's database, and Org B's database is untouched.
    """
    org_a, admin_a_id, token_a = setup_sync_tenant

    # Create Org B
    uid_b = uuid.uuid4().hex[:6]
    email_b = f"org_b_admin_{uid_b}@testcorp.com"
    reg_b = await client.post("/register", json={
        "org_name": f"Org B {uid_b}",
        "gst_number": f"27AAAAB{hash(uid_b) % 9000 + 1000}B1Z5",
        "contact_name": "Org B Admin",
        "email": email_b,
        "phone": "+919800000000"
    })
    req_b_id = reg_b.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token_owner = owner_login.json()["access_token"]
    approve_b = await client.post(f"/owner/registrations/{req_b_id}/approve", headers={"Authorization": f"Bearer {token_owner}"})
    org_b_id = approve_b.json()["organization_id"]

    # Provision tenant tables for Org B
    tenant_session_b = await tenant_db_manager.get_tenant_session_by_org_id(org_b_id, db_session)
    async with tenant_session_b:
        engine_b = tenant_session_b.bind
        async with engine_b.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

    # Org A performs sync
    sys_call_isolation = f"sys_iso_{uuid.uuid4().hex[:8]}"
    payload = {
        "event_type": "call.synced",
        "event_timestamp": "2026-10-06T11:13:54.333047Z",
        "data": {
            "system_call_id": sys_call_isolation,
            "phone_number": "+917002910589",
            "call_type": "incoming",
            "call_status": "Success",
            "call_sub_type": "Answered",
            "duration_seconds": 120,
            "call_timestamp": "2026-10-06T11:13:53.915717Z"
        }
    }

    res = await client.post("/mobile/call-logs/sync", json=payload, headers={"Authorization": f"Bearer {token_a}"})
    assert res.status_code == 200
    assert res.json()["synced"] is True

    # Assert record EXISTS in Org A's DB
    tenant_session_a = await tenant_db_manager.get_tenant_session_by_org_id(org_a.id, db_session)
    async with tenant_session_a:
        stmt_a = select(CallLog).where(CallLog.system_call_id == sys_call_isolation)
        row_a = (await tenant_session_a.execute(stmt_a)).scalar_one_or_none()
        assert row_a is not None
        assert row_a.user_id == admin_a_id

    # Assert record DOES NOT EXIST in Org B's DB
    async with tenant_session_b:
        stmt_b = select(CallLog).where(CallLog.system_call_id == sys_call_isolation)
        row_b = (await tenant_session_b.execute(stmt_b)).scalar_one_or_none()
        assert row_b is None


# ==============================================================================
# TEST 8: USER_ID COMES ONLY FROM JWT (PAYLOAD USER_ID IGNORED)
# ==============================================================================

@pytest.mark.asyncio
async def test_user_id_comes_only_from_jwt(client: AsyncClient, db_session, setup_sync_tenant):
    """Test 8: user_id in the created row matches current_user.id from JWT regardless of payload body extra fields."""
    org, admin_id, token = setup_sync_tenant
    headers = {"Authorization": f"Bearer {token}"}
    sys_call_id = f"sys_fake_user_{uuid.uuid4().hex[:8]}"

    # Smuggle fake user_id = 9999 into payload
    payload = {
        "event_type": "call.synced",
        "event_timestamp": "2026-10-06T11:13:54.333047Z",
        "data": {
            "system_call_id": sys_call_id,
            "phone_number": "+917002910589",
            "call_type": "outgoing",
            "call_status": "Success",
            "call_sub_type": "Dialed",
            "duration_seconds": 30,
            "call_timestamp": "2026-10-06T11:13:53.915717Z",
            "user_id": 9999,  # Attempt to smuggle fake user ID
        }
    }

    res = await client.post("/mobile/call-logs/sync", json=payload, headers=headers)
    assert res.status_code == 200

    # Assert database user_id is admin_id (from JWT), NOT 9999
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_session:
        stmt = select(CallLog).where(CallLog.system_call_id == sys_call_id)
        row = (await tenant_session.execute(stmt)).scalar_one()
        assert row.user_id == admin_id
        assert row.user_id != 9999


# ==============================================================================
# TEST 9: BATCH ARRAY CALL LOGS SYNC & DURATION HEALING
# ==============================================================================

@pytest.mark.asyncio
async def test_batch_array_call_sync(client: AsyncClient, db_session, setup_sync_tenant):
    """
    Test 9: Verifies that:
    1. Sending an array of call logs returns a matching array of responses.
    2. Response objects contain system_call_id, call_log_id, synced, already_existed, corrected.
    3. If an existing call had duration_seconds == 0, sending duration_seconds > 0 updates the DB duration.
    4. Invalid records return error details per item without breaking the rest of the batch.
    """
    org, admin_id, token = setup_sync_tenant
    headers = {"Authorization": f"Bearer {token}"}

    id_new = f"sys_batch_new_{uuid.uuid4().hex[:6]}"
    id_zero = f"sys_batch_zero_{uuid.uuid4().hex[:6]}"
    id_bad = f"sys_batch_bad_{uuid.uuid4().hex[:6]}"

    now = now_ist()
    t_call = (now - timedelta(minutes=2)).isoformat()
    t_ev = now.isoformat()

    # Step 1: Pre-insert a call with duration_seconds = 0
    pre_payload = {
        "event_type": "call.synced",
        "event_timestamp": t_ev,
        "data": {
            "system_call_id": id_zero,
            "phone_number": "+919876543210",
            "call_type": "outgoing",
            "call_status": "Success",
            "call_sub_type": "Dialed",
            "duration_seconds": 0,
            "call_timestamp": t_call
        }
    }
    res_pre = await client.post("/mobile/call-logs/sync", json=pre_payload, headers=headers)
    assert res_pre.status_code == 200
    zero_log_id = res_pre.json()["call_log_id"]

    # Step 2: Send array with:
    # Item 1: brand new call log (duration 25s)
    # Item 2: id_zero call log, now reporting duration 48s (heals duration)
    # Item 3: invalid future timestamp (error)
    batch_payload = [
        {
            "event_type": "call.synced",
            "event_timestamp": t_ev,
            "data": {
                "system_call_id": id_new,
                "phone_number": "+919799211997",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 25,
                "call_timestamp": t_call,
                "call_source": "manual"
            }
        },
        {
            "event_type": "call.synced",
            "event_timestamp": t_ev,
            "data": {
                "system_call_id": id_zero,
                "phone_number": "+919876543210",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 48,
                "call_timestamp": t_call,
                "call_source": "manual"
            }
        },
        {
            "event_type": "call.synced",
            "event_timestamp": t_ev,
            "data": {
                "system_call_id": id_bad,
                "phone_number": "+919111111111",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 10,
                "call_timestamp": "2028-12-31T12:00:00Z",
                "call_source": "manual"
            }
        }
    ]

    res_batch = await client.post("/mobile/call-logs/sync", json=batch_payload, headers=headers)
    assert res_batch.status_code == 200
    resp_list = res_batch.json()

    # Must be a list
    assert isinstance(resp_list, list)
    assert len(resp_list) == 3

    # Item 1: New log synced
    assert resp_list[0]["system_call_id"] == id_new
    assert resp_list[0]["synced"] is True
    assert resp_list[0]["already_existed"] is False
    assert resp_list[0]["call_log_id"] is not None

    # Item 2: Existing log updated with duration
    assert resp_list[1]["system_call_id"] == id_zero
    assert resp_list[1]["call_log_id"] == zero_log_id
    assert resp_list[1]["already_existed"] is True
    assert resp_list[1]["corrected"] is True
    assert resp_list[1]["synced"] is True

    # Item 3: Bad timestamp -> has error
    assert resp_list[2]["system_call_id"] == id_bad
    assert resp_list[2]["synced"] is False
    assert resp_list[2].get("call_log_id") is None
    assert "error" in resp_list[2]

    # Verify DB has updated duration for item 2
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_session:
        stmt = select(CallLog).where(CallLog.system_call_id == id_zero)
        row = (await tenant_session.execute(stmt)).scalar_one()
        assert row.duration_seconds == 48
        assert row.status == "completed"

    # Step 3: Send duplicate batch with no changes (exact Image 2 match)
    res_dup = await client.post("/mobile/call-logs/sync", json=[batch_payload[0]], headers=headers)
    assert res_dup.status_code == 200
    dup_list = res_dup.json()
    assert isinstance(dup_list, list)
    assert len(dup_list) == 1
    assert dup_list[0]["synced"] is False
    assert dup_list[0]["already_existed"] is True
    assert dup_list[0]["corrected"] is False
    assert dup_list[0]["system_call_id"] == id_new



@pytest.mark.asyncio
async def test_call_sync_schedule_settings_flow(client: AsyncClient, setup_sync_tenant, db_session):
    """
    Test 10: Call sync schedule settings API.
    - Super Admin can fetch default settings (09:30 - 19:00, 15 min gap, Mon-Sat).
    - Super Admin can update settings.
    - Validation prevents invalid time format or invalid intervals.
    - Regular employee can GET settings (for mobile app background scheduler).
    - Regular employee CANNOT PUT settings (403 Forbidden).
    """
    org, super_admin, token = setup_sync_tenant
    admin_headers = {"Authorization": f"Bearer {token}"}

    # 1. GET default settings
    res_get = await client.get("/api/v1/call-sync/schedule-settings", headers=admin_headers)
    assert res_get.status_code == 200
    data = res_get.json()
    assert data["is_auto_sync_enabled"] is True
    assert data["start_time"] == "09:30"
    assert data["end_time"] == "19:00"
    assert data["interval_minutes"] == 15
    assert "Mon" in data["working_days"]

    # 2. PUT update settings
    update_payload = {
        "is_auto_sync_enabled": True,
        "start_time": "10:00",
        "end_time": "18:30",
        "interval_minutes": 30,
        "working_days": ["Mon", "Tue", "Wed", "Thu", "Fri"],
    }
    res_put = await client.put("/api/v1/call-sync/schedule-settings", json=update_payload, headers=admin_headers)
    assert res_put.status_code == 200
    updated_data = res_put.json()
    assert updated_data["start_time"] == "10:00"
    assert updated_data["end_time"] == "18:30"
    assert updated_data["interval_minutes"] == 30
    assert updated_data["working_days"] == ["Mon", "Tue", "Wed", "Thu", "Fri"]

    # 3. Validation: Invalid time format -> 400
    res_bad_time = await client.put("/api/v1/call-sync/schedule-settings", json={"start_time": "25:00"}, headers=admin_headers)
    assert res_bad_time.status_code == 400

    # Validation: Invalid interval -> 400
    res_bad_int = await client.put("/api/v1/call-sync/schedule-settings", json={"interval_minutes": 0}, headers=admin_headers)
    assert res_bad_int.status_code == 400

    # 4. Create an employee user
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_session:
        emp = User(
            full_name="Sync Agent",
            email="agent_sync@testcorp.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
        )
        tenant_session.add(emp)
        await tenant_session.commit()
        await tenant_session.refresh(emp)
        emp_id = emp.id

    emp_token = create_access_token({
        "sub": str(emp_id),
        "tenant_id": org.id,
        "org_id": org.id,
        "org_code": org.org_code,
        "role": "employee",
        "scope": "full_access",
    })
    emp_headers = {"Authorization": f"Bearer {emp_token}"}

    # Employee CAN read settings (used by LeadLens mobile app background scheduler)
    res_emp_get = await client.get("/api/v1/call-sync/schedule-settings", headers=emp_headers)
    assert res_emp_get.status_code == 200
    assert res_emp_get.json()["interval_minutes"] == 30

    # Employee CANNOT update settings (403 Forbidden)
    res_emp_put = await client.put("/api/v1/call-sync/schedule-settings", json={"interval_minutes": 60}, headers=emp_headers)
    assert res_emp_put.status_code == 403



@pytest.mark.asyncio
async def test_batch_recording_upload_up_to_5_files(client: AsyncClient, setup_sync_tenant, db_session):
    """
    Test 11: Batch recording upload route:
    - Assigns Silver plan (which includes call_recording feature).
    - Pre-creates 3 call logs.
    - Uploads 3 audio recording files in a single multipart/form-data request.
    - Verifies all 3 recordings are saved and linked to CallLog.
    - Verifies partial failure handling (1 valid, 1 invalid system_call_id).
    - Verifies limit validation (max 5 files).
    """
    org, super_admin_id, token = setup_sync_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Upgrade user to Silver plan (includes 'call_recording' feature)
    res_silver = await db_session.execute(select(Plan).where(Plan.name == "Silver"))
    silver_plan = res_silver.scalar_one()
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_session:
        u = (await tenant_session.execute(select(User).where(User.id == super_admin_id))).scalar_one()
        u.plan_id = silver_plan.id
        await tenant_session.commit()

    # 2. Pre-create 3 call logs
    id_1 = f"rec_test_{uuid.uuid4().hex[:6]}"
    id_2 = f"rec_test_{uuid.uuid4().hex[:6]}"
    id_3 = f"rec_test_{uuid.uuid4().hex[:6]}"

    sync_payload = [
        {
            "event_type": "call.synced",
            "event_timestamp": now_ist().isoformat(),
            "data": {
                "system_call_id": id_1,
                "phone_number": "+919876543210",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 15,
                "call_timestamp": (now_ist() - timedelta(minutes=1)).isoformat(),
                "call_timestamp_epoch_ms": int((now_ist() - timedelta(minutes=1)).timestamp() * 1000),
                "call_source": "manual"
            }
        },
        {
            "event_type": "call.synced",
            "event_timestamp": now_ist().isoformat(),
            "data": {
                "system_call_id": id_2,
                "phone_number": "+919876543211",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 25,
                "call_timestamp": (now_ist() - timedelta(minutes=1)).isoformat(),
                "call_timestamp_epoch_ms": int((now_ist() - timedelta(minutes=1)).timestamp() * 1000),
                "call_source": "manual"
            }
        },
        {
            "event_type": "call.synced",
            "event_timestamp": now_ist().isoformat(),
            "data": {
                "system_call_id": id_3,
                "phone_number": "+919876543212",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 0,
                "call_timestamp": (now_ist() - timedelta(minutes=1)).isoformat(),
                "call_timestamp_epoch_ms": int((now_ist() - timedelta(minutes=1)).timestamp() * 1000),
                "call_source": "manual"
            }
        }
    ]
    res_sync = await client.post("/mobile/call-logs/sync", json=sync_payload, headers=headers)
    assert res_sync.status_code == 200

    # 3. Upload 3 audio recordings in one batch
    files = [
        ("files", ("call_rec_1.m4a", io.BytesIO(b"dummy_audio_bytes_1"), "audio/mp4")),
        ("files", ("call_rec_2.m4a", io.BytesIO(b"dummy_audio_bytes_2"), "audio/mp4")),
        ("files", ("call_rec_3.m4a", io.BytesIO(b"dummy_audio_bytes_3"), "audio/mp4")),
    ]
    data = {
        "system_call_ids": [id_1, id_2, id_3],
        "durations": ["15", "25", "35"], # Heals id_3 duration from 0 to 35
    }

    res_upload = await client.post(
        "/mobile/call-recordings/batch-upload",
        files=files,
        data=data,
        headers=headers,
    )
    assert res_upload.status_code == 200
    upload_results = res_upload.json()
    assert isinstance(upload_results, list)
    assert len(upload_results) == 3

    assert upload_results[0]["system_call_id"] == id_1
    assert upload_results[0]["status"] == "success"
    assert upload_results[0]["file_url"] is not None

    assert upload_results[1]["system_call_id"] == id_2
    assert upload_results[1]["status"] == "success"

    assert upload_results[2]["system_call_id"] == id_3
    assert upload_results[2]["status"] == "success"

    # Verify DB has recording_url and healed duration
    async with tenant_session:
        stmt3 = select(CallLog).where(CallLog.system_call_id == id_3)
        row3 = (await tenant_session.execute(stmt3)).scalar_one()
        assert row3.recording_url is not None
        assert row3.duration_seconds == 35

    # 4. Partial Failure Test: 1 valid, 1 invalid system_call_id
    partial_files = [
        ("files", ("valid.m4a", io.BytesIO(b"valid_audio"), "audio/mp4")),
        ("files", ("invalid.m4a", io.BytesIO(b"invalid_audio"), "audio/mp4")),
    ]
    partial_data = {
        "system_call_ids": [id_1, "non_existent_system_call_id_9999"],
    }
    res_partial = await client.post(
        "/api/v1/call-recordings/batch-upload",
        files=partial_files,
        data=partial_data,
        headers=headers,
    )
    assert res_partial.status_code == 200
    p_results = res_partial.json()
    assert len(p_results) == 2
    assert p_results[0]["status"] == "success"
    assert p_results[1]["status"] == "failed"
    assert "not found" in p_results[1]["error"].lower()

    # 5. Limit check: Exceeding 5 files -> 400 Bad Request
    too_many_files = [
        ("files", (f"rec_{i}.m4a", io.BytesIO(b"audio"), "audio/mp4"))
        for i in range(6)
    ]
    too_many_data = {
        "system_call_ids": [f"id_{i}" for i in range(6)]
    }
    res_limit = await client.post(
        "/mobile/call-recordings/batch-upload",
        files=too_many_files,
        data=too_many_data,
        headers=headers,
    )
    assert res_limit.status_code == 400
