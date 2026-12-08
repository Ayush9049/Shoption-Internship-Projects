import io
import uuid
import hashlib
from datetime import datetime, date, timedelta, timezone
from zoneinfo import ZoneInfo
import jwt
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.config import settings
from app.core.datetime_utils import APP_TZ, to_ist, now_ist
from app.core.database import tenant_db_manager
from app.core.security import create_access_token
from app.modules.payment_flow.models import Plan
from app.modules.payment_flow.service import (
    seed_plans_and_pricing,
    activate_subscription,
    clear_org_features_cache,
)
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.hierarchy.models import Designation, DesignationPermission, PermissionScope
from app.modules.call_sync.models import CallLog, AuditLog
from app.modules.autodialer.models import Lead, Campaign, DialerCallLog, CallDisposition
from app.modules.call_sync.tracking_service import export_rate_limiter
from app.modules.calling_analytics.service import recordings_rate_limiter, analysis_rate_limiter
from app.shared.exceptions import BadRequestError

from app.modules.calling_analytics.outcomes import (
    derive_outcome,
    compute_delta_pct,
    resolve_calling_range,
    DISPOSITION_LABELS,
    RESULT_LABELS,
)


# ==============================================================================
# PURE UNIT TESTS (outcomes.py)
# ==============================================================================

def test_derive_outcome_all_dispositions_and_results():
    # 1. Dispositions take precedence (group 'disposition')
    for disp_key, expected_label in DISPOSITION_LABELS.items():
        out = derive_outcome(status="completed", disposition=disp_key, not_connected_reason="busy")
        assert out["group"] == "disposition"
        assert out["key"] == disp_key
        assert out["label"] == expected_label

    # 2. Results when disposition is missing (group 'result')
    for status_key, expected_label in RESULT_LABELS.items():
        out = derive_outcome(status=status_key, disposition=None, not_connected_reason="busy")
        assert out["group"] == "result"
        assert out["key"] == status_key
        assert out["label"] == expected_label

    # 3. Unknown fallback
    out = derive_outcome(status="something_custom", disposition=None)
    assert out["group"] == "result"
    assert out["key"] == "something_custom"
    assert out["label"] == "Something Custom"


def test_compute_delta_pct():
    assert compute_delta_pct(150, 100) == 50.0
    assert compute_delta_pct(80, 100) == -20.0
    assert compute_delta_pct(100, 0) is None
    assert compute_delta_pct(0, 0) is None


def test_resolve_calling_range_validation():
    # Preset 'all' must raise 400 VALIDATION_ERROR
    with pytest.raises(BadRequestError) as exc_info:
        resolve_calling_range(preset="all")
    assert exc_info.value.code == "VALIDATION_ERROR"

    # Custom range > 92 days must raise 400 VALIDATION_ERROR
    with pytest.raises(BadRequestError):
        resolve_calling_range(preset="custom", from_str="2026-01-01", to_str="2026-05-01", max_days=92)

    # Custom range to < from must raise 400 VALIDATION_ERROR
    with pytest.raises(BadRequestError):
        resolve_calling_range(preset="custom", from_str="2026-10-15", to_str="2026-10-10")

    # Valid 7d range
    s_utc, e_utc, ps_utc, pe_utc, r_dict = resolve_calling_range(preset="7d", max_days=92)
    assert r_dict["days"] == 7
    assert r_dict["timezone"] == "Asia/Kolkata"
    assert "previous_from" in r_dict
    assert "previous_to" in r_dict


def test_ist_late_night_call_boundary():
    # Call at 23:30 IST on 2026-10-15
    ist_tz = ZoneInfo("Asia/Kolkata")
    dt_local = datetime(2026, 10, 15, 23, 30, tzinfo=ist_tz)
    dt_utc = dt_local.astimezone(timezone.utc)

    # 1-day range for 2026-10-15
    s_utc, e_utc, _, _, _ = resolve_calling_range(preset="custom", from_str="2026-10-15", to_str="2026-10-15")
    assert s_utc <= dt_utc < e_utc


# ==============================================================================
# INTEGRATION FIXTURES & DATA SETUP
# ==============================================================================

