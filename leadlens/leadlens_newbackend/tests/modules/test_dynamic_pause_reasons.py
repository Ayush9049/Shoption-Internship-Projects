import uuid
from datetime import datetime, date, timedelta, time as dtime
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select, delete

from app.core.datetime_utils import APP_TZ, now_ist
from app.core.database import tenant_db_manager, TenantBase
from app.modules.payment_flow.models import Plan, PlanFeature
from app.modules.payment_flow.service import (
    seed_plans_and_pricing,
    activate_subscription,
)
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.hierarchy.models import Designation
from app.modules.hierarchy.service import seed_permissions
from app.modules.autodialer.models import (
    Campaign,
    CampaignStatus,
    CampaignType,
    DialerSession,
    SessionStatus,
    PauseReason,
    Lead,
    LeadStatus,
)
from app.modules.autodialer.repository import AutodialerRepository
from app.core.security import create_access_token, hash_password


@pytest_asyncio.fixture
async def setup_pause_env(client: AsyncClient, db_session):
    await seed_plans_and_pricing(db_session)
    plan_stmt = select(Plan).where(Plan.name == "Gold")
    res = await db_session.execute(plan_stmt)
    gold_plan = res.scalar_one_or_none()
    if not gold_plan:
        gold_plan = Plan(name="Gold", tier=3, is_active=True)
        db_session.add(gold_plan)
        await db_session.flush()

    for fkey in ["auto_dialer", "call_sync", "admin_dashboard"]:
        chk = await db_session.execute(
            select(PlanFeature).where(PlanFeature.plan_id == gold_plan.id, PlanFeature.feature_key == fkey)
        )
        if not chk.scalar_one_or_none():
            db_session.add(PlanFeature(plan_id=gold_plan.id, feature_key=fkey, is_enabled=True))
    await db_session.commit()

    uid = uuid.uuid4().hex[:6]
    admin_email = f"pause_admin_{uid}@testcorp.com"
    org_name = f"Pause Corp {uid}"
    digits = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits}A1Z9"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Pause Admin",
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

    await activate_subscription(db_session, org_id, amount=1999.00, gateway="mock")

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        engine = tenant_session.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)
        await seed_permissions(tenant_session)

        desig = Designation(title="Sales Rep", level=1)
        tenant_session.add(desig)
        await tenant_session.flush()

        user_res = await tenant_session.execute(select(User).where(User.email == admin_email))
        admin_user = user_res.scalar_one()
        admin_user.plan_id = gold_plan.id
        admin_user.password_hash = hash_password("Pass@123")

        agent_user = User(
            email=f"agent_{uid}@testcorp.com",
            password_hash=hash_password("Pass@123"),
            full_name="Calling Agent",
            phone="9876543211",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
            designation_id=desig.id,
            plan_id=gold_plan.id,
        )
        tenant_session.add(agent_user)
        await tenant_session.flush()

        # Seed master settings & permissions
        await AutodialerRepository.get_or_create_master_settings(tenant_session)
        await AutodialerRepository.get_user_permissions(tenant_session, agent_user.id)

        # Create campaign
        today_date = now_ist().date()
        camp = Campaign(
            name="Test Pause Campaign",
            status=CampaignStatus.ONGOING.value,
            start_date=today_date,
            end_date=today_date + timedelta(days=30),
            assigned_to_all=True,
            calling_hours_start="00:00",
            calling_hours_end="23:59",
            created_by=admin_user.id,
        )
        tenant_session.add(camp)
        await tenant_session.flush()

        # Add ready lead
        lead = Lead(
            campaign_id=camp.id,
            assigned_user_id=agent_user.id,
            first_name="Test",
            last_name="Customer",
            phone="9876543299",
            status=LeadStatus.ASSIGNED.value,
            created_at=now_ist(),
        )
        tenant_session.add(lead)
        await tenant_session.commit()

        admin_token = create_access_token(
            data={"sub": str(admin_user.id), "org_id": org_id, "role": UserRole.ADMIN.value, "email": admin_email}
        )
        agent_token = create_access_token(
            data={"sub": str(agent_user.id), "org_id": org_id, "role": UserRole.EMPLOYEE.value, "email": agent_user.email}
        )

        campaign_id = camp.id

    return {
        "org_id": org_id,
        "admin_token": admin_token,
        "agent_token": agent_token,
        "campaign_id": campaign_id,
    }


