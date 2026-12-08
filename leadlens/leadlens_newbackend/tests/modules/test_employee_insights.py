import io
import uuid
import csv
from datetime import datetime, date, timedelta, timezone
from zoneinfo import ZoneInfo
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.datetime_utils import APP_TZ, to_ist, now_ist
from app.core.database import tenant_db_manager
from app.core.security import create_access_token
from app.modules.payment_flow.models import Plan, PlanFeature
from app.modules.payment_flow.service import (
    seed_plans_and_pricing,
    activate_subscription,
    clear_org_features_cache,
)
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.hierarchy.models import Designation, DesignationPermission, PermissionScope
from app.modules.call_sync.models import CallLog, AuditLog
from app.modules.autodialer.models import Lead, DialerCallLog
from app.modules.call_sync.tracking_service import export_rate_limiter
from app.shared.exceptions import BadRequestError

from app.modules.employee_insights.metrics import (
    compute_avg_talk_seconds,
    compute_rate_pct,
    compute_delta_pct,
    determine_call_tracking_status,
    resolve_employee_range,
    build_day_buckets,
    build_week_buckets,
    format_contact_name,
)


# ==============================================================================
# PURE UNIT TESTS (metrics.py)
# ==============================================================================

def test_metrics_avg_talk_seconds():
    # Dashboard summary definition: round(talk_time / total_calls) if total_calls > 0 else 0
    assert compute_avg_talk_seconds(125, 2) == 62
    assert compute_avg_talk_seconds(0, 0) == 0
    assert compute_avg_talk_seconds(100, 0) == 0


def test_metrics_rate_pct():
    assert compute_rate_pct(5, 10) == 50.0
    assert compute_rate_pct(1, 3) == 33.3
    assert compute_rate_pct(0, 0) == 0.0


def test_metrics_delta_pct():
    assert compute_delta_pct(150, 100) == 50.0
    assert compute_delta_pct(80, 100) == -20.0
    assert compute_delta_pct(100, 0) is None


def test_determine_call_tracking_status():
    plans_with_sync = {1, 2}

    # 1. active + plan in set -> True, None
    en, reason = determine_call_tracking_status("active", 1, plans_with_sync)
    assert en is True and reason is None

    # 2. active + plan not in set -> False, "plan_lacks_call_sync"
    en, reason = determine_call_tracking_status("active", 99, plans_with_sync)
    assert en is False and reason == "plan_lacks_call_sync"

    # 3. active + no plan -> False, "no_plan"
    en, reason = determine_call_tracking_status("active", None, plans_with_sync)
    assert en is False and reason == "no_plan"

    # 4. inactive -> False, "user_inactive"
    en, reason = determine_call_tracking_status("invited", 1, plans_with_sync)
    assert en is False and reason == "user_inactive"

    en, reason = determine_call_tracking_status("disabled", 1, plans_with_sync)
    assert en is False and reason == "user_inactive"


def test_resolve_employee_range_presets():
    # Preset "all" must raise 400 VALIDATION_ERROR
    with pytest.raises(BadRequestError) as exc_info:
        resolve_employee_range(preset="all")
    assert exc_info.value.code == "VALIDATION_ERROR"

    # Custom range > 366 days must raise 400 VALIDATION_ERROR
    with pytest.raises(BadRequestError):
        resolve_employee_range(preset="custom", from_str="2025-01-01", to_str="2026-02-15")

    # Custom range to < from must raise 400 VALIDATION_ERROR
    with pytest.raises(BadRequestError):
        resolve_employee_range(preset="custom", from_str="2026-10-15", to_str="2026-10-10")

    # 7d preset
    start_utc, end_utc, prev_start, prev_end, r_dict = resolve_employee_range(preset="7d")
    assert r_dict["days"] == 7
    assert r_dict["timezone"] == "Asia/Kolkata"
    from_d = date.fromisoformat(r_dict["from"])
    prev_to_d = date.fromisoformat(r_dict["previous_to"])
    assert prev_to_d == from_d - timedelta(days=1)
    prev_from_d = date.fromisoformat(r_dict["previous_from"])
    assert (prev_to_d - prev_from_d).days + 1 == 7