@pytest_asyncio.fixture
async def setup_calling_env(client: AsyncClient, db_session):
    export_rate_limiter.reset()
    recordings_rate_limiter.reset()
    analysis_rate_limiter.reset()

    await seed_plans_and_pricing(db_session)

    # Gold plan has admin_dashboard, call_sync, call_recording, sentiment_analysis
    gold_stmt = select(Plan.id).where(Plan.name == "Gold")
    gold_plan_id = (await db_session.execute(gold_stmt)).scalars().first()

    # Silver plan lacks sentiment_analysis
    silver_stmt = select(Plan.id).where(Plan.name == "Silver")
    silver_plan_id = (await db_session.execute(silver_stmt)).scalars().first()

    uid = uuid.uuid4().hex[:6]

    # Register & approve Org A
    reg_a = await client.post("/register", json={
        "org_name": f"Org Calling {uid}",
        "gst_number": f"27AAAAA{hash(uid) % 9000 + 1000}A1Z1",
        "contact_name": "Admin Calling",
        "email": f"calling_admin_{uid}@test.com",
        "phone": "+919876543210",
    })
    req_a_id = reg_a.json()["id"]

    admin_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_token = admin_login.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    approve_a = await client.post(f"/owner/registrations/{req_a_id}/approve", headers=owner_headers)
    org_a_id = approve_a.json()["organization_id"]

    await activate_subscription(db_session, org_a_id, amount=1499.00, gateway="mock")

    # Invalidate cached plans
    import app.modules.master_settings.service as ms_service
    ms_service._MASTER_PLANS_CACHE = (0.0, [])

    tenant_a_session = await tenant_db_manager.get_tenant_session_by_org_id(org_a_id, db_session)
    async with tenant_a_session:
        # 1. System Admin Designation (all permissions with scope "all")
        admin_desig = Designation(title=f"Admin_{uid}", level=1, is_system=True)
        tenant_a_session.add(admin_desig)
        await tenant_a_session.flush()

        # 2. Manager Designation (team scope for view_call_logs and play_recordings)
        mgr_desig = Designation(title=f"Manager_{uid}", level=2, is_system=False)
        tenant_a_session.add(mgr_desig)
        await tenant_a_session.flush()
        tenant_a_session.add_all([
            DesignationPermission(designation_id=mgr_desig.id, permission_key="view_call_logs", scope=PermissionScope.TEAM),
            DesignationPermission(designation_id=mgr_desig.id, permission_key="export_reports", scope=PermissionScope.TEAM),
            DesignationPermission(designation_id=mgr_desig.id, permission_key="play_recordings", scope=PermissionScope.TEAM),
        ])

        # 3. Agent Designation (own scope)
        emp_desig = Designation(title=f"Agent_{uid}", level=3, is_system=False)
        tenant_a_session.add(emp_desig)
        await tenant_a_session.flush()
        tenant_a_session.add_all([
            DesignationPermission(designation_id=emp_desig.id, permission_key="view_call_logs", scope=PermissionScope.OWN),
            DesignationPermission(designation_id=emp_desig.id, permission_key="export_reports", scope=PermissionScope.OWN),
        ])

        # Users:
        # Admin (all scope)
        admin_user = User(
            email=f"admin_{uid}@test.com",
            full_name="Alice Admin",
            password_hash="hash",
            role=UserRole.ADMIN,
            plan_id=gold_plan_id,
            status=TenantUserStatus.ACTIVE,
            designation_id=admin_desig.id,
        )
        tenant_a_session.add(admin_user)
        await tenant_a_session.flush()

        # Manager (team scope, reports to Admin)
        mgr_user = User(
            email=f"mgr_{uid}@test.com",
            full_name="Bob Manager",
            password_hash="hash",
            role=UserRole.EMPLOYEE,
            plan_id=gold_plan_id,
            status=TenantUserStatus.ACTIVE,
            designation_id=mgr_desig.id,
            reports_to_user_id=admin_user.id,
        )
        tenant_a_session.add(mgr_user)
        await tenant_a_session.flush()

        # Agent 1 (reports to Manager)
        agent1 = User(
            email=f"agent1_{uid}@test.com",
            full_name="Charlie Agent",
            password_hash="hash",
            role=UserRole.EMPLOYEE,
            plan_id=gold_plan_id,
            status=TenantUserStatus.ACTIVE,
            designation_id=emp_desig.id,
            reports_to_user_id=mgr_user.id,
        )
        # Agent 2 (outside Manager's subtree, reports directly to Admin)
        agent2 = User(
            email=f"agent2_{uid}@test.com",
            full_name="David Outsider",
            password_hash="hash",
            role=UserRole.EMPLOYEE,
            plan_id=gold_plan_id,
            status=TenantUserStatus.ACTIVE,
            designation_id=emp_desig.id,
            reports_to_user_id=admin_user.id,
        )
        tenant_a_session.add_all([agent1, agent2])
        await tenant_a_session.flush()

        # Campaign
        camp = Campaign(
            name=f"Q4 Sales Campaign {uid}",
            start_date=now_ist().date() - timedelta(days=10),
            end_date=now_ist().date() + timedelta(days=20),
            created_by=admin_user.id,
        )
        tenant_a_session.add(camp)
        await tenant_a_session.flush()

        # Leads
        lead1 = Lead(
            first_name="Jane",
            last_name="Doe",
            phone="+919876500001",
            campaign_id=camp.id,
            assigned_user_id=agent1.id,
        )
        lead2 = Lead(
            first_name="John",
            last_name="Smith",
            phone="+919876500002",
            campaign_id=camp.id,
            assigned_user_id=agent2.id,
        )
        tenant_a_session.add_all([lead1, lead2])
        await tenant_a_session.flush()

        # Call Logs for Agent 1 and Agent 2
        now_val = now_ist()
        # Call 1: Agent 1, Connected, Duration 120s, has recording, with interested disposition
        c1 = CallLog(
            user_id=agent1.id,
            system_call_id=f"sys_c1_{uid}",
            phone_number="+919876500001",
            lead_id=lead1.id,
            campaign_id=camp.id,
            direction="outgoing",
            status="completed",
            duration_seconds=120,
            call_timestamp=now_val - timedelta(hours=2),
            recording_url="https://teststorage.blob.core.windows.net/call-recordings/org1/audio1.mp3",
        )
        # Call 2: Agent 1, Incoming Missed, Duration 0s
        c2 = CallLog(
            user_id=agent1.id,
            system_call_id=f"sys_c2_{uid}",
            phone_number="+919876500001",
            lead_id=lead1.id,
            campaign_id=camp.id,
            direction="incoming",
            status="missed",
            duration_seconds=0,
            call_timestamp=now_val - timedelta(hours=4),
        )
        # Call 3: Agent 2, Connected, Duration 60s, has recording
        c3 = CallLog(
            user_id=agent2.id,
            system_call_id=f"sys_c3_{uid}",
            phone_number="+919876500002",
            lead_id=lead2.id,
            campaign_id=camp.id,
            direction="outgoing",
            status="completed",
            duration_seconds=60,
            call_timestamp=now_val - timedelta(hours=1),
            recording_url="https://teststorage.blob.core.windows.net/call-recordings/org1/audio2.mp3",
        )
        # Call 4 (Late night call at 23:30 IST): Agent 1, Connected
        ist_late = datetime(now_val.year, now_val.month, now_val.day, 23, 30, tzinfo=APP_TZ)
        if ist_late > now_val:
            ist_late = ist_late - timedelta(days=1)
        c4 = CallLog(
            user_id=agent1.id,
            system_call_id=f"sys_c4_{uid}",
            phone_number="+919876500001",
            direction="outgoing",
            status="completed",
            duration_seconds=45,
            call_timestamp=ist_late,
        )
        tenant_a_session.add_all([c1, c2, c3, c4])
        await tenant_a_session.flush()

        # DialerCallLog entry for c1 with disposition 'interested'
        from app.modules.autodialer.models import DialerSession
        sess = DialerSession(
            campaign_id=camp.id,
            user_id=agent1.id,
            started_at=now_val - timedelta(hours=3),
            expires_at=now_val + timedelta(hours=5),
        )
        tenant_a_session.add(sess)
        await tenant_a_session.flush()

        dc1 = DialerCallLog(
            session_id=sess.id,
            lead_id=lead1.id,
            user_id=agent1.id,
            system_call_id=f"sys_c1_{uid}",
            call_category="call",
            disposition=CallDisposition.INTERESTED.value,
            disposition_pending=False,
            notes="Client is interested in demo",
            duration_seconds=120,
            lead_status_after="interested",
        )
        tenant_a_session.add(dc1)
        await tenant_a_session.commit()

        admin_id = admin_user.id
        mgr_id = mgr_user.id
        agent1_id = agent1.id
        agent2_id = agent2.id
        camp_id = camp.id
        c1_id = c1.id
        c3_id = c3.id

    clear_org_features_cache(org_a_id)

    admin_token = create_access_token({"sub": str(admin_id), "tenant_id": org_a_id, "scope": "full_access", "role": "admin"})
    mgr_token = create_access_token({"sub": str(mgr_id), "tenant_id": org_a_id, "scope": "full_access", "role": "employee"})
    agent1_token = create_access_token({"sub": str(agent1_id), "tenant_id": org_a_id, "scope": "full_access", "role": "employee"})

    return {
        "org_id": org_a_id,
        "admin_token": admin_token,
        "mgr_token": mgr_token,
        "agent1_token": agent1_token,
        "admin_id": admin_id,
        "mgr_id": mgr_id,
        "agent1_id": agent1_id,
        "agent2_id": agent2_id,
        "camp_id": camp_id,
        "c1_id": c1_id,
        "c3_id": c3_id,
        "gold_plan_id": gold_plan_id,
        "silver_plan_id": silver_plan_id,
    }


