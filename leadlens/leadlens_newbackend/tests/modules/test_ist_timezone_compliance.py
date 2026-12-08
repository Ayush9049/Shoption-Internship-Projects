import io
import openpyxl
from datetime import datetime, timezone, timedelta
import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.core.datetime_utils import APP_TZ, to_ist, now_ist, make_ist_aware, make_org_aware
from app.core.database import tenant_db_manager
from app.modules.call_sync.models import CallLog
from app.modules.call_sync.tracking_service import resolve_range
from tests.modules.test_call_tracking_mobile import setup_tracking_env


# ==============================================================================
# 1. TEST TIMEZONE CONVERSION & INSTANT PRESERVATION
# ==============================================================================

def test_to_ist_instant_preservation():
    # Naive timestamp is assumed IST
    dt_naive = datetime(2026, 10, 17, 10, 30, 0)
    ist_from_naive = to_ist(dt_naive)
    assert ist_from_naive.tzinfo == APP_TZ
    assert ist_from_naive.hour == 10
    assert ist_from_naive.minute == 30
    assert ist_from_naive.isoformat().endswith("+05:30")

    # Aware UTC timestamp converts to IST without altering the instant
    dt_utc = datetime(2026, 10, 17, 10, 30, 0, tzinfo=timezone.utc)
    ist_from_utc = to_ist(dt_utc)
    assert ist_from_utc.tzinfo == APP_TZ
    assert ist_from_utc.timestamp() == dt_utc.timestamp()
    assert ist_from_utc.hour == 16  # 10:30 UTC + 5:30 = 16:00 IST
    assert ist_from_utc.minute == 0
    assert ist_from_utc.isoformat().endswith("+05:30")

    # Round-trip back to UTC preserves instant
    dt_back_to_utc = ist_from_utc.astimezone(timezone.utc)
    assert dt_back_to_utc.timestamp() == dt_utc.timestamp()

    # Check make_ist_aware and make_org_aware do not have replacement bugs
    aware_res = make_ist_aware(dt_utc)
    assert aware_res.timestamp() == dt_utc.timestamp()
    org_res = make_org_aware(dt_utc)
    assert org_res.timestamp() == dt_utc.timestamp()


def test_23_30_ist_lands_on_correct_local_day():
    # A call at 2026-10-17 23:30:00 IST (18:00:00 UTC on 2026-10-17)
    call_dt_ist = datetime(2026, 10, 17, 23, 30, 0, tzinfo=APP_TZ)
    call_utc = call_dt_ist.astimezone(timezone.utc)

    # In local days, resolve_range for 2026-10-17 custom range
    s_utc, e_utc, f_d, t_d = resolve_range(preset="custom", from_str="2026-10-17", to_str="2026-10-17")
    
    assert f_d == "2026-10-17"
    assert t_d == "2026-10-17"
    # Call must be inside the window
    assert s_utc <= call_utc < e_utc
    assert to_ist(call_utc).hour == 23
    assert to_ist(call_utc).minute == 30


# ==============================================================================
# 2. TEST EPOCH VS STRING & NAIVE TIMEZONE RESOLUTION
# ==============================================================================

@pytest.mark.asyncio
async def test_call_sync_timestamp_resolution_and_sources(client: AsyncClient, setup_tracking_env, db_session):
    data = setup_tracking_env
    headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    now = now_ist()
    # 1. Epoch preferred over string
    epoch_ms = int((now - timedelta(hours=1)).timestamp() * 1000)
    res_epoch = await client.post(
        "/mobile/call-logs/sync",
        headers=headers,
        json={
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_pref_epoch_01",
                "phone_number": "+919876543101",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 60,
                "call_timestamp": (now - timedelta(days=5)).isoformat(),  # Ignored string
                "call_timestamp_epoch_ms": epoch_ms,
            },
        },
    )
    assert res_epoch.status_code == 200
    assert res_epoch.json()["synced"] is True

    # 2. Naive string read as IST
    naive_str = (now - timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M:%S")
    res_naive = await client.post(
        "/mobile/call-logs/sync",
        headers=headers,
        json={
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_naive_ts_01",
                "phone_number": "+919876543102",
                "call_type": "incoming",
                "call_status": "Success",
                "call_sub_type": "Received",
                "duration_seconds": 45,
                "call_timestamp": naive_str,
            },
        },
    )
    assert res_naive.status_code == 200

    # 3. ISO string with offset
    iso_str = (now - timedelta(hours=3)).isoformat()
    res_iso = await client.post(
        "/mobile/call-logs/sync",
        headers=headers,
        json={
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_iso_ts_01",
                "phone_number": "+919876543103",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 30,
                "call_timestamp": iso_str,
            },
        },
    )
    assert res_iso.status_code == 200

    # Verify call_time_source values in DB
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(data["org_id"], db_session)
    async with tenant_session:
        log_epoch = (await tenant_session.execute(select(CallLog).where(CallLog.system_call_id == "test_pref_epoch_01"))).scalar_one()
        assert log_epoch.call_time_source == "call_log"

        log_naive = (await tenant_session.execute(select(CallLog).where(CallLog.system_call_id == "test_naive_ts_01"))).scalar_one()
        assert log_naive.call_time_source == "client_naive"

        log_iso = (await tenant_session.execute(select(CallLog).where(CallLog.system_call_id == "test_iso_ts_01"))).scalar_one()
        assert log_iso.call_time_source == "client_iso"