def test_ist_late_night_call_window():
    # Call at 23:30 IST on 2026-10-15
    # IST is UTC+05:30 -> UTC is 18:00 on 2026-10-15
    dt_ist = datetime(2026, 10, 15, 23, 30, tzinfo=APP_TZ)
    dt_utc = dt_ist.astimezone(timezone.utc)

    start_utc, end_utc, _, _, r_dict = resolve_employee_range(
        preset="custom", from_str="2026-10-15", to_str="2026-10-15"
    )
    assert start_utc <= dt_utc < end_utc
    assert r_dict["days"] == 1


# ==============================================================================
# INTEGRATION TEST FIXTURES
# ==============================================================================

@pytest_asyncio.fixture
async def setup_insights_env(client: AsyncClient, db_session):
    export_rate_limiter.reset()
    await seed_plans_and_pricing(db_session)

    # Silver plan (has admin_dashboard, call_sync, and call_recording)
    silver_stmt = (
        select(Plan.id)
        .where(Plan.name == "Silver")
    )
    silver_plan_id = (await db_session.execute(silver_stmt)).scalars().first()

    uid = uuid.uuid4().hex[:6]

    # Register & approve Org A
    reg_a = await client.post("/register", json={
        "org_name": f"Org A {uid}",
        "gst_number": f"27AAAAA{hash(uid) % 9000 + 1000}A1Z1",
        "contact_name": "Admin A",
        "email": f"admin_a_{uid}@test.com",
        "phone": "+919876543210",
    })
    req_a_id = reg_a.json()["id"]

    admin_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_token = admin_login.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    approve_a = await client.post(f"/owner/registrations/{req_a_id}/approve", headers=owner_headers)
    org_a_id = approve_a.json()["organization_id"]

    await activate_subscription(db_session, org_a_id, amount=999.00, gateway="mock")

    # Invalidate cached plans
    import app.modules.master_settings.service as ms_service
    ms_service._MASTER_PLANS_CACHE = (0.0, [])

    # Provision users and roles in Org A tenant DB
    tenant_a_session = await tenant_db_manager.get_tenant_session_by_org_id(org_a_id, db_session)
    async with tenant_a_session:
        # System Admin Designation (all permissions with scope "all")
        admin_desig = Designation(title=f"Admin_{uid}", level=1, is_system=True)
        tenant_a_session.add(admin_desig)
        await tenant_a_session.flush()

        # Manager Designation (team scope for view_call_logs and manage_users)
        mgr_desig = Designation(title=f"Manager_{uid}", level=2, is_system=False)
        tenant_a_session.add(mgr_desig)
        await tenant_a_session.flush()
        tenant_a_session.add_all([
            DesignationPermission(designation_id=mgr_desig.id, permission_key="view_call_logs", scope=PermissionScope.TEAM),
            DesignationPermission(designation_id=mgr_desig.id, permission_key="manage_users", scope=PermissionScope.TEAM),
            DesignationPermission(designation_id=mgr_desig.id, permission_key="export_reports", scope=PermissionScope.TEAM),
            DesignationPermission(designation_id=mgr_desig.id, permission_key="play_recordings", scope=PermissionScope.TEAM),
        ])

        # Employee Designation (own scope)
        emp_desig = Designation(title=f"Agent_{uid}", level=3, is_system=False)
        tenant_a_session.add(emp_desig)
        await tenant_a_session.flush()
        tenant_a_session.add_all([
            DesignationPermission(designation_id=emp_desig.id, permission_key="view_call_logs", scope=PermissionScope.OWN),
            DesignationPermission(designation_id=emp_desig.id, permission_key="export_reports", scope=PermissionScope.OWN),
        ])

        # 1. Admin User
        admin_user = User(
            email=f"admin_{uid}@test.com",
            full_name="Super Admin",
            password_hash="hash",
            role=UserRole.ADMIN,
            plan_id=silver_plan_id,
            status=TenantUserStatus.ACTIVE,
            designation_id=admin_desig.id,
        )
        tenant_a_session.add(admin_user)
        await tenant_a_session.flush()

        # 2. Manager User (reports to Admin)
        manager_user = User(
            email=f"manager_{uid}@test.com",
            full_name="Team Manager",
            password_hash="hash",
            role=UserRole.EMPLOYEE,
            plan_id=silver_plan_id,
            status=TenantUserStatus.ACTIVE,
            designation_id=mgr_desig.id,
            reports_to_user_id=admin_user.id,
        )
        tenant_a_session.add(manager_user)
        await tenant_a_session.flush()

        # 3. Employee 1 (reports to Manager)
        emp1 = User(
            email=f"emp1_{uid}@test.com",
            full_name="Alice Smith",
            phone="+919111111111",
            password_hash="hash",
            role=UserRole.EMPLOYEE,
            plan_id=silver_plan_id,
            status=TenantUserStatus.ACTIVE,
            designation_id=emp_desig.id,
            reports_to_user_id=manager_user.id,
        )
        # 4. Employee 2 (reports directly to Admin, outside Manager's subtree)
        emp2 = User(
            email=f"emp2_{uid}@test.com",
            full_name="Bob Jones",
            phone="+919222222222",
            password_hash="hash",
            role=UserRole.EMPLOYEE,
            plan_id=silver_plan_id,
            status=TenantUserStatus.ACTIVE,
            designation_id=emp_desig.id,
            reports_to_user_id=admin_user.id,
        )
        # 5. Inactive User
        emp3_inactive = User(
            email=f"emp3_{uid}@test.com",
            full_name="Charlie Inactive",
            password_hash="hash",
            role=UserRole.EMPLOYEE,
            plan_id=silver_plan_id,
            status=TenantUserStatus.DISABLED,
            designation_id=emp_desig.id,
            reports_to_user_id=manager_user.id,
        )
        tenant_a_session.add_all([emp1, emp2, emp3_inactive])
        await tenant_a_session.flush()

        # Seed Lead for contact name lookup
        lead = Lead(
            phone="+919876500001",
            first_name="Ramesh",
            last_name="Kumar",
        )
        tenant_a_session.add(lead)

        now = now_ist()
        t1 = now - timedelta(hours=2)
        t2 = now - timedelta(hours=3)
        t3 = now - timedelta(hours=4)
        t4 = now - timedelta(hours=5)

        # Call 1: Outgoing Completed, 120s
        c1 = CallLog(
            user_id=emp1.id,
            system_call_id=f"sys_1_{uid}",
            phone_number="+919876500001",
            direction="outgoing",
            status="completed",
            duration_seconds=120,
            call_timestamp=t1,
            recording_url="https://teststorage.blob.core.windows.net/call-recordings/call1.mp4",
        )
        # Call 2: Incoming Missed, 0s
        c2 = CallLog(
            user_id=emp1.id,
            system_call_id=f"sys_2_{uid}",
            phone_number="+919876500001",
            direction="incoming",
            status="missed",
            duration_seconds=0,
            call_timestamp=t2,
        )
        # Call 3: Incoming Answered, 60s
        c3 = CallLog(
            user_id=emp1.id,
            system_call_id=f"sys_3_{uid}",
            phone_number="+919876500002",
            direction="incoming",
            status="completed",
            duration_seconds=60,
            call_timestamp=t3,
        )
        # Call 4: Outgoing No Answer, 0s, reason: busy
        c4 = CallLog(
            user_id=emp1.id,
            system_call_id=f"sys_4_{uid}",
            phone_number="+919876500003",
            direction="outgoing",
            status="no_answer",
            not_connected_reason="busy",
            duration_seconds=0,
            call_timestamp=t4,
        )
        tenant_a_session.add_all([c1, c2, c3, c4])
        await tenant_a_session.commit()

        await tenant_a_session.refresh(admin_user)
        await tenant_a_session.refresh(manager_user)
        await tenant_a_session.refresh(emp1)
        await tenant_a_session.refresh(emp2)
        await tenant_a_session.refresh(emp3_inactive)

        admin_id = admin_user.id
        manager_id = manager_user.id
        emp1_id = emp1.id
        emp2_id = emp2.id
        emp3_id = emp3_inactive.id
        c1_id = c1.id

    clear_org_features_cache(org_a_id)

    admin_token = create_access_token({"sub": str(admin_id), "tenant_id": org_a_id, "scope": "full_access", "role": "admin"})
    manager_token = create_access_token({"sub": str(manager_id), "tenant_id": org_a_id, "scope": "full_access", "role": "employee"})
    emp1_token = create_access_token({"sub": str(emp1_id), "tenant_id": org_a_id, "scope": "full_access", "role": "employee"})

    return {
        "org_id": org_a_id,
        "admin_id": admin_id,
        "admin_token": admin_token,
        "manager_id": manager_id,
        "manager_token": manager_token,
        "emp1_id": emp1_id,
        "emp1_token": emp1_token,
        "emp2_id": emp2_id,
        "emp3_id": emp3_id,
        "c1_id": c1_id,
        "silver_plan_id": silver_plan_id,
    }