# ==============================================================================
# INTEGRATION TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_get_call_log_filters(client: AsyncClient, setup_calling_env):
    env = setup_calling_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    res = await client.get("/admin/call-logs/filters", headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert "campaigns" in data
    assert any(c["id"] == env["camp_id"] for c in data["campaigns"])
    assert "employees" in data
    assert any(e["id"] == env["agent1_id"] for e in data["employees"])
    assert "result_options" in data
    assert any(r["key"] == "completed" and r["label"] == "Connected" for r in data["result_options"])
    assert "disposition_options" in data
    assert any(d["key"] == "interested" and d["label"] == "Interested" for d in data["disposition_options"])


@pytest.mark.asyncio
async def test_call_logs_list_and_summary_totals_match(client: AsyncClient, setup_calling_env):
    env = setup_calling_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    # Query with 7d preset and include_summary=true
    res = await client.get("/admin/call-logs?range=7d&include_summary=true", headers=headers)
    assert res.status_code == 200
    data = res.json()
    print("DEBUG DATA ITEMS:", len(data["items"]), [it["id"] for it in data["items"]])
    print("DEBUG DATA TOTALS:", data["summary"]["totals"])

    assert data["total_count"] == len(data["items"])
    assert data["summary"] is not None
    # total_calls in summary.totals must match total_count
    assert data["summary"]["totals"]["total_calls"] == data["total_count"]
    assert data["summary"]["totals"]["connected_calls"] >= 2
    assert data["summary"]["totals"]["missed_calls"] >= 1
    assert data["capabilities"]["can_play_recordings"] is True
    assert data["capabilities"]["can_analyze"] is True
    assert data["capabilities"]["can_export"] is True

    # Check item structure and IST timezone
    first_item = data["items"][0]
    assert "+05:30" in first_item["call_timestamp"]
    assert "outcome" in first_item
    assert "has_recording" in first_item
    # Verify no recording_url is leaked
    assert "recording_url" not in first_item


@pytest.mark.asyncio
async def test_scope_manager_restriction(client: AsyncClient, setup_calling_env):
    env = setup_calling_env
    mgr_headers = {"Authorization": f"Bearer {env['mgr_token']}"}

    # Manager has team scope (contains agent1, excludes agent2)
    res = await client.get("/admin/call-logs?range=7d", headers=mgr_headers)
    assert res.status_code == 200
    data = res.json()

    user_ids = {it["employee"]["id"] for it in data["items"]}
    assert env["agent1_id"] in user_ids
    assert env["agent2_id"] not in user_ids

    # Narrowing by employee_id within subtree -> 200 OK
    res_sub = await client.get(f"/admin/call-logs?range=7d&employee_id={env['agent1_id']}", headers=mgr_headers)
    assert res_sub.status_code == 200

    # Querying employee_id outside subtree -> 403 PERMISSION_DENIED
    res_out = await client.get(f"/admin/call-logs?range=7d&employee_id={env['agent2_id']}", headers=mgr_headers)
    assert res_out.status_code == 403
    assert res_out.json()["code"] == "PERMISSION_DENIED"


@pytest.mark.asyncio
async def test_status_and_disposition_filters(client: AsyncClient, setup_calling_env):
    env = setup_calling_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    # Filter status=missed
    res_missed = await client.get("/admin/call-logs?status=missed", headers=headers)
    assert res_missed.status_code == 200
    items_m = res_missed.json()["items"]
    assert all(it["status"] == "missed" for it in items_m)

    # Filter disposition=interested
    res_disp = await client.get("/admin/call-logs?disposition=interested", headers=headers)
    assert res_disp.status_code == 200
    items_d = res_disp.json()["items"]
    assert len(items_d) >= 1
    assert all(it["disposition"] == "interested" for it in items_d)


@pytest.mark.asyncio
async def test_search_filter(client: AsyncClient, setup_calling_env):
    env = setup_calling_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    # 1. Search by lead name
    res_lead = await client.get("/admin/call-logs?search=Jane", headers=headers)
    assert res_lead.status_code == 200
    assert any("Jane" in (it["lead"]["name"] or "") for it in res_lead.json()["items"] if it["lead"])

    # 2. Search by employee name
    res_emp = await client.get("/admin/call-logs?search=Charlie", headers=headers)
    assert res_emp.status_code == 200
    assert all("Charlie" in it["employee"]["full_name"] for it in res_emp.json()["items"])

    # 3. Search shorter than 3 chars is ignored (returns full list)
    res_short = await client.get("/admin/call-logs?search=Ch", headers=headers)
    assert res_short.status_code == 200
    assert res_short.json()["total_count"] >= 3


@pytest.mark.asyncio
async def test_single_call_id_override_mode(client: AsyncClient, setup_calling_env):
    env = setup_calling_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}
    c_id = env["c1_id"]

    # When call_id is given: returns single call with range=None and summary=None
    res = await client.get(f"/admin/call-logs?call_id={c_id}", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["range"] is None
    assert data["summary"] is None
    assert data["total_count"] == 1
    assert len(data["items"]) == 1
    assert data["items"][0]["id"] == c_id

    # Non-existent or out-of-scope call_id returns empty list, not 403
    mgr_headers = {"Authorization": f"Bearer {env['mgr_token']}"}
    c3_id = env["c3_id"]  # Agent 2's call, outside manager's scope
    res_out = await client.get(f"/admin/call-logs?call_id={c3_id}", headers=mgr_headers)
    assert res_out.status_code == 200
    assert res_out.json()["total_count"] == 0
    assert res_out.json()["items"] == []


@pytest.mark.asyncio
async def test_bulk_recording_links(client: AsyncClient, setup_calling_env):
    env = setup_calling_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}
    c1 = env["c1_id"]
    c3 = env["c3_id"]

    # Request bulk links with duplicate removal
    res = await client.get(f"/admin/call-logs/recordings/links?ids={c1},{c1},{c3},999999", headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert len(data["items"]) == 2
    # Verify filename format: {yyyymmdd_HHMM}_{employee name}_{call_log_id}.{ext}
    item1 = next(it for it in data["items"] if it["call_log_id"] == c1)
    assert f"_{c1}.mp3" in item1["filename"]
    assert "+05:30" in item1["expires_at"]
    # Phone number must not be in filename
    assert "98765" not in item1["filename"]

    # 999999 was skipped as not_found
    skipped_ids = {s["call_log_id"]: s["reason"] for s in data["skipped"]}
    assert skipped_ids[999999] == "not_found"

    # More than 20 IDs returns 400 VALIDATION_ERROR
    over_20 = ",".join(str(i) for i in range(1, 23))
    res_over = await client.get(f"/admin/call-logs/recordings/links?ids={over_20}", headers=headers)
    assert res_over.status_code == 400
    assert res_over.json()["code"] == "VALIDATION_ERROR"


@pytest.mark.asyncio
async def test_analysis_ticket_route(client: AsyncClient, setup_calling_env):
    env = setup_calling_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}
    c1 = env["c1_id"]

    # Set ticket secret in settings
    orig_secret = settings.ANALYSIS_TICKET_SECRET
    settings.ANALYSIS_TICKET_SECRET = "test-analysis-jwt-secret-key"

    try:
        res = await client.get(f"/admin/call-logs/{c1}/analysis-ticket", headers=headers)
        assert res.status_code == 200
        data = res.json()

        assert data["call_log_id"] == c1
        assert "url" in data
        assert data["ticket"] is not None
        assert "+05:30" in data["url_expires_at"]
        assert "+05:30" in data["ticket_expires_at"]

        # Decode ticket and verify claims
        claims = jwt.decode(data["ticket"], settings.ANALYSIS_TICKET_SECRET, algorithms=["HS256"], audience="leadlens-analysis")
        assert claims["iss"] == "leadlens-backend"
        assert claims["aud"] == "leadlens-analysis"
        assert claims["call_log_id"] == c1
        assert claims["url_sha256"] == hashlib.sha256(data["url"].encode("utf-8")).hexdigest()

        # Manager attempting ticket on Agent 2's call (outside subtree) -> 403
        mgr_headers = {"Authorization": f"Bearer {env['mgr_token']}"}
        c3 = env["c3_id"]
        res_out = await client.get(f"/admin/call-logs/{c3}/analysis-ticket", headers=mgr_headers)
        assert res_out.status_code == 403
        assert res_out.json()["code"] == "PERMISSION_DENIED"
    finally:
        settings.ANALYSIS_TICKET_SECRET = orig_secret


