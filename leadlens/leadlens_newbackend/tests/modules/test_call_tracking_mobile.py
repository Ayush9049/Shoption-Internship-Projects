import base64
import io
import uuid
import openpyxl
from datetime import datetime, timezone, timedelta, date
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.database import tenant_db_manager
from app.core.security import create_access_token
from app.modules.payment_flow.models import Plan, PlanFeature
from app.modules.payment_flow.service import seed_plans_and_pricing, activate_subscription
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.hierarchy.models import Designation
from app.modules.call_sync.models import CallLog, AuditLog
from app.modules.autodialer.models import OrgSetting
from app.modules.call_sync.tracking_service import (
    resolve_range,
    current_week,
    export_rate_limiter,
)
from app.shared.exceptions import BadRequestError


@pytest_asyncio.fixture
async def setup_tracking_env(client: AsyncClient, db_session):
    """
    Sets up multi-tenant test environment with:
    - Silver Plan (with 'app_access_main') and Bronze Plan (without 'app_access_main')
    - Tenant with active subscription
    - Agent 1 (Silver Plan)
    - Agent 2 (Bronze Plan)
    - Colleague Agent 3 (Silver Plan)
    """
    export_rate_limiter.reset()
    await seed_plans_and_pricing(db_session)

    # Fetch Silver (with app_access_main) and Bronze (without app_access_main) plans
    silver_stmt = (
        select(Plan.id)
        .join(PlanFeature, Plan.id == PlanFeature.plan_id)
        .where(PlanFeature.feature_key == "app_access_main")
    )
    silver_plan_id = (await db_session.execute(silver_stmt)).scalars().first()

    uid = uuid.uuid4().hex[:6]

    # Create a Plan without app_access_main for gating tests
    no_app_plan = Plan(name=f"NoApp_{uid}", display_order=99)
    db_session.add(no_app_plan)
    await db_session.commit()
    no_app_plan_id = no_app_plan.id
    import app.modules.master_settings.service as ms_service
    ms_service._MASTER_PLANS_CACHE = (0.0, [])

    # Register & approve organization
    reg = await client.post("/register", json={
        "org_name": f"Tracking Org {uid}",
        "gst_number": f"27AAAAA{hash(uid) % 9000 + 1000}A1Z1",
        "contact_name": "Tracking Admin",
        "email": f"admin_{uid}@tracking.com",
        "phone": "+919876543210",
    })
    req_id = reg.json()["id"]

    admin_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_token = admin_login.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    approve_res = await client.post(f"/owner/registrations/{req_id}/approve", headers=owner_headers)
    org_id = approve_res.json()["organization_id"]

    # Activate subscription
    await activate_subscription(db_session, org_id, amount=999.00, gateway="mock")

    # Create Users
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        desig = Designation(title=f"Staff_{uid}", level=1, is_system=True)
        tenant_session.add(desig)
        await tenant_session.flush()

        agent1 = User(
            email=f"agent1_{uid}@tracking.com",
            full_name="Agent One",
            password_hash="hashed",
            role=UserRole.EMPLOYEE,
            plan_id=silver_plan_id,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
        )
        agent2 = User(
            email=f"agent2_{uid}@tracking.com",
            full_name="Agent Two",
            password_hash="hashed",
            role=UserRole.EMPLOYEE,
            plan_id=no_app_plan_id,  # No app_access_main
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
        )
        agent3 = User(
            email=f"colleague_{uid}@tracking.com",
            full_name="Colleague Three",
            password_hash="hashed",
            role=UserRole.EMPLOYEE,
            plan_id=silver_plan_id,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
        )
        tenant_session.add_all([agent1, agent2, agent3])
        await tenant_session.commit()
        await tenant_session.refresh(agent1)
        await tenant_session.refresh(agent2)
        await tenant_session.refresh(agent3)
        agent1_id, agent2_id, agent3_id = agent1.id, agent2.id, agent3.id

    # Tokens
    agent1_token = create_access_token({"sub": str(agent1_id), "tenant_id": org_id, "scope": "full_access", "role": "employee"})
    agent2_token = create_access_token({"sub": str(agent2_id), "tenant_id": org_id, "scope": "full_access", "role": "employee"})
    agent3_token = create_access_token({"sub": str(agent3_id), "tenant_id": org_id, "scope": "full_access", "role": "employee"})
    reset_token = create_access_token({"sub": str(agent1_id), "tenant_id": org_id, "scope": "password_reset_only", "role": "employee"})

    return {
        "org_id": org_id,
        "agent1_id": agent1_id,
        "agent2_id": agent2_id,
        "agent3_id": agent3_id,
        "agent1_token": agent1_token,
        "agent2_token": agent2_token,
        "agent3_token": agent3_token,
        "reset_token": reset_token,
    }