# ==============================================================================
# ROUTE 1: EMPLOYEE DIRECTORY TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_get_employee_directory_and_summary_isolation(client: AsyncClient, setup_insights_env):
    env = setup_insights_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    # Query with filter that matches only Alice
    res = await client.get("/admin/employees?search=Alice", headers=headers)
    assert res.status_code == 200
    data = res.json()

    # Items matched only Alice
    assert data["total_count"] == 1
    assert len(data["items"]) == 1
    assert data["items"][0]["full_name"] == "Alice Smith"

    # Summary ignores filters & search, but respects scope (total non-deleted users)
    summary = data["summary"]
    assert summary["total_employees"] >= 5
    assert summary["active_users"] >= 4
    assert summary["designations_in_use"] >= 3


@pytest.mark.asyncio
async def test_employee_directory_manager_subtree_filtering(client: AsyncClient, setup_insights_env):
    env = setup_insights_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    # manager_id filter returns that manager's subtree excluding the manager
    res = await client.get(f"/admin/employees?manager_id={env['manager_id']}", headers=headers)
    assert res.status_code == 200
    items = res.json()["items"]
    returned_ids = {it["id"] for it in items}
    assert env["emp1_id"] in returned_ids
    assert env["manager_id"] not in returned_ids


@pytest.mark.asyncio
async def test_employee_directory_scope_restriction(client: AsyncClient, setup_insights_env):
    env = setup_insights_env
    mgr_headers = {"Authorization": f"Bearer {env['manager_token']}"}
    res = await client.get("/admin/employees", headers=mgr_headers)
    assert res.status_code == 200
    returned_ids = {it["id"] for it in res.json()["items"]}
    assert env["emp1_id"] in returned_ids
    assert env["emp2_id"] not in returned_ids


