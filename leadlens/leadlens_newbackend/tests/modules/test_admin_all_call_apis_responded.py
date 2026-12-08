import io
import csv
import uuid
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.core.datetime_utils import now_ist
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
from app.modules.call_sync.models import CallLog


@pytest.mark.asyncio
async def test_admin_all_call_apis_responded_and_unresponded(client: AsyncClient, db_session):
    await seed_plans_and_pricing(db_session)
    gold_stmt = select(Plan.id).where(Plan.name == "Gold")
    gold_plan_id = (await db_session.execute(gold_stmt)).scalars().first()

    uid = uuid.uuid4().hex[:6]

    # Register & approve Org
    reg_res = await client.post("/register", json={
        "org_name": f"Org All Call {uid}",
        "gst_number": f"27AAAAA{hash(uid) % 9000 + 1000}A1Z1",
        "contact_name": "Admin User",
        "email": f"all_call_admin_{uid}@test.com",
        "phone": "+919876543210",
    })
    assert reg_res.status_code == 201
    req_id = reg_res.json()["id"]

    admin_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_token = admin_login.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    approve_res = await client.post(f"/owner/registrations/{req_id}/approve", headers=owner_headers)
    assert approve_res.status_code == 200
    org_id = approve_res.json()["organization_id"]

    await activate_subscription(db_session, org_id, amount=1499.00, gateway="mock")
    clear_org_features_cache(org_id)

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        # System Admin Designation
        admin_desig = Designation(title=f"Admin_{uid}", level=1, is_system=True)
        tenant_session.add(admin_desig)
        await tenant_session.flush()

        admin_user = User(
            email=f"admin_{uid}@test.com",
            full_name="Alice Admin",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            designation_id=admin_desig.id,
            plan_id=gold_plan_id,
        )
        tenant_session.add(admin_user)
        await tenant_session.flush()
        admin_id = admin_user.id

        # Calls setup
        tz_ist = ZoneInfo("Asia/Kolkata")
        now_dt = datetime.now(tz_ist)
        # 5 days ago base time
        t0 = (now_dt - timedelta(days=5)).astimezone(timezone.utc)

        # Call 1: Missed incoming from Customer A (+919876543210) at t0
        c1 = CallLog(
            user_id=admin_id,
            system_call_id=f"c1_{uid}",
            phone_number="+919876543210",
            direction="incoming",
            status="missed",
            duration_seconds=0,
            call_source="manual",
            call_timestamp=t0,
            synced_at=t0,
        )
        # Call 2: Outgoing completed to Customer A at t0 + 72 hours (3 days later > 24h) -> makes Call 1 responded!
        c2 = CallLog(
            user_id=admin_id,
            system_call_id=f"c2_{uid}",
            phone_number="+919876543210",
            direction="outgoing",
            status="completed",
            duration_seconds=120,
            call_source="manual",
            call_timestamp=t0 + timedelta(hours=72),
            synced_at=t0 + timedelta(hours=72),
        )
        # Call 3: Another missed incoming from Customer A at t0 + 96 hours (4 days later) -> currently unresponded!
        c3 = CallLog(
            user_id=admin_id,
            system_call_id=f"c3_{uid}",
            phone_number="+919876543210",
            direction="incoming",
            status="missed",
            duration_seconds=0,
            call_source="manual",
            call_timestamp=t0 + timedelta(hours=96),
            synced_at=t0 + timedelta(hours=96),
        )
        # Call 4: Missed incoming from Customer B (+919111111111) at t0 + 10 hours, no callback -> unresponded!
        c4 = CallLog(
            user_id=admin_id,
            system_call_id=f"c4_{uid}",
            phone_number="+919111111111",
            direction="incoming",
            status="missed",
            duration_seconds=0,
            call_source="manual",
            call_timestamp=t0 + timedelta(hours=10),
            synced_at=t0 + timedelta(hours=10),
        )
        # Call 5: Outgoing completed to Customer C (+919222222222) at t0 + 15 hours
        c5 = CallLog(
            user_id=admin_id,
            system_call_id=f"c5_{uid}",
            phone_number="+919222222222",
            direction="outgoing",
            status="completed",
            duration_seconds=45,
            call_source="manual",
            call_timestamp=t0 + timedelta(hours=15),
            synced_at=t0 + timedelta(hours=15),
        )
        # Call 6: Incoming completed from Customer D (+919333333333) at t0 + 20 hours
        c6 = CallLog(
            user_id=admin_id,
            system_call_id=f"c6_{uid}",
            phone_number="+919333333333",
            direction="incoming",
            status="completed",
            duration_seconds=60,
            call_source="manual",
            call_timestamp=t0 + timedelta(hours=20),
            synced_at=t0 + timedelta(hours=20),
        )
        tenant_session.add_all([c1, c2, c3, c4, c5, c6])
        await tenant_session.commit()

    admin_token = create_access_token({"sub": str(admin_id), "tenant_id": org_id, "scope": "full_access", "role": "admin"})
    headers = {"Authorization": f"Bearer {admin_token}"}

    date_from = (t0 - timedelta(days=1)).strftime("%Y-%m-%d")
    date_to = (now_dt + timedelta(days=1)).strftime("%Y-%m-%d")

    # --------------------------------------------------------------------------
    # 1. Dashboard Summary: GET /admin/dashboard/summary
    # --------------------------------------------------------------------------
    r_dash = await client.get(
        f"/admin/dashboard/summary?from={date_from}&to={date_to}",
        headers=headers,
    )
    assert r_dash.status_code == 200
    d_totals = r_dash.json()["totals"]
    assert d_totals["total_calls"] == 6
    assert d_totals["missed_calls"] == 3
    assert d_totals["responded_calls"] == 1
    assert d_totals["unresponded_calls"] == 2
    assert r_dash.json()["rates"]["response_rate_pct"] == round((1 / 3) * 100, 2)

    # --------------------------------------------------------------------------
    # 2. Dashboard Ratio Recovery: GET /admin/dashboard/ratio-recovery
    # --------------------------------------------------------------------------
    r_ratio = await client.get(
        f"/admin/dashboard/ratio-recovery?from={date_from}&to={date_to}",
        headers=headers,
    )
    assert r_ratio.status_code == 200
    rec = r_ratio.json()["recovery"]
    assert rec["missed_total"] == 3
    assert rec["recovered"] == 1  # Call 1 recovered > 24h later!
    assert rec["unrecovered"] == 2

    # --------------------------------------------------------------------------
    # 3. Dashboard Employee Registry: GET /admin/dashboard/employee-registry
    # --------------------------------------------------------------------------
    r_reg_dash = await client.get(
        f"/admin/dashboard/employee-registry?from={date_from}&to={date_to}",
        headers=headers,
    )
    assert r_reg_dash.status_code == 200
    reg_data = r_reg_dash.json()
    assert reg_data["summary"]["missed_calls"] == 3
    assert reg_data["summary"]["responded_calls"] == 1
    assert reg_data["summary"]["unresponded_calls"] == 2
    admin_reg = next(item for item in reg_data["items"] if item["id"] == admin_id)
    assert admin_reg["missed_calls"] == 3
    assert admin_reg["responded_calls"] == 1
    assert admin_reg["unresponded_calls"] == 2

    # --------------------------------------------------------------------------
    # 4. Calling Analytics: GET /admin/call-logs
    # --------------------------------------------------------------------------
    r_cal = await client.get(
        f"/admin/call-logs?range=custom&from={date_from}&to={date_to}",
        headers=headers,
    )
    assert r_cal.status_code == 200
    cal_data = r_cal.json()
    assert cal_data["summary"]["totals"]["missed_calls"] == 3
    assert cal_data["summary"]["totals"]["responded_calls"] == 1
    assert cal_data["summary"]["totals"]["unresponded_calls"] == 2

    # Verify responded boolean on items
    c1_item = next(it for it in cal_data["items"] if it["system_call_id"] == f"c1_{uid}")
    assert c1_item["responded"] is True

    c3_item = next(it for it in cal_data["items"] if it["system_call_id"] == f"c3_{uid}")
    assert c3_item["responded"] is False

    c4_item = next(it for it in cal_data["items"] if it["system_call_id"] == f"c4_{uid}")
    assert c4_item["responded"] is False

    c2_item = next(it for it in cal_data["items"] if it["system_call_id"] == f"c2_{uid}")
    assert c2_item["responded"] is None

    # 4b. Filter response_status=responded
    r_cal_resp = await client.get(
        f"/admin/call-logs?range=custom&from={date_from}&to={date_to}&response_status=responded",
        headers=headers,
    )
    assert r_cal_resp.status_code == 200
    assert len(r_cal_resp.json()["items"]) == 1
    assert r_cal_resp.json()["items"][0]["system_call_id"] == f"c1_{uid}"
    assert r_cal_resp.json()["items"][0]["responded"] is True

    # 4c. Filter response_status=unresponded
    r_cal_unresp = await client.get(
        f"/admin/call-logs?range=custom&from={date_from}&to={date_to}&response_status=unresponded",
        headers=headers,
    )
    assert r_cal_unresp.status_code == 200
    assert len(r_cal_unresp.json()["items"]) == 2
    for it in r_cal_unresp.json()["items"]:
        assert it["responded"] is False

    # --------------------------------------------------------------------------
    # 5. Calling Analytics Export: GET /admin/call-logs/export
    # --------------------------------------------------------------------------
    r_cal_exp = await client.get(
        f"/admin/call-logs/export?format=csv&range=custom&from={date_from}&to={date_to}",
        headers=headers,
    )
    assert r_cal_exp.status_code == 200
    assert "Responded" in r_cal_exp.text
    reader = csv.reader(io.StringIO(r_cal_exp.text))
    rows = list(reader)
    resp_idx = rows[0].index("Responded")
    resp_values = [row[resp_idx] for row in rows[1:]]
    assert "Yes" in resp_values
    assert "No" in resp_values
    assert "-" in resp_values

    # --------------------------------------------------------------------------
    # 6. Employee Insights Call Logs: GET /admin/employees/{id}/call-logs
    # --------------------------------------------------------------------------
    r_ei_logs = await client.get(
        f"/admin/employees/{admin_id}/call-logs?range=custom&from={date_from}&to={date_to}",
        headers=headers,
    )
    assert r_ei_logs.status_code == 200
    ei_summary = r_ei_logs.json()["summary"]
    assert ei_summary["missed"] == 3
    assert ei_summary["responded_calls"] == 1
    assert ei_summary["unresponded_calls"] == 2

    # Filter response_status=responded
    r_ei_resp = await client.get(
        f"/admin/employees/{admin_id}/call-logs?range=custom&from={date_from}&to={date_to}&response_status=responded",
        headers=headers,
    )
    assert r_ei_resp.status_code == 200
    assert len(r_ei_resp.json()["items"]) == 1
    assert r_ei_resp.json()["items"][0]["responded"] is True

    # Filter response_status=unresponded
    r_ei_unresp = await client.get(
        f"/admin/employees/{admin_id}/call-logs?range=custom&from={date_from}&to={date_to}&response_status=unresponded",
        headers=headers,
    )
    assert r_ei_unresp.status_code == 200
    assert len(r_ei_unresp.json()["items"]) == 2
    for it in r_ei_unresp.json()["items"]:
        assert it["responded"] is False

    # --------------------------------------------------------------------------
    # 7. Employee Insights Overview: GET /admin/employees/{id}/overview
    # --------------------------------------------------------------------------
    r_ei_ov = await client.get(
        f"/admin/employees/{admin_id}/overview?range=custom&from={date_from}&to={date_to}",
        headers=headers,
    )
    assert r_ei_ov.status_code == 200
    rec_missed = r_ei_ov.json()["recent_missed"]
    assert rec_missed["total_missed"] == 3
    assert rec_missed["unresponded"] == 2
    assert any(it["responded"] is True for it in rec_missed["items"])
    assert any(it["responded"] is False for it in rec_missed["items"])

    # --------------------------------------------------------------------------
    # 8. Employee Insights Export: GET /admin/employees/{id}/call-logs/export
    # --------------------------------------------------------------------------
    r_ei_exp = await client.get(
        f"/admin/employees/{admin_id}/call-logs/export?format=csv&range=custom&from={date_from}&to={date_to}",
        headers=headers,
    )
    assert r_ei_exp.status_code == 200
    assert "Responded" in r_ei_exp.text

    # --------------------------------------------------------------------------
    # 9. Mobile Call Sync: GET /mobile/call-logs
    # --------------------------------------------------------------------------
    r_mob = await client.get("/mobile/call-logs", headers=headers)
    assert r_mob.status_code == 200
    mob_items = r_mob.json()
    assert any(it["responded"] is True for it in mob_items)
    assert any(it["responded"] is False for it in mob_items)
    assert any(it["responded"] is None for it in mob_items)

    # Filter response_status
    r_mob_resp = await client.get("/mobile/call-logs?response_status=responded", headers=headers)
    assert r_mob_resp.status_code == 200
    assert len(r_mob_resp.json()) == 1
    assert r_mob_resp.json()[0]["responded"] is True

    # --------------------------------------------------------------------------
    # 10. Mobile Stats Me: GET /mobile/stats/me
    # --------------------------------------------------------------------------
    r_me_stats = await client.get(
        f"/mobile/stats/me?from={date_from}&to={date_to}",
        headers=headers,
    )
    assert r_me_stats.status_code == 200
    me_totals = r_me_stats.json()["totals"]
    assert me_totals["missed"] == 3
    assert me_totals["responded_calls"] == 1
    assert me_totals["unresponded_calls"] == 2

    # --------------------------------------------------------------------------
    # 11. Mobile Tracking Summary: GET /mobile/tracking/summary
    # --------------------------------------------------------------------------
    r_tr_sum = await client.get("/mobile/tracking/summary?range=all", headers=headers)
    assert r_tr_sum.status_code == 200
    tr_counts = r_tr_sum.json()["counts"]
    assert tr_counts["all"] == 6
    assert tr_counts["missed"] == 3
    assert "responded" in tr_counts
    assert "unresponded" in tr_counts

    # --------------------------------------------------------------------------
    # 12. Mobile Tracking Call Logs Filter Responded: GET /mobile/tracking/call-logs
    # --------------------------------------------------------------------------
    r_tr_logs = await client.get("/mobile/tracking/call-logs?range=all&filter=responded", headers=headers)
    assert r_tr_logs.status_code == 200
    for it in r_tr_logs.json()["items"]:
        assert it["status"] == "missed"
        assert it["responded"] is True