@pytest.mark.asyncio
async def test_exports_csv_and_xlsx(client: AsyncClient, setup_calling_env, db_session):
    env = setup_calling_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}

    # CSV Export (streamed)
    res_csv = await client.get("/admin/call-logs/export?format=csv&range=7d", headers=headers)
    assert res_csv.status_code == 200
    assert "text/csv" in res_csv.headers["Content-Type"]
    content_csv = res_csv.text
    assert "Date (Times in IST)" in content_csv
    assert "Charlie Agent" in content_csv

    # XLSX Export
    res_xlsx = await client.get("/admin/call-logs/export?format=xlsx&range=7d", headers=headers)
    assert res_xlsx.status_code == 200
    assert "openxmlformats" in res_xlsx.headers["Content-Type"]

    # Verify AuditLog row
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(env["org_id"], db_session)
    async with tenant_session:
        stmt = select(AuditLog).where(AuditLog.action == "export_call_log")
        audit_entry = (await tenant_session.execute(stmt)).scalars().first()
        assert audit_entry is not None
        assert audit_entry.details["format"] in ("csv", "xlsx")


@pytest.mark.asyncio
async def test_calling_analytics_gating_matrix(client: AsyncClient, db_session):
    uid = uuid.uuid4().hex[:6]
    # Register Org without subscription -> 402 SUBSCRIPTION_INACTIVE
    reg = await client.post("/register", json={
        "org_name": f"Inactive Org {uid}",
        "gst_number": f"27AAAAA{hash(uid) % 9000 + 1000}A1Z1",
        "contact_name": "Inactive Admin",
        "email": f"inact_{uid}@test.com",
        "phone": "+919876543210",
    })
    req_id = reg.json()["id"]

    admin_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_token = admin_login.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    approve = await client.post(f"/owner/registrations/{req_id}/approve", headers=owner_headers)
    inactive_org_id = approve.json()["organization_id"]

    token = create_access_token({"sub": "1", "tenant_id": inactive_org_id, "scope": "full_access", "role": "admin"})
    res = await client.get("/admin/call-logs", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 402
    assert res.json()["code"] == "SUBSCRIPTION_INACTIVE"