# ==============================================================================
# ROUTE 2: EMPLOYEE DIRECTORY EXPORT TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_export_employees_directory(client: AsyncClient, setup_insights_env, db_session):
    env = setup_insights_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    res = await client.get("/admin/employees/export?format=csv", headers=headers)
    assert res.status_code == 200
    assert "text/csv" in res.headers["content-type"]
    assert "attachment; filename=" in res.headers["content-disposition"]

    content = res.content.decode("utf-8")
    reader = csv.reader(io.StringIO(content))
    rows = list(reader)
    header = rows[0]
    assert "System ID" in header
    assert "Name" in header
    assert "Created (Times in IST)" in header

    # Verify AuditLog recorded
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(env["org_id"], db_session)
    async with tenant_session:
        stmt = select(AuditLog).where(AuditLog.action == "export_employees")
        audit_entry = (await tenant_session.execute(stmt)).scalars().first()
        assert audit_entry is not None
        assert audit_entry.details["format"] == "csv"


@pytest.mark.asyncio
async def test_export_employees_rate_limit(client: AsyncClient, setup_insights_env):
    env = setup_insights_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    export_rate_limiter.reset()
    for _ in range(5):
        res = await client.get("/admin/employees/export?format=csv", headers=headers)
        assert res.status_code == 200

    # 6th request within window -> 429
    res6 = await client.get("/admin/employees/export?format=csv", headers=headers)
    assert res6.status_code == 429
    assert res6.json()["code"] == "RATE_LIMITED"