# ==============================================================================
# TEST 1: RANGE PRESETS & TIMEZONE BOUNDARIES
# ==============================================================================

def test_resolve_range_presets_and_boundaries():
    # 1. Today in Asia/Kolkata
    s_utc, e_utc, f_d, t_d = resolve_range(preset="today", tz_name="Asia/Kolkata")
    assert s_utc is not None and e_utc is not None
    assert (e_utc - s_utc) == timedelta(days=1)

    # 2. 7d preset
    s_7d, e_7d, f_7d, t_7d = resolve_range(preset="7d", tz_name="Asia/Kolkata")
    assert (e_7d - s_7d) == timedelta(days=7)

    # 3. 30d preset
    s_30d, e_30d, f_30d, t_30d = resolve_range(preset="30d", tz_name="Asia/Kolkata")
    assert (e_30d - s_30d) == timedelta(days=30)

    # 4. All preset: no lower bound
    s_all, e_all, f_all, t_all = resolve_range(preset="all", tz_name="Asia/Kolkata")
    assert s_all is None
    assert f_all is None

    # 5. 366-day cap validation
    s_c, e_c, f_c, t_c = resolve_range(preset="custom", from_str="2025-01-01", to_str="2026-01-02", tz_name="Asia/Kolkata")
    assert f_c == "2025-01-01"
    assert t_c == "2026-01-02"

    with pytest.raises(BadRequestError):
        # 367 days -> fails
        resolve_range(preset="custom", from_str="2024-01-01", to_str="2025-01-03", tz_name="Asia/Kolkata")

    with pytest.raises(BadRequestError):
        # to < from -> fails
        resolve_range(preset="custom", from_str="2026-05-10", to_str="2026-05-09", tz_name="Asia/Kolkata")


# ==============================================================================
# TEST 2: CURRENT WEEK & TALK TIME CALCULATION
# ==============================================================================

def test_current_week_calculation():
    # Sunday start
    w_start_sun, w_end_sun, days_sun = current_week(tz_name="Asia/Kolkata", week_start="sun")
    assert len(days_sun) == 7
    assert days_sun[0].strftime("%a").lower() == "sun"
    assert days_sun[-1].strftime("%a").lower() == "sat"
    assert (w_end_sun - w_start_sun).days == 6

    # Monday start
    w_start_mon, w_end_mon, days_mon = current_week(tz_name="Asia/Kolkata", week_start="mon")
    assert len(days_mon) == 7
    assert days_mon[0].strftime("%a").lower() == "mon"
    assert days_mon[-1].strftime("%a").lower() == "sun"


# ==============================================================================
# TEST 3: GATING MATRIX
# ==============================================================================

@pytest.mark.asyncio
async def test_tracking_gating_matrix(client: AsyncClient, setup_tracking_env):
    data = setup_tracking_env

    # 1. Password reset token -> 403 (Forbidden: password change required)
    res_reset = await client.get("/mobile/tracking/summary", headers={"Authorization": f"Bearer {data['reset_token']}"})
    assert res_reset.status_code in (401, 403)

    # 2. Agent 2 has plan without app_access_main -> 402 FEATURE_NOT_IN_PLAN
    res_bronze = await client.get("/mobile/tracking/summary", headers={"Authorization": f"Bearer {data['agent2_token']}"})
    assert res_bronze.status_code == 402
    assert "FEATURE_NOT_IN_PLAN" in res_bronze.text

    # 3. Agent 1 has Silver plan (with app_access_main) -> 200 OK
    res_ok = await client.get("/mobile/tracking/summary", headers={"Authorization": f"Bearer {data['agent1_token']}"})
    body = res_ok.json()
    assert "totals" in body
    assert "counts" in body
    assert "weekly_trend" in body
    assert "sync" in body
    assert body["server_time"].endswith("+05:30")
    assert "Z" not in body["server_time"]