@pytest.mark.asyncio
async def test_dynamic_pause_reasons_lifecycle(client: AsyncClient, setup_pause_env):
    env = setup_pause_env
    admin_headers = {"Authorization": f"Bearer {env['admin_token']}"}
    agent_headers = {"Authorization": f"Bearer {env['agent_token']}"}

    # 1. Admin GET: Default pause reasons seeded
    res = await client.get("/api/v1/admin/autodialer/pause-reasons", headers=admin_headers)
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["total_count"] >= 6
    names = [item["name"] for item in data["items"]]
    assert "Tea Break" in names
    assert "Lunch Break" in names

    # 2. App GET: Agent fetches active pause reasons
    app_res = await client.get("/api/v1/autodialer/pause-reasons", headers=agent_headers)
    assert app_res.status_code == 200, app_res.text
    app_data = app_res.json()
    assert "Tea Break" in app_data["reason_names"]
    assert len(app_data["pause_reasons"]) >= 6

    # 3. Admin POST: Create new custom pause reason
    create_payload = {
        "name": "Tea & Snacks Break",
        "description": "Afternoon refreshment break",
        "color_hex": "#F59E0B",
        "icon": "coffee",
        "requires_notes": True,
        "max_duration_minutes": 25,
    }
    create_res = await client.post(
        "/api/v1/admin/autodialer/pause-reasons",
        json=create_payload,
        headers=admin_headers,
    )
    assert create_res.status_code == 201, create_res.text
    created_item = create_res.json()
    assert created_item["name"] == "Tea & Snacks Break"
    assert created_item["requires_notes"] is True
    reason_id = created_item["id"]

    # 4. Duplicate name validation
    dup_res = await client.post(
        "/api/v1/admin/autodialer/pause-reasons",
        json=create_payload,
        headers=admin_headers,
    )
    assert dup_res.status_code == 409, dup_res.text

    # 5. Admin PUT: Update pause reason
    update_res = await client.put(
        f"/api/v1/admin/autodialer/pause-reasons/{reason_id}",
        json={"name": "Special Tea Break", "color_hex": "#D97706"},
        headers=admin_headers,
    )
    assert update_res.status_code == 200, update_res.text
    assert update_res.json()["name"] == "Special Tea Break"
    assert update_res.json()["color_hex"] == "#D97706"

    # 6. Admin Reorder
    reorder_res = await client.put(
        "/api/v1/admin/autodialer/pause-reasons/reorder",
        json={"ordered_ids": [reason_id]},
        headers=admin_headers,
    )
    assert reorder_res.status_code == 200, reorder_res.text

    # 7. Agent session pause with the dynamic reason (and notes enforcement)
    session_res = await client.post(
        "/api/v1/autodialer/sessions",
        json={"campaign_id": env["campaign_id"]},
        headers=agent_headers,
    )
    assert session_res.status_code in [200, 201], session_res.text
    sess_id = session_res.json()["session_id"]

    # Attempt to pause without notes should fail (requires_notes = True)
    fail_pause = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/action",
        json={"action": "pause", "reason": "Special Tea Break"},
        headers=agent_headers,
    )
    assert fail_pause.status_code in [400, 422], fail_pause.text
    assert "Notes are required" in fail_pause.text

    # Pause with notes succeeds
    success_pause = await client.post(
        f"/api/v1/autodialer/sessions/{sess_id}/action",
        json={"action": "pause", "reason": "Special Tea Break", "notes": "Taking afternoon cup of tea"},
        headers=agent_headers,
    )
    assert success_pause.status_code == 200, success_pause.text
    assert success_pause.json()["status"] == "paused"
    assert success_pause.json()["reason"] == "Special Tea Break"

    # 8. Admin DELETE: Delete custom pause reason
    del_res = await client.delete(
        f"/api/v1/admin/autodialer/pause-reasons/{reason_id}",
        headers=admin_headers,
    )
    assert del_res.status_code == 200, del_res.text