# ==============================================================================
# ROUTE 3: EMPLOYEE DETAILS PROFILE TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_get_employee_details(client: AsyncClient, setup_insights_env):
    env = setup_insights_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    # Fetch Alice details
    res = await client.get(f"/admin/employees/{env['emp1_id']}", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["id"] == env["emp1_id"]
    assert data["full_name"] == "Alice Smith"
    assert data["reporting_manager"]["id"] == env["manager_id"]
    assert data["reporting_manager"]["full_name"] == "Team Manager"
    assert "Manager_" in data["reporting_manager"]["designation_title"]
    assert data["call_tracking"]["enabled"] is True

    # Ensure no 'Z' in timestamp (all IST)
    assert "Z" not in data["created_at"]
    assert "+05:30" in data["created_at"]


@pytest.mark.asyncio
async def test_employee_visibility_gating(client: AsyncClient, setup_insights_env):
    env = setup_insights_env
    mgr_headers = {"Authorization": f"Bearer {env['manager_token']}"}

    # Manager can see emp1 (in subtree)
    res = await client.get(f"/admin/employees/{env['emp1_id']}", headers=mgr_headers)
    assert res.status_code == 200

    # Manager cannot see emp2 (outside subtree) -> 403 PERMISSION_DENIED
    res_forbidden = await client.get(f"/admin/employees/{env['emp2_id']}", headers=mgr_headers)
    assert res_forbidden.status_code == 403
    assert res_forbidden.json()["code"] == "PERMISSION_DENIED"

    # Non-existent employee -> 404 NOT_FOUND
    res_404 = await client.get("/admin/employees/99999", headers=mgr_headers)
    assert res_404.status_code == 404
    assert res_404.json()["code"] == "NOT_FOUND"


# ==============================================================================
# ROUTE 4 & 5: OVERVIEW & PERFORMANCE & KPI FIXTURE TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_employee_overview_and_performance_kpis(client: AsyncClient, setup_insights_env):
    env = setup_insights_env
    emp_id = env["emp1_id"]
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    # Test GET /admin/employees/{id}/overview
    res = await client.get(f"/admin/employees/{emp_id}/overview?range=today", headers=headers)
    assert res.status_code == 200
    data = res.json()

    kpis = data["kpis"]
    assert kpis["total_calls"] == 4
    assert kpis["answered_calls"] == 2
    assert kpis["missed_calls"] == 1
    assert kpis["talk_time_seconds"] == 180  # 120 + 60
    assert kpis["avg_talk_seconds"] == 45    # 180 / 4 = 45
    assert kpis["answer_rate_pct"] == 50.0   # 2 / 4 * 100
    assert kpis["missed_rate_pct"] == 25.0   # 1 / 4 * 100

    # Type distribution adds up to total
    type_dist = data["type_distribution"]
    assert type_dist["total"] == 4
    assert type_dist["outgoing"]["count"] + type_dist["incoming"]["count"] + type_dist["missed"]["count"] == 4
    assert type_dist["outgoing"]["count"] == 2  # c1, c4
    assert type_dist["incoming"]["count"] == 1  # c3
    assert type_dist["missed"]["count"] == 1    # c2

    # Status breakdown adds up to total
    sb = data["status_breakdown"]
    total_sb_count = sum(item["count"] for item in sb)
    assert total_sb_count == 4

    # Contact name check
    top_nums = data["top_numbers"]
    assert len(top_nums) > 0
    num1 = next((n for n in top_nums if n["phone_number"] == "+919876500001"), None)
    assert num1 is not None
    assert num1["contact_name"] == "Ramesh Kumar"

    # Talk time extrema
    tt = data["talk_time"]
    assert tt["longest"]["seconds"] == 120
    assert tt["shortest"]["seconds"] == 60

    # Never return recording_url in overview response
    res_str = res.text
    assert "https://teststorage.blob.core.windows.net" not in res_str
    assert '"recording_url"' not in res_str

    # Test Performance route
    perf_res = await client.get(f"/admin/employees/{emp_id}/performance?range=today&interval=day", headers=headers)
    assert perf_res.status_code == 200
    p_data = perf_res.json()
    assert len(p_data["by_call_type"]) == 2
    assert len(p_data["recent_days"]) >= 1


# ==============================================================================
# ROUTE 6 & 7: CALL LOGS & EXPORT TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_get_employee_call_logs_and_search(client: AsyncClient, setup_insights_env):
    env = setup_insights_env
    emp_id = env["emp1_id"]
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    # Search by lead name "Ramesh"
    res = await client.get(f"/admin/employees/{emp_id}/call-logs?range=today&search=Ramesh", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["total_count"] >= 1
    for it in data["items"]:
        assert it["phone_number"] == "+919876500001"
        assert it["contact_name"] == "Ramesh Kumar"
        assert it["has_recording"] in (True, False)
        # Verify no raw recording_url exposed
        assert "recording_url" not in it

    # include_summary=false
    res_no_sum = await client.get(f"/admin/employees/{emp_id}/call-logs?range=today&include_summary=false", headers=headers)
    assert res_no_sum.status_code == 200
    assert res_no_sum.json()["summary"] is None


@pytest.mark.asyncio
async def test_export_employee_call_logs_csv_and_audit(client: AsyncClient, setup_insights_env, db_session):
    env = setup_insights_env
    emp_id = env["emp1_id"]
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    res = await client.get(f"/admin/employees/{emp_id}/call-logs/export?format=csv&range=today", headers=headers)
    assert res.status_code == 200
    assert "text/csv" in res.headers["content-type"]

    content = res.content.decode("utf-8")
    assert "Date (Times in IST)" in content
    assert "Duration (hh:mm:ss)" in content

    # Verify audit row created
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(env["org_id"], db_session)
    async with tenant_session:
        stmt = select(AuditLog).where(AuditLog.action == "export_employee_calls")
        entry = (await tenant_session.execute(stmt)).scalars().first()
        assert entry is not None
        assert entry.details["employee_id"] == emp_id


# ==============================================================================
# ROUTE 8: CALL RECORDING PLAYBACK / DOWNLOAD TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_get_call_recording_route(client: AsyncClient, setup_insights_env, db_session):
    env = setup_insights_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}
    c_id = env["c1_id"]

    # Request recording playback
    res = await client.get(f"/admin/call-logs/{c_id}/recording?download=false", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["call_log_id"] == c_id
    assert "url" in data
    assert "+05:30" in data["expires_at"]
    assert data["employee"]["id"] == env["emp1_id"]
    assert data["employee"]["full_name"] == "Alice Smith"

    # Verify audit log row
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(env["org_id"], db_session)
    async with tenant_session:
        stmt = select(AuditLog).where(AuditLog.action == "recording_played")
        audit_entry = (await tenant_session.execute(stmt)).scalars().first()
        assert audit_entry is not None
        assert audit_entry.details["call_log_id"] == c_id


@pytest.mark.asyncio
async def test_recording_route_nonexistent_or_missing(client: AsyncClient, setup_insights_env):
    env = setup_insights_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    # Call does not exist -> 404
    res = await client.get("/admin/call-logs/99999/recording", headers=headers)
    assert res.status_code == 404
    assert res.json()["code"] == "NOT_FOUND"


# ==============================================================================
# GATING MATRIX TESTS (402, 403, 402)
# ==============================================================================

@pytest.mark.asyncio
async def test_gating_matrix(client: AsyncClient, db_session):
    uid = uuid.uuid4().hex[:6]
    # Register & approve Org without activating subscription -> 402 SUBSCRIPTION_INACTIVE
    reg = await client.post("/register", json={
        "org_name": f"Gating Org {uid}",
        "gst_number": f"27AAAAA{hash(uid) % 9000 + 1000}A1Z1",
        "contact_name": "Gating Admin",
        "email": f"gating_{uid}@test.com",
        "phone": "+919876543210",
    })
    req_id = reg.json()["id"]

    admin_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_token = admin_login.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    approve = await client.post(f"/owner/registrations/{req_id}/approve", headers=owner_headers)
    inactive_org_id = approve.json()["organization_id"]

    token = create_access_token({"sub": "1", "tenant_id": inactive_org_id, "scope": "full_access", "role": "admin"})
    res = await client.get("/admin/employees", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 402
    assert res.json()["code"] == "SUBSCRIPTION_INACTIVE"
