import pytest
from datetime import datetime, date, timedelta, timezone
from httpx import AsyncClient
from sqlalchemy import select

from app.core.security import create_access_token
from app.modules.organizations.models import Organization, OrganizationStatus, TenantDatabase, ProvisioningStatus
from app.modules.payment_flow.models import Subscription, SubscriptionStatus, Plan, Feature, PlanFeature
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.hierarchy.models import Designation, DesignationPermission, PermissionScope
from app.modules.hierarchy.service import seed_permissions
from app.modules.call_sync.models import CallLog
from app.modules.autodialer.models import Campaign, CampaignType, CampaignStatus
from app.core.database import tenant_db_manager, TenantBase


@pytest.mark.asyncio
async def test_dashboard_drilldown_calls_and_agents(client: AsyncClient, db_session):
    # 1. Master DB Setup: Org, Sub, Plan, Features
    org = Organization(
        org_name="Drilldown Test Org",
        org_code="DRILL_ORG",
        gst_number="27AABCS9999A1Z1",
        status=OrganizationStatus.ACTIVE,
        registration_request_id=9902,
    )
    db_session.add(org)
    await db_session.flush()

    sub = Subscription(
        organization_id=org.id,
        status=SubscriptionStatus.ACTIVE,
        period_start=datetime.now(timezone.utc) - timedelta(days=5),
        period_end=datetime.now(timezone.utc) + timedelta(days=25),
    )
    feat_res = await db_session.execute(select(Feature).where(Feature.key == "admin_dashboard"))
    feat = feat_res.scalar_one_or_none()
    if not feat:
        feat = Feature(key="admin_dashboard", description="Admin Dashboard")
        db_session.add(feat)

    sync_feat_res = await db_session.execute(select(Feature).where(Feature.key == "call_sync"))
    sync_feat = sync_feat_res.scalar_one_or_none()
    if not sync_feat:
        sync_feat = Feature(key="call_sync", description="Call Sync")
        db_session.add(sync_feat)

    plan = Plan(name="Drilldown Plan", display_order=1)
    db_session.add_all([sub, plan])
    await db_session.flush()
    db_session.add(PlanFeature(plan_id=plan.id, feature_key="admin_dashboard"))
    db_session.add(PlanFeature(plan_id=plan.id, feature_key="call_sync"))

    tenant_db_rec = TenantDatabase(
        organization_id=org.id,
        db_server="localhost",
        db_name=f"drill_{org.id}",
        provisioning_status=ProvisioningStatus.READY,
    )
    db_session.add(tenant_db_rec)
    await db_session.commit()

    from app.modules.payment_flow.service import clear_org_features_cache
    clear_org_features_cache(org.id)

    # 2. Setup Tenant Database schema & records
    tenant_sessionmaker = tenant_db_manager.get_tenant_sessionmaker("localhost", f"drill_{org.id}")
    async with tenant_sessionmaker() as t_session:
        engine = t_session.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(t_session)

        desig = Designation(title="Sales Rep", level=1)
        t_session.add(desig)
        await t_session.flush()

        perm = DesignationPermission(
            designation_id=desig.id,
            permission_key="view_call_logs",
            scope=PermissionScope.ALL,
        )
        t_session.add(perm)

        # 3 users: 2 active with calls, 1 inactive without calls
        admin_user = User(
            full_name="Admin User",
            email="admin@drill.com",
            phone="+919999999901",
            company_phone="+919999999901",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
            plan_id=plan.id,
            password_hash="hashed",
        )
        agent2 = User(
            full_name="Agent Two",
            email="agent2@drill.com",
            phone="+919999999902",
            company_phone="+919999999902",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
            plan_id=plan.id,
            password_hash="hashed",
        )
        agent3_inactive = User(
            full_name="Agent Inactive",
            email="agent3@drill.com",
            phone="+919999999903",
            company_phone="+919999999903",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
            plan_id=plan.id,
            password_hash="hashed",
        )
        t_session.add_all([admin_user, agent2, agent3_inactive])
        await t_session.flush()

        now = datetime.now(timezone.utc)

        # Call logs:
        # Call 1: Completed answered call by admin_user (duration 120s)
        c1 = CallLog(
            user_id=admin_user.id,
            system_call_id="call_completed_1",
            phone_number="+919876543210",
            direction="outgoing",
            status="completed",
            duration_seconds=120,
            call_timestamp=now - timedelta(hours=2),
            call_source="manual",
        )
        # Call 2: Incoming missed call (carrier recorded 15s ring duration) - NOT responded
        c2 = CallLog(
            user_id=admin_user.id,
            system_call_id="call_missed_unresp_1",
            phone_number="+919876543211",
            direction="incoming",
            status="missed",
            duration_seconds=15,  # Note: ring duration saved
            call_timestamp=now - timedelta(hours=3),
            call_source="manual",
        )
        # Call 3: Incoming missed call (carrier recorded 20s ring duration) - Responded later by callback
        c3_missed = CallLog(
            user_id=agent2.id,
            system_call_id="call_missed_resp_1",
            phone_number="+919876543212",
            direction="incoming",
            status="missed",
            duration_seconds=20,
            call_timestamp=now - timedelta(hours=4),
            call_source="manual",
        )
        # Call 4: Outgoing callback to the same number (+919876543212) completing recovery
        c4_callback = CallLog(
            user_id=agent2.id,
            system_call_id="call_callback_1",
            phone_number="+919876543212",
            direction="outgoing",
            status="completed",
            duration_seconds=60,
            call_timestamp=now - timedelta(hours=1),
            call_source="manual",
        )

        t_session.add_all([c1, c2, c3_missed, c4_callback])
        await t_session.commit()

        admin_id = admin_user.id

    # 3. Create auth token
    token = create_access_token(
        data={
            "sub": str(admin_id),
            "email": "admin@drill.com",
            "org_id": org.id,
            "organization_id": org.id,
            "org_code": org.org_code,
            "role": "ADMIN",
        }
    )
    headers = {"Authorization": f"Bearer {token}"}

    today_str = date.today().isoformat()
    from_str = (date.today() - timedelta(days=6)).isoformat()

    # --------------------------------------------------------------------------
    # TEST 1: GET /admin/dashboard/drilldown/calls?category=missed
    # --------------------------------------------------------------------------
    res = await client.get(
        "/admin/dashboard/drilldown/calls",
        params={"from": from_str, "to": today_str, "category": "missed"},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["total_count"] == 2
    assert len(data["items"]) == 2
    # Verify duration_seconds is 0 for missed calls despite raw ring duration
    for it in data["items"]:
        assert it["status"].lower() == "missed"
        assert it["direction"].lower() == "incoming"
        assert it["duration_seconds"] == 0

    # --------------------------------------------------------------------------
    # TEST 2: GET /admin/dashboard/drilldown/calls?category=unresponded
    # --------------------------------------------------------------------------
    res = await client.get(
        "/admin/dashboard/drilldown/calls",
        params={"from": from_str, "to": today_str, "category": "unresponded"},
        headers=headers,
    )
    assert res.status_code == 200
    data = res.json()
    assert data["total_count"] == 1
    assert len(data["items"]) == 1
    assert data["items"][0]["phone_number"] == "+919876543211"
    assert data["items"][0]["responded"] is False

    # --------------------------------------------------------------------------
    # TEST 3: GET /admin/dashboard/drilldown/calls?category=responded
    # --------------------------------------------------------------------------
    res = await client.get(
        "/admin/dashboard/drilldown/calls",
        params={"from": from_str, "to": today_str, "category": "responded"},
        headers=headers,
    )
    assert res.status_code == 200
    data = res.json()
    assert data["total_count"] == 1
    assert len(data["items"]) == 1
    assert data["items"][0]["phone_number"] == "+919876543212"
    assert data["items"][0]["responded"] is True

    # --------------------------------------------------------------------------
    # TEST 4: GET /admin/dashboard/drilldown/calls?category=recovery (Missed Call Recovery "View Calls")
    # --------------------------------------------------------------------------
    res = await client.get(
        "/admin/dashboard/drilldown/calls",
        params={"from": from_str, "to": today_str, "category": "recovery"},
        headers=headers,
    )
    assert res.status_code == 200
    data = res.json()
    # Recovery should return all missed calls (both responded and unresponded = 2)
    assert data["total_count"] == 2
    assert len(data["items"]) == 2

    # --------------------------------------------------------------------------
    # TEST 5: GET /admin/dashboard/calls (alias route)
    # --------------------------------------------------------------------------
    res = await client.get(
        "/admin/dashboard/calls",
        params={"from": from_str, "to": today_str, "category": "total"},
        headers=headers,
    )
    assert res.status_code == 200
    data = res.json()
    assert data["total_count"] == 4
    assert len(data["items"]) == 4

    # --------------------------------------------------------------------------
    # TEST 6: GET /admin/dashboard/drilldown/agents?status=active
    # --------------------------------------------------------------------------
    res = await client.get(
        "/admin/dashboard/drilldown/agents",
        params={"from": from_str, "to": today_str, "status": "active"},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["summary"]["active_agents"] == 2
    assert data["summary"]["total_agents"] == 3
    assert data["pagination"]["total_records"] == 2  # Only 2 active agents returned
    assert len(data["items"]) == 2
    for it in data["items"]:
        assert it["is_active"] is True
        assert it["total_calls"] > 0

    # --------------------------------------------------------------------------
    # TEST 7: GET /admin/dashboard/active-agents (alias route) with status=all
    # --------------------------------------------------------------------------
    res = await client.get(
        "/admin/dashboard/active-agents",
        params={"from": from_str, "to": today_str, "status": "all"},
        headers=headers,
    )
    assert res.status_code == 200
    data = res.json()
    assert data["pagination"]["total_records"] == 3
    assert len(data["items"]) == 3
