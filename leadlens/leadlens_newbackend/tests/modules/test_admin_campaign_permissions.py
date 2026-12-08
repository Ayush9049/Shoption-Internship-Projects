import pytest
import pytest_asyncio
import uuid
import random
from datetime import timedelta
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from app.core.database import TenantBase, tenant_db_manager
from app.core.security import create_access_token
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.organizations.models import Organization, TenantDatabase, ProvisioningStatus, OrganizationStatus
from app.modules.autodialer.models import Campaign, CampaignStatus
from app.modules.hierarchy.models import Designation, DesignationPermission, Permission, PermissionScope
from app.modules.payment_flow.models import Subscription, SubscriptionStatus, Plan, PlanFeature, Payment, PaymentStatus
from app.core.datetime_utils import now_ist


@pytest_asyncio.fixture
async def admin_campaigns_fixture(db_session):
    uid = uuid.uuid4().hex[:6]
    db_name = f"test_tenant_adm_{uid}"
    db_file = f"./{db_name}.db"
    tenant_url = f"sqlite+aiosqlite:///{db_file}"

    engine = create_async_engine(tenant_url, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(TenantBase.metadata.drop_all)
        await conn.run_sync(TenantBase.metadata.create_all)

    Session = async_sessionmaker(engine, expire_on_commit=False)

    now = now_ist()

    # 1. Master DB Organization + Database + Subscription + Payment
    org = Organization(
        org_name=f"Admin Test Org {uid}",
        gst_number=f"27ABCDE{random.randint(1000,9999)}F1Z5",
        org_code=f"ADM_{uid}".upper(),
        registration_request_id=random.randint(100000, 999999),
        status=OrganizationStatus.ACTIVE,
    )
    db_session.add(org)
    await db_session.flush()

    tdb = TenantDatabase(
        organization_id=org.id,
        db_server=tenant_url,
        db_name=db_name,
        provisioning_status=ProvisioningStatus.READY,
    )
    sub = Subscription(
        organization_id=org.id,
        status=SubscriptionStatus.ACTIVE,
        period_start=now,
        period_end=now + timedelta(days=30),
    )
    db_session.add_all([tdb, sub])
    await db_session.flush()

    payment = Payment(
        organization_id=org.id,
        subscription_id=sub.id,
        amount=5000,
        gateway="stripe",
        status=PaymentStatus.SUCCESS,
        paid_at=now,
        invoice_no=f"INV_{uid}".upper(),
    )

    # Ensure Plan with auto_dialer
    plan = Plan(
        name=f"Enterprise Plan {uid}",
        display_order=1,
    )
    db_session.add_all([payment, plan])
    await db_session.flush()

    pf = PlanFeature(
        plan_id=plan.id,
        feature_key="auto_dialer",
    )
    db_session.add(pf)
    await db_session.commit()

    tenant_db_manager._sessionmaker_cache[tenant_url] = Session
    tenant_db_manager._engine_cache[tenant_url] = engine

    # 2. Seed Tenant DB with permissions, designations, and users
    async with Session() as session:
        # Seed permissions
        p_manage = Permission(key="manage_campaigns", description="Create and manage campaigns")
        p_view = Permission(key="view_leads", description="View leads")
        session.add_all([p_manage, p_view])
        await session.flush()

        # Seed designations
        desig_manager = Designation(title="Campaign Manager", level=2, is_system=False)
        desig_agent = Designation(title="Calling Agent", level=3, is_system=False)
        session.add_all([desig_manager, desig_agent])
        await session.flush()

        # Manager has manage_campaigns
        dp = DesignationPermission(
            designation_id=desig_manager.id,
            permission_key="manage_campaigns",
            scope=PermissionScope.ALL,
        )
        # Agent has view_leads only
        dp_agent = DesignationPermission(
            designation_id=desig_agent.id,
            permission_key="view_leads",
            scope=PermissionScope.OWN,
        )
        session.add_all([dp, dp_agent])
        await session.flush()

        # 1. Admin user (Piyush)
        piyush = User(
            full_name="Piyush Admin",
            email=f"piyush_{uid}@example.com",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig_manager.id,
            plan_id=plan.id,
            must_change_password=False,
        )
        # 2. Employee with manage_campaigns permission (Campaign Supervisor)
        supervisor = User(
            full_name="Supervisor Employee",
            email=f"supervisor_{uid}@example.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig_manager.id,
            plan_id=plan.id,
            must_change_password=False,
        )
        # 3. Regular agent without manage_campaigns
        agent = User(
            full_name="Agent User",
            email=f"agent_{uid}@example.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig_agent.id,
            plan_id=plan.id,
            must_change_password=False,
        )
        session.add_all([piyush, supervisor, agent])
        await session.flush()

        # Seed a campaign
        camp = Campaign(
            name="Alpha Calling Drive",
            status=CampaignStatus.UPCOMING.value,
            campaign_type="autodialer",
            start_date=now.date(),
            end_date=now.date(),
            created_by=piyush.id,
        )
        session.add(camp)
        await session.commit()

        piyush_id = piyush.id
        supervisor_id = supervisor.id
        agent_id = agent.id
        camp_id = camp.id

    return {
        "org": org,
        "piyush_id": piyush_id,
        "supervisor_id": supervisor_id,
        "agent_id": agent_id,
        "camp_id": camp_id,
        "tenant_url": tenant_url,
    }


@pytest.mark.asyncio
async def test_admin_role_can_fetch_and_create_campaigns(client: AsyncClient, admin_campaigns_fixture):
    """
    Verifies that an Admin role user (like Piyush):
    1. Successfully fetches campaigns via GET /api/v1/admin/campaigns without 403 Forbidden.
    2. Successfully creates a campaign via POST /api/v1/admin/campaigns.
    """
    fixture = admin_campaigns_fixture
    org = fixture["org"]

    token = create_access_token({
        "sub": str(fixture["piyush_id"]),
        "tenant_id": org.id,
        "org_id": org.id,
        "org_code": org.org_code,
        "role": "admin",
        "scope": "full_access",
    })

    # 1. Fetch campaigns
    res = await client.get(
        "/api/v1/admin/campaigns",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
    data = res.json()
    assert data["success"] is True
    assert data["total"] == 1
    assert data["items"][0]["name"] == "Alpha Calling Drive"

    # 2. Create campaign
    create_payload = {
        "name": "Diwali Special Campaign",
        "description": "Outbound sales campaign for Diwali",
        "campaign_type": "autodialer",
        "start_date": str(now_ist().date()),
        "end_date": str(now_ist().date()),
        "calling_hours_start": "09:30",
        "calling_hours_end": "18:30",
        "call_gap_seconds": 30,
        "assigned_user_ids": None,
    }
    create_res = await client.post(
        "/api/v1/admin/campaigns",
        json=create_payload,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert create_res.status_code == 201, f"Expected 201, got {create_res.status_code}: {create_res.text}"
    created_data = create_res.json()
    assert created_data["name"] == "Diwali Special Campaign"
    assert created_data["status"] in ("upcoming", "ongoing", "completed")


@pytest.mark.asyncio
async def test_employee_with_permission_can_manage_campaigns(client: AsyncClient, admin_campaigns_fixture):
    """
    Verifies that permissions are dynamic and not hardcoded to roles:
    An employee holding 'manage_campaigns' permission can fetch and create campaigns.
    An employee without the permission is denied.
    """
    fixture = admin_campaigns_fixture
    org = fixture["org"]

    supervisor_token = create_access_token({
        "sub": str(fixture["supervisor_id"]),
        "tenant_id": org.id,
        "org_id": org.id,
        "org_code": org.org_code,
        "role": "employee",
        "scope": "full_access",
    })

    agent_token = create_access_token({
        "sub": str(fixture["agent_id"]),
        "tenant_id": org.id,
        "org_id": org.id,
        "org_code": org.org_code,
        "role": "employee",
        "scope": "full_access",
    })

    # 1. Supervisor (has manage_campaigns) can fetch campaigns
    res_sup = await client.get(
        "/api/v1/admin/campaigns",
        headers={"Authorization": f"Bearer {supervisor_token}"},
    )
    assert res_sup.status_code == 200, f"Expected 200, got {res_sup.status_code}: {res_sup.text}"

    # 2. Supervisor can create campaign
    res_create = await client.post(
        "/api/v1/admin/campaigns",
        json={
            "name": "Supervisor Campaign",
            "start_date": str(now_ist().date()),
            "end_date": str(now_ist().date()),
            "calling_hours_start": "10:00",
            "calling_hours_end": "17:00",
            "call_gap_seconds": 20,
        },
        headers={"Authorization": f"Bearer {supervisor_token}"},
    )
    assert res_create.status_code == 201, f"Expected 201, got {res_create.status_code}: {res_create.text}"

    # 3. Agent (lacks manage_campaigns) cannot create campaign
    res_agent_create = await client.post(
        "/api/v1/admin/campaigns",
        json={
            "name": "Unauthorized Campaign",
            "start_date": str(now_ist().date()),
            "end_date": str(now_ist().date()),
        },
        headers={"Authorization": f"Bearer {agent_token}"},
    )
    assert res_agent_create.status_code == 403
    assert res_agent_create.json()["code"] == "PERMISSION_DENIED"