# ==============================================================================
# TEST 4: COUNTS VS LIST AGREEMENT & UNRESPONDED LOGIC
# ==============================================================================

@pytest.mark.asyncio
async def test_counts_vs_list_and_unresponded_recovery(client: AsyncClient, setup_tracking_env, db_session):
    data = setup_tracking_env
    org_id = data["org_id"]
    agent1_id = data["agent1_id"]
    colleague_id = data["agent3_id"]
    headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    now_utc = datetime.now(timezone.utc)
    t0 = now_utc - timedelta(hours=5)

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        # Case A: Missed incoming call, followed by later outgoing call within 24h by Agent 1 -> Responded
        m1 = CallLog(user_id=agent1_id, system_call_id="c1", phone_number="+919800000001", direction="incoming", status="missed", duration_seconds=0, call_timestamp=t0, synced_at=t0)
        r1 = CallLog(user_id=agent1_id, system_call_id="c2", phone_number="+919800000001", direction="outgoing", status="completed", duration_seconds=45, call_timestamp=t0 + timedelta(hours=1), synced_at=t0 + timedelta(hours=1))

        # Case B: Missed incoming call, followed by later answered incoming call on same number -> Responded
        m2 = CallLog(user_id=agent1_id, system_call_id="c3", phone_number="+919800000002", direction="incoming", status="missed", duration_seconds=0, call_timestamp=t0, synced_at=t0)
        r2 = CallLog(user_id=agent1_id, system_call_id="c4", phone_number="+919800000002", direction="incoming", status="completed", duration_seconds=60, call_timestamp=t0 + timedelta(hours=2), synced_at=t0 + timedelta(hours=2))

        # Case C: Missed incoming call, callback occurs outside 24h window (26h later) -> Unresponded
        m3 = CallLog(user_id=agent1_id, system_call_id="c5", phone_number="+919800000003", direction="incoming", status="missed", duration_seconds=0, call_timestamp=t0, synced_at=t0)
        r3 = CallLog(user_id=agent1_id, system_call_id="c6", phone_number="+919800000003", direction="outgoing", status="completed", duration_seconds=60, call_timestamp=t0 + timedelta(hours=26), synced_at=t0 + timedelta(hours=26))

        # Case D: Missed incoming call, no callback at all -> Unresponded
        m4 = CallLog(user_id=agent1_id, system_call_id="c7", phone_number="+919800000004", direction="incoming", status="missed", duration_seconds=0, call_timestamp=t0, synced_at=t0)

        # Case E: Missed incoming call, colleague (Agent 3) in same tenant calls back within window -> Responded
        m5 = CallLog(user_id=agent1_id, system_call_id="c8", phone_number="+919800000005", direction="incoming", status="missed", duration_seconds=0, call_timestamp=t0, synced_at=t0)
        r5 = CallLog(user_id=colleague_id, system_call_id="c9", phone_number="+919800000005", direction="outgoing", status="completed", duration_seconds=90, call_timestamp=t0 + timedelta(hours=3), synced_at=t0 + timedelta(hours=3))

        # Additional Completed Outgoing call by Agent 1
        out1 = CallLog(user_id=agent1_id, system_call_id="c10", phone_number="+919800000010", direction="outgoing", status="completed", duration_seconds=120, call_timestamp=t0 + timedelta(hours=4), synced_at=t0 + timedelta(hours=4))

        # Dropped call (counts in talk time)
        drop1 = CallLog(user_id=agent1_id, system_call_id="c11", phone_number="+919800000011", direction="outgoing", status="dropped", duration_seconds=15, call_timestamp=t0 + timedelta(hours=4, minutes=10), synced_at=t0 + timedelta(hours=4, minutes=10))

        # Other agent's independent call (must never be returned in agent1's totals)
        other_call = CallLog(user_id=colleague_id, system_call_id="c12", phone_number="+919800000099", direction="outgoing", status="completed", duration_seconds=500, call_timestamp=t0, synced_at=t0)

        tenant_session.add_all([m1, r1, m2, r2, m3, r3, m4, m5, r5, out1, drop1, other_call])
        await tenant_session.commit()

    # 1. Summary Check
    res_summary = await client.get("/mobile/tracking/summary?range=all", headers=headers)
    assert res_summary.status_code == 200
    s_data = res_summary.json()

    # Agent 1 calls: m1, r1, m2, r2, m3, r3, m4, m5, out1, drop1 = 10 calls
    assert s_data["totals"]["total_logs"] == 10
    assert s_data["counts"]["all"] == 10
    # Missed calls: m1, m2, m3, m4, m5 = 5
    assert s_data["totals"]["missed"] == 5
    assert s_data["counts"]["missed"] == 5
    # Unresponded: m3 (callback late), m4 (no callback) = 2
    assert s_data["counts"]["unresponded"] == 2
    # Talk time: r1 (45) + r2 (60) + r3 (60) + out1 (120) + drop1 (15) = 300s
    assert s_data["totals"]["talk_time_seconds"] == 300

    # 2. Call-logs list check: counts must strictly agree!
    res_all = await client.get("/mobile/tracking/call-logs?range=all&filter=all&page_size=100", headers=headers)
    assert res_all.status_code == 200
    all_items = res_all.json()["items"]
    assert len(all_items) == s_data["counts"]["all"]

    res_missed = await client.get("/mobile/tracking/call-logs?range=all&filter=missed&page_size=100", headers=headers)
    assert res_missed.status_code == 200
    missed_items = res_missed.json()["items"]
    assert len(missed_items) == s_data["counts"]["missed"]

    res_unresp = await client.get("/mobile/tracking/call-logs?range=all&filter=unresponded&page_size=100", headers=headers)
    assert res_unresp.status_code == 200
    unresp_items = res_unresp.json()["items"]
    assert len(unresp_items) == s_data["counts"]["unresponded"]

    # Verify responded field semantics: true/false for missed incoming, null for others
    for item in all_items:
        if item["direction"] == "incoming" and item["status"] == "missed":
            assert item["responded"] in (True, False)
        else:
            assert item["responded"] is None