# ==============================================================================
# 3. TEST FUTURE & FAR-PAST GUARDS
# ==============================================================================

@pytest.mark.asyncio
async def test_future_and_far_past_guards(client: AsyncClient, setup_tracking_env):
    data = setup_tracking_env
    headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    now = now_ist()
    # 1. Single sync > 5 minutes in future -> 400
    future_ts = (now + timedelta(minutes=10)).isoformat()
    res_future = await client.post(
        "/mobile/call-logs/sync",
        headers=headers,
        json={
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_future_single",
                "phone_number": "+919876543201",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 10,
                "call_timestamp": future_ts,
            },
        },
    )
    assert res_future.status_code == 400

    # 2. Single sync > 2 years in past -> 400
    past_ts = (now - timedelta(days=800)).isoformat()
    res_past = await client.post(
        "/mobile/call-logs/sync",
        headers=headers,
        json={
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_past_single",
                "phone_number": "+919876543202",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 10,
                "call_timestamp": past_ts,
            },
        },
    )
    assert res_past.status_code == 400

    # 3. Batch sync with future, far-past, and valid event: doesn't fail whole batch
    valid_ts = (now - timedelta(minutes=10)).isoformat()
    batch_list = [
        {
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_batch_future",
                "phone_number": "+919876543203",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 10,
                "call_timestamp": future_ts,
            },
        },
        {
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_batch_valid",
                "phone_number": "+919876543204",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 10,
                "call_timestamp": valid_ts,
            },
        },
        {
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_batch_past",
                "phone_number": "+919876543205",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 10,
                "call_timestamp": past_ts,
            },
        },
    ]

    res_batch = await client.post("/mobile/call-logs/sync", headers=headers, json=batch_list)
    assert res_batch.status_code == 200
    batch_data = res_batch.json()
    assert batch_data["synced_count"] == 1
    assert batch_data["failed_count"] == 2
    assert len(batch_data["results"]) == 3


# ==============================================================================
# 4. TEST CORRECTION RULE
# ==============================================================================

@pytest.mark.asyncio
async def test_correction_rule(client: AsyncClient, setup_tracking_env, db_session):
    data = setup_tracking_env
    agent1_headers = {"Authorization": f"Bearer {data['agent1_token']}"}
    agent3_headers = {"Authorization": f"Bearer {data['agent3_token']}"}

    now = now_ist()
    initial_ts = now - timedelta(hours=3)
    # 1. Initial insert with client_naive source
    res1 = await client.post(
        "/mobile/call-logs/sync",
        headers=agent1_headers,
        json={
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_correct_sys_01",
                "phone_number": "+919876543301",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 40,
                "call_timestamp": initial_ts.strftime("%Y-%m-%dT%H:%M:%S"),
            },
        },
    )
    assert res1.status_code == 200
    assert res1.json()["synced"] is True
    assert res1.json()["corrected"] is False

    # 2. Correction by SAME user with call_timestamp_epoch_ms
    corrected_instant = now - timedelta(hours=2)
    epoch_ms = int(corrected_instant.timestamp() * 1000)

    res2 = await client.post(
        "/mobile/call-logs/sync",
        headers=agent1_headers,
        json={
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_correct_sys_01",
                "phone_number": "+919876543301",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 40,
                "call_timestamp": initial_ts.isoformat(),
                "call_timestamp_epoch_ms": epoch_ms,
            },
        },
    )
    assert res2.status_code == 200
    res2_body = res2.json()
    assert res2_body["already_existed"] is True
    assert res2_body["corrected"] is True

    # Check DB: call_time_source updated to call_log, timestamp updated to epoch_ms
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(data["org_id"], db_session)
    async with tenant_session:
        log_row = (await tenant_session.execute(select(CallLog).where(CallLog.system_call_id == "test_correct_sys_01"))).scalar_one()
        assert log_row.call_time_source == "call_log"
        assert abs((to_ist(log_row.call_timestamp) - corrected_instant).total_seconds()) < 2

    # 3. Second attempt with call_timestamp_epoch_ms (already marked call_log) -> corrected is False
    res3 = await client.post(
        "/mobile/call-logs/sync",
        headers=agent1_headers,
        json={
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_correct_sys_01",
                "phone_number": "+919876543301",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 40,
                "call_timestamp": initial_ts.isoformat(),
                "call_timestamp_epoch_ms": epoch_ms,
            },
        },
    )
    assert res3.status_code == 200
    assert res3.json()["already_existed"] is True
    assert res3.json()["corrected"] is False

    # 4. Attempt by DIFFERENT user to correct -> ignored / corrected is False
    res4 = await client.post(
        "/mobile/call-logs/sync",
        headers=agent3_headers,
        json={
            "event_type": "call.synced",
            "event_timestamp": now.isoformat(),
            "data": {
                "system_call_id": "test_correct_sys_01",
                "phone_number": "+919876543301",
                "call_type": "outgoing",
                "call_status": "Success",
                "call_sub_type": "Dialed",
                "duration_seconds": 40,
                "call_timestamp": initial_ts.isoformat(),
                "call_timestamp_epoch_ms": epoch_ms,
            },
        },
    )
    assert res4.status_code == 200
    assert res4.json()["already_existed"] is True
    assert res4.json()["corrected"] is False


