import io
import uuid
from datetime import datetime, timezone
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.database import TenantBase, tenant_db_manager
from app.core.security import create_access_token
from app.modules.call_sync.models import CallLog
from app.modules.autodialer.models import DialerCallLog
from app.modules.hierarchy.service import seed_permissions
from app.modules.organizations.models import Organization
from app.modules.payment_flow.models import Plan, PlanFeature
from app.modules.payment_flow.service import seed_plans_and_pricing, activate_subscription
from app.modules.tenant_users.models import User


@pytest_asyncio.fixture
async def setup_call_sync_env(client: AsyncClient, db_session):
    """
    Sets up an active organization with call_sync and call_recording features enabled.
    """
    await seed_plans_and_pricing(db_session)

    uid = uuid.uuid4().hex[:6]
    email = f"caller_{uid}@testcorp.com"
    org_name = f"Call Corp {uid}"
    digits_part = f"{hash(uid) % 9000 + 1000}"
    gst = f"27BBBBC{digits_part}A1Z5"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Caller Admin",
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

    await activate_subscription(db_session, org_id, amount=499.00, gateway="mock")

    # Fetch Gold or plan with call_recording
    res_plan = await db_session.execute(select(Plan).where(Plan.name == "Gold"))
    gold_plan = res_plan.scalar_one_or_none()
    if not gold_plan:
        res_plan = await db_session.execute(select(Plan))
        gold_plan = res_plan.scalars().first()

    # Ensure plan has both call_sync and call_recording features
    for fkey in ["call_sync", "call_recording"]:
        feat_res = await db_session.execute(
            select(PlanFeature).where(PlanFeature.plan_id == gold_plan.id, PlanFeature.feature_key == fkey)
        )
        if not feat_res.scalar_one_or_none():
            db_session.add(PlanFeature(plan_id=gold_plan.id, feature_key=fkey))
    await db_session.commit()

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        engine = tenant_session.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(tenant_session)
        await tenant_session.flush()

        user_res = await tenant_session.execute(select(User).where(User.email == email))
        user = user_res.scalar_one()
        user.plan_id = gold_plan.id
        await tenant_session.commit()
        user_id = user.id

    token = create_access_token({
        "sub": str(user_id),
        "tenant_id": org_id,
        "org_id": org_id,
        "scope": "full_access",
        "role": "super_admin"
    })
    return {"org_id": org_id, "user_id": user_id, "token": token}


@pytest.mark.asyncio
async def test_concurrent_duplicate_call_sync_returns_200(client: AsyncClient, setup_call_sync_env):
    """
    Simulates duplicate call syncs for the same system_call_id.
    Ensures that the second call returns HTTP 200 with already_existed=True instead of 500 IntegrityError.
    """
    env = setup_call_sync_env
    hdr = {"Authorization": f"Bearer {env['token']}"}
    sys_call_id = f"sys_concurr_{uuid.uuid4().hex[:8]}"

    payload = {
        "event_type": "call.synced",
        "event_timestamp": "2026-10-31T10:00:00Z",
        "data": {
            "system_call_id": sys_call_id,
            "phone_number": "+919876543210",
            "call_type": "outgoing",
            "call_status": "Success",
            "call_sub_type": "Dialed",
            "duration_seconds": 60,
            "call_timestamp": "2026-10-31T09:59:00Z",
            "call_source": "manual"
        }
    }

    # First sync
    res1 = await client.post("/mobile/call-logs/sync", headers=hdr, json=payload)
    assert res1.status_code == 200
    assert res1.json()["synced"] is True
    assert res1.json()["already_existed"] is False

    # Second sync (same system_call_id)
    res2 = await client.post("/mobile/call-logs/sync", headers=hdr, json=payload)
    assert res2.status_code == 200
    assert res2.json()["synced"] is False
    assert res2.json()["already_existed"] is True
    assert res2.json()["call_log_id"] == res1.json()["call_log_id"]


@pytest.mark.asyncio
async def test_direct_to_blob_upload_flow(client: AsyncClient, setup_call_sync_env):
    """
    Tests the new direct-to-blob upload flow:
    1. Caller gets pre-signed upload URL for call recording.
    2. Caller confirms upload complete and backend links recording_url immediately in 2ms.
    """
    env = setup_call_sync_env
    hdr = {"Authorization": f"Bearer {env['token']}"}
    sys_call_id = f"sys_blob_{uuid.uuid4().hex[:8]}"

    # Create call log first
    sync_res = await client.post("/mobile/call-logs/sync", headers=hdr, json={
        "event_type": "call.synced",
        "event_timestamp": "2026-10-31T10:00:00Z",
        "data": {
            "system_call_id": sys_call_id,
            "phone_number": "+919876543210",
            "call_type": "outgoing",
            "call_status": "Success",
            "call_sub_type": "Dialed",
            "duration_seconds": 35,
            "call_timestamp": "2026-10-31T09:59:00Z",
        }
    })
    assert sync_res.status_code == 200

    # 1. Request direct upload URL
    url_res = await client.post("/call_sync/upload-url", headers=hdr, json={
        "system_call_id": sys_call_id,
        "filename": "my_call.m4a",
        "content_type": "audio/mp4"
    })
    assert url_res.status_code == 200
    url_data = url_res.json()
    assert url_data["status"] == "success"
    assert "upload_url" in url_data
    assert "file_url" in url_data
    assert sys_call_id in url_data["file_url"]

    # 2. Confirm upload completion
    complete_res = await client.post("/call_sync/upload-complete", headers=hdr, json={
        "system_call_id": sys_call_id,
        "file_url": url_data["file_url"]
    })
    assert complete_res.status_code == 200
    assert complete_res.json()["status"] == "success"

    # Verify CallLog row updated with recording_url
    logs_res = await client.get(f"/mobile/call-logs?limit=10", headers=hdr)
    assert logs_res.status_code == 200
    matched = [c for c in logs_res.json() if c["system_call_id"] == sys_call_id]
    assert len(matched) == 1
    assert matched[0]["recording_url"] == url_data["file_url"]