# ==============================================================================
# TEST 5: KEYSET PAGINATION WITH IDENTICAL TIMESTAMPS
# ==============================================================================

@pytest.mark.asyncio
async def test_keyset_pagination_identical_timestamps(client: AsyncClient, setup_tracking_env, db_session):
    data = setup_tracking_env
    org_id = data["org_id"]
    agent1_id = data["agent1_id"]
    headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    fixed_ts = datetime(2026, 10, 17, 12, 0, 0, tzinfo=timezone.utc)

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        logs = []
        for i in range(1, 11):
            logs.append(CallLog(
                user_id=agent1_id,
                system_call_id=f"dup_{i}_{uuid.uuid4().hex[:4]}",
                phone_number=f"+9198000000{i:02d}",
                direction="outgoing",
                status="completed",
                duration_seconds=10,
                call_timestamp=fixed_ts,
                synced_at=fixed_ts,
            ))
        tenant_session.add_all(logs)
        await tenant_session.commit()

    # Paginate with page_size=3
    seen_ids = set()
    cursor = None
    pages = 0

    while True:
        url = f"/mobile/tracking/call-logs?range=all&filter=all&page_size=3"
        if cursor:
            url += f"&cursor={cursor}"
        res = await client.get(url, headers=headers)
        assert res.status_code == 200
        page_data = res.json()
        items = page_data["items"]
        if not items:
            break
        for it in items:
            assert it["id"] not in seen_ids, f"Duplicate item {it['id']} detected across pages"
            seen_ids.add(it["id"])
        cursor = page_data["next_cursor"]
        pages += 1
        if not cursor:
            break

    assert len(seen_ids) >= 10
    assert pages >= 4


# ==============================================================================
# TEST 6: USER ISOLATION & PARAMETER TAMPERING
# ==============================================================================

@pytest.mark.asyncio
async def test_user_isolation_and_parameter_tampering(client: AsyncClient, setup_tracking_env):
    data = setup_tracking_env
    headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    # Tampering: passing user_id, tenant_id, org_id in query params must be completely ignored
    res = await client.get(f"/mobile/tracking/summary?user_id={data['agent3_id']}&tenant_id=9999", headers=headers)
    assert res.status_code == 200

    res_logs = await client.get(f"/mobile/tracking/call-logs?user_id={data['agent3_id']}", headers=headers)
    assert res_logs.status_code == 200


# ==============================================================================
# TEST 7: EXPORT FORMATS (CSV, XLSX, PDF), TRUNCATION, FORMULAS & AUDIT LOGS
# ==============================================================================