# ==============================================================================
# 5. TEST RESPONSE FORMATTING AND EXPORTS (NO 'Z' OR '+00:00')
# ==============================================================================

@pytest.mark.asyncio
async def test_response_ist_formatting_and_exports(client: AsyncClient, setup_tracking_env):
    data = setup_tracking_env
    headers = {"Authorization": f"Bearer {data['agent1_token']}"}

    # 1. Tracking Summary
    res_sum = await client.get("/mobile/tracking/summary", headers=headers)
    assert res_sum.status_code == 200
    sum_body = res_sum.json()
    assert sum_body["range"]["timezone"] == "Asia/Kolkata"
    assert sum_body["server_time"].endswith("+05:30")
    assert "Z" not in sum_body["server_time"]
    assert "+00:00" not in sum_body["server_time"]

    # 2. Tracking Call Logs
    res_logs = await client.get("/mobile/tracking/call-logs", headers=headers)
    assert res_logs.status_code == 200
    logs_body = res_logs.json()
    for item in logs_body["items"]:
        assert item["call_timestamp"].endswith("+05:30")
        assert "+00:00" not in item["call_timestamp"]
        assert "call_time_source" in item
        assert "recording_url" in item

    # 3. CSV Export
    res_csv = await client.get("/mobile/tracking/export?format=csv", headers=headers)
    assert res_csv.status_code == 200
    csv_text = res_csv.text
    assert "Date (Times in IST)" in csv_text
    assert "Time (Times in IST)" in csv_text

    # 4. XLSX Export
    res_xlsx = await client.get("/mobile/tracking/export?format=xlsx", headers=headers)
    assert res_xlsx.status_code == 200
    wb = openpyxl.load_workbook(io.BytesIO(res_xlsx.content))
    assert "Summary" in wb.sheetnames
    assert "Call logs" in wb.sheetnames
    ws_sum = wb["Summary"]
    assert "Times in IST" in ws_sum.cell(row=1, column=1).value
    ws_logs = wb["Call logs"]
    assert "Date (Times in IST)" in ws_logs.cell(row=1, column=1).value
    assert "Time (Times in IST)" in ws_logs.cell(row=1, column=2).value

    # 5. PDF Export
    res_pdf = await client.get("/mobile/tracking/export?format=pdf", headers=headers)
    assert res_pdf.status_code == 200
    assert res_pdf.headers["content-type"] == "application/pdf"
    import re, zlib, base64
    streams = re.findall(rb'stream[\r\n]*(.*?)[\r\n]*endstream', res_pdf.content, re.DOTALL)
    decompressed_text = ""
    for s in streams:
        try:
            raw = s.strip()
            if b"~>" in raw:
                decompressed_text += zlib.decompress(base64.a85decode(raw, adobe=True)).decode("latin1", errors="ignore")
            else:
                decompressed_text += zlib.decompress(raw).decode("latin1", errors="ignore")
        except Exception:
            pass
    assert "Times in IST" in decompressed_text


def test_openapi_and_models_no_utc():
    """Verifies that no OpenAPI schemas or example responses contain 'Z' or '+00:00'."""
    from app.main import app
    import json, re

    schema = app.openapi()
    text = json.dumps(schema)
    utc_matches = re.findall(r'(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|\+00:00))', text)
    assert len(utc_matches) == 0, f"Found UTC formatted datetime examples in OpenAPI schema: {set(utc_matches)}"
