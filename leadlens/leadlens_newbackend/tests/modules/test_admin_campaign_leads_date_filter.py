import pytest
import pytest_asyncio
import uuid
import random
from datetime import datetime, timedelta, time
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from app.core.database import TenantBase, tenant_db_manager
from app.core.datetime_utils import APP_TZ, now_ist
from app.core.security import create_access_token
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.organizations.models import Organization, TenantDatabase, ProvisioningStatus, OrganizationStatus
from app.modules.hierarchy.models import Designation, DesignationPermission, PermissionScope
from app.modules.payment_flow.models import Subscription, SubscriptionStatus, Plan, PlanFeature, Payment, PaymentStatus
from app.modules.autodialer.models import (
    LeadStage,
    Lead,
    Campaign,
    CampaignStatus,
    StageBehavior,
    LeadStatus,
)
from app.modules.master_settings.repository import MasterSettingsRepository


@pytest_asyncio.fixture
async def date_filter_test_env(db_session):
    uid = uuid.uuid4().hex[:6]
    db_name = f"test_tenant_df_{uid}"
    db_file = f"./{db_name}.db"
    tenant_url = f"sqlite+aiosqlite:///{db_file}"

    engine = create_async_engine(tenant_url, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(TenantBase.metadata.drop_all)
        await conn.run_sync(TenantBase.metadata.create_all)

    Session = async_sessionmaker(engine, expire_on_commit=False)
    tenant_db_manager._sessionmaker_cache[tenant_url] = Session
    tenant_db_manager._engine_cache[tenant_url] = engine

    now = now_ist()

    # Master DB Organization + Database + Subscription + Plan + Payment
    org = Organization(
        org_name=f"Date Filter Org {uid}",
        gst_number=f"27ABCDE{random.randint(1000,9999)}F1Z5",
        org_code=f"DF_{uid}".upper(),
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

    plan = Plan(
        name=f"Enterprise Autodialer {uid}",
        display_order=1,
    )
    db_session.add(plan)
    await db_session.flush()

    pf = PlanFeature(
        plan_id=plan.id,
        feature_key="auto_dialer",
    )
    db_session.add(pf)

    pay = Payment(
        organization_id=org.id,
        subscription_id=sub.id,
        amount=9999,
        gateway="stripe",
        invoice_no=f"INV_{uid}".upper(),
        status=PaymentStatus.SUCCESS,
        paid_at=now,
    )
    db_session.add(pay)
    await db_session.commit()

    async with Session() as session:
        await MasterSettingsRepository.seed_default_definitions(session)

        desig_admin = Designation(title="Super Admin", level=0, is_system=True)
        session.add(desig_admin)
        await session.flush()

        dp_view = DesignationPermission(
            designation_id=desig_admin.id,
            permission_key="view_leads",
            scope=PermissionScope.ALL,
        )
        dp_manage = DesignationPermission(
            designation_id=desig_admin.id,
            permission_key="manage_campaigns",
            scope=PermissionScope.ALL,
        )
        session.add_all([dp_view, dp_manage])
        await session.flush()

        admin_user = User(
            full_name="Lead Filter Admin",
            email=f"admin_{uid}@test.com",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig_admin.id,
            plan_id=plan.id,
            must_change_password=False,
        )
        session.add(admin_user)
        await session.flush()

        campaign = Campaign(
            name="30-Day Long Campaign",
            status=CampaignStatus.ONGOING.value,
            start_date=(now - timedelta(days=10)).date(),
            end_date=(now + timedelta(days=20)).date(),
            calling_hours_start="09:00",
            calling_hours_end="20:00",
            created_by=admin_user.id,
            created_at=now,
            updated_at=now,
        )
        session.add(campaign)
        await session.flush()

        stage_pending = LeadStage(
            name="Pending",
            slug="pending",
            behavior=StageBehavior.NONE.value,
            sort_order=1,
            is_active=True,
            is_system=True,
            color="#3B82F6",
        )
        stage_dialing = LeadStage(
            name="Dialing",
            slug="dialing",
            behavior=StageBehavior.NONE.value,
            sort_order=2,
            is_active=True,
            is_system=True,
            color="#8B5CF6",
        )
        session.add_all([stage_pending, stage_dialing])
        await session.flush()

        # Day 1: 10 leads (5 Pending, 5 Dialing)
        # Day 3: 20 leads (15 Pending, 5 Dialing)
        day_1_date = (now - timedelta(days=2)).date()
        day_1_dt = datetime.combine(day_1_date, time(11, 0, 0)).replace(tzinfo=APP_TZ)

        day_3_date = now.date()
        day_3_dt = datetime.combine(day_3_date, time(14, 30, 0)).replace(tzinfo=APP_TZ)

        leads = []
        for i in range(10):
            st = stage_pending.id if i < 5 else stage_dialing.id
            leads.append(Lead(
                campaign_id=campaign.id,
                assigned_user_id=admin_user.id,
                stage_id=st,
                first_name=f"Day1_Lead_{i+1}",
                last_name="Test",
                phone=f"+91980001000{i}",
                status=LeadStatus.ASSIGNED.value,
                created_at=day_1_dt,
                updated_at=day_1_dt,
            ))

        for i in range(20):
            st = stage_pending.id if i < 15 else stage_dialing.id
            leads.append(Lead(
                campaign_id=campaign.id,
                assigned_user_id=admin_user.id,
                stage_id=st,
                first_name=f"Day3_Lead_{i+1}",
                last_name="Test",
                phone=f"+91980003000{i:02d}",
                status=LeadStatus.ASSIGNED.value,
                created_at=day_3_dt,
                updated_at=day_3_dt,
            ))

        session.add_all(leads)
        await session.commit()

        u_admin_id = admin_user.id
        c_id = campaign.id
        s_pending_id = stage_pending.id
        s_dialing_id = stage_dialing.id

    token = create_access_token({
        "sub": str(u_admin_id),
        "tenant_id": org.id,
        "org_id": org.id,
        "org_code": org.org_code,
        "role": "admin",
        "scope": "full_access",
    })

    headers = {"Authorization": f"Bearer {token}"}

    yield {
        "campaign_id": c_id,
        "headers": headers,
        "day_1_date": str(day_1_date),
        "day_3_date": str(day_3_date),
        "stage_pending_id": s_pending_id,
        "stage_dialing_id": s_dialing_id,
    }


@pytest.mark.asyncio
async def test_admin_campaign_leads_date_filter(client: AsyncClient, date_filter_test_env):
    env = date_filter_test_env
    camp_id = env["campaign_id"]
    headers = env["headers"]
    day_1 = env["day_1_date"]
    day_3 = env["day_3_date"]

    # 1. Unfiltered query: Should return all 30 leads
    res_all = await client.get(
        f"/api/v1/admin/campaigns/{camp_id}/leads?page=1&page_size=50",
        headers=headers,
    )
    assert res_all.status_code == 200
    data_all = res_all.json()
    assert data_all["total_count"] == 30
    assert len(data_all["items"]) == 30
    assert data_all["summary"]["assigned"] == 30

    # 2. Filter by Day 3 only: Should return only the 20 leads uploaded on Day 3
    res_day3 = await client.get(
        f"/api/v1/admin/campaigns/{camp_id}/leads?start_date={day_3}&end_date={day_3}&page=1&page_size=50",
        headers=headers,
    )
    assert res_day3.status_code == 200
    data_day3 = res_day3.json()
    assert data_day3["total_count"] == 20
    assert len(data_day3["items"]) == 20
    assert data_day3["summary"]["assigned"] == 20
    for item in data_day3["items"]:
        assert "Day3_Lead" in item["first_name"]

    # 3. Filter by Day 1 only: Should return only the 10 leads uploaded on Day 1
    res_day1 = await client.get(
        f"/api/v1/admin/campaigns/{camp_id}/leads?from_date={day_1}&to_date={day_1}&page=1&page_size=50",
        headers=headers,
    )
    assert res_day1.status_code == 200
    data_day1 = res_day1.json()
    assert data_day1["total_count"] == 10
    assert len(data_day1["items"]) == 10
    assert data_day1["summary"]["assigned"] == 10
    for item in data_day1["items"]:
        assert "Day1_Lead" in item["first_name"]


@pytest.mark.asyncio
async def test_lead_stages_summary_date_filter(client: AsyncClient, date_filter_test_env):
    env = date_filter_test_env
    camp_id = env["campaign_id"]
    headers = env["headers"]
    day_1 = env["day_1_date"]
    day_3 = env["day_3_date"]
    s_pending_id = env["stage_pending_id"]
    s_dialing_id = env["stage_dialing_id"]

    # 1. Unfiltered stage summary: 20 pending (5 from Day 1 + 15 from Day 3) and 10 dialing (5 from Day 1 + 5 from Day 3)
    res_all = await client.get(
        f"/api/v1/admin/campaigns/{camp_id}/lead-stages-summary",
        headers=headers,
    )
    assert res_all.status_code == 200
    stages_all = {s["stage_id"]: s["count"] for s in res_all.json()["stages"]}
    assert stages_all[s_pending_id] == 20
    assert stages_all[s_dialing_id] == 10

    # 2. Filter by Day 3: Should only count Day 3 leads (15 Pending, 5 Dialing)
    res_day3 = await client.get(
        f"/api/v1/admin/campaigns/{camp_id}/lead-stages-summary?start_date={day_3}&end_date={day_3}",
        headers=headers,
    )
    assert res_day3.status_code == 200
    stages_day3 = {s["stage_id"]: s["count"] for s in res_day3.json()["stages"]}
    assert stages_day3[s_pending_id] == 15
    assert stages_day3[s_dialing_id] == 5

    # 3. Filter by Day 1: Should only count Day 1 leads (5 Pending, 5 Dialing)
    res_day1 = await client.get(
        f"/api/v1/admin/campaigns/{camp_id}/lead-stages-summary?from_date={day_1}&to_date={day_1}",
        headers=headers,
    )
    assert res_day1.status_code == 200
    stages_day1 = {s["stage_id"]: s["count"] for s in res_day1.json()["stages"]}
    assert stages_day1[s_pending_id] == 5
    assert stages_day1[s_dialing_id] == 5