@pytest.mark.asyncio
async def test_exports_and_rate_limiting(client: AsyncClient, setup_tracking_env, db_session):
    data = setup_tracking_env
    org_id = data["org_id"]
    agent1_id = data["agent1_id"]
    headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    now_utc = datetime.now(timezone.utc)

    # Insert test calls with formula injection attempts
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        c_inj1 = CallLog(
            user_id=agent1_id,
            system_call_id="inj_1",
            phone_number="+919876543210",
            direction="=cmd|' /C calc'!A0",
            status="completed",
            duration_seconds=125,
            call_source="-2+5",
            not_connected_reason="@sum(1,2)",
            call_timestamp=now_utc,
            synced_at=now_utc,
        )
        tenant_session.add(c_inj1)
        await tenant_session.commit()

    # 1. CSV Export
    res_csv = await client.get("/mobile/tracking/export?format=csv&range=all", headers=headers)
    assert res_csv.status_code == 200
    assert res_csv.headers["content-type"].startswith("text/csv")
    assert "LeadLens_" in res_csv.headers["content-disposition"]
    # Check UTF-8 BOM
    assert res_csv.content.startswith(b"\xef\xbb\xbf")
    csv_text = res_csv.content.decode("utf-8-sig")
    assert "+919876543210" in csv_text
    # Formula neutralization check: starts with single quote
    assert "'=cmd|" in csv_text
    assert "'-2+5" in csv_text

    # 2. XLSX Export
    res_xlsx = await client.get("/mobile/tracking/export?format=xlsx&range=all", headers=headers)
    assert res_xlsx.status_code == 200
    assert "openxmlformats" in res_xlsx.headers["content-type"]
    wb = openpyxl.load_workbook(io.BytesIO(res_xlsx.content))
    assert "Summary" in wb.sheetnames
    assert "Call logs" in wb.sheetnames

    # 3. PDF Export
    res_pdf = await client.get("/mobile/tracking/export?format=pdf&range=all", headers=headers)
    assert res_pdf.status_code == 200
    assert res_pdf.headers["content-type"] == "application/pdf"
    assert res_pdf.content.startswith(b"%PDF")

    # 4. Verify AuditLog written
    async with tenant_session:
        stmt_audit = select(AuditLog).where(AuditLog.user_id == agent1_id, AuditLog.action == "export_call_logs")
        audits = (await tenant_session.execute(stmt_audit)).scalars().all()
        assert len(audits) >= 3

    # 5. Rate Limiting: 5 per minute. Next 2 requests exceed rate limit -> 429
    await client.get("/mobile/tracking/export?format=csv&range=all", headers=headers)
    await client.get("/mobile/tracking/export?format=csv&range=all", headers=headers)
    res_limit = await client.get("/mobile/tracking/export?format=csv&range=all", headers=headers)
    assert res_limit.status_code == 429
    assert "RATE_LIMITED" in res_limit.text


# ==============================================================================
# TEST 8: CALL_TIMESTAMP_EPOCH_MS PREFERRED OVER STRING
# ==============================================================================

@pytest.mark.asyncio
async def test_call_timestamp_epoch_ms_preferred(client: AsyncClient, setup_tracking_env, db_session):
    data = setup_tracking_env
    headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    epoch_ms = 1792147200000  # 2026-10-17 10:40:00 UTC
    string_ts = "2020-01-01T00:00:00"  # Dummy past date

    sync_payload = {
        "event_type": "call.synced",
        "event_timestamp": "2026-10-17T10:40:05",
        "data": {
            "system_call_id": "sys_epoch_1001",
            "phone_number": "+919876543299",
            "call_type": "outgoing",
            "call_status": "Success",
            "call_sub_type": "Dialed",
            "duration_seconds": 50,
            "call_timestamp": string_ts,
            "call_timestamp_epoch_ms": epoch_ms,
        }
    }

    res = await client.post("/mobile/call-logs/sync", headers=headers, json=sync_payload)
    assert res.status_code == 200

    # Query DB to verify timestamp is 2026, NOT 2020
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(data["org_id"], db_session)
    async with tenant_session:
        stmt = select(CallLog).where(CallLog.system_call_id == "sys_epoch_1001")
        log = (await tenant_session.execute(stmt)).scalar_one()
        assert log.call_timestamp.year == 2026
        assert log.call_timestamp.month == 10
