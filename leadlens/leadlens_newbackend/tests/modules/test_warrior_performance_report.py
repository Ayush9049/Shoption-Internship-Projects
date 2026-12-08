import uuid
from datetime import datetime, date, timedelta, time as dtime
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.datetime_utils import APP_TZ, now_ist
from app.core.database import tenant_db_manager
from app.modules.payment_flow.models import Plan, PlanFeature
from app.modules.payment_flow.service import (
    seed_plans_and_pricing,
    activate_subscription,
    clear_org_features_cache,
)
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.hierarchy.models import Designation
from app.modules.hierarchy.service import seed_permissions
from app.modules.master_settings.repository import MasterSettingsRepository
from app.modules.autodialer.models import (
    Campaign,
    CampaignStatus,
    Lead,
    LeadStatus,
    DialerSession,
    SessionStatus,
    DialerCallLog,
    CallCategory,
    NotConnectedSubReason,
    CallDisposition,
)
from app.core.security import create_access_token, hash_password


@pytest_asyncio.fixture
async def setup_warrior_test_env(client: AsyncClient, db_session):
    """
    Sets up a fully provisioned multi-tenant environment with campaigns,
    warriors (employees), sessions, and call logs to test Warrior Performance.
    """
    await seed_plans_and_pricing(db_session)

    plan_stmt = select(Plan).where(Plan.name == "Gold")
    res = await db_session.execute(plan_stmt)
    gold_plan = res.scalar_one_or_none()
    if not gold_plan:
        gold_plan = Plan(name="Gold", tier=3, is_active=True)
        db_session.add(gold_plan)
        await db_session.flush()

    for fkey in ["auto_dialer", "call_sync", "admin_dashboard", "call_recording"]:
        chk = await db_session.execute(
            select(PlanFeature).where(PlanFeature.plan_id == gold_plan.id, PlanFeature.feature_key == fkey)
        )
        if not chk.scalar_one_or_none():
            db_session.add(PlanFeature(plan_id=gold_plan.id, feature_key=fkey, is_enabled=True))
    await db_session.commit()

    uid = uuid.uuid4().hex[:6]
    admin_email = f"war_admin_{uid}@autocorp.com"
    org_name = f"Warrior Corp {uid}"
    digits = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits}A1Z9"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Warrior Admin",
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
        from app.core.database import TenantBase
        engine = tenant_session.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(tenant_session)
        await MasterSettingsRepository.seed_default_definitions(tenant_session)
        await tenant_session.flush()

        # Designations
        d_stmt = select(Designation).where(Designation.title == "Sales Representative")
        d_res = await tenant_session.execute(d_stmt)
        sales_desig = d_res.scalars().first()
        if not sales_desig:
            sales_desig = Designation(title="Sales Representative", level=1, is_system=True)
            tenant_session.add(sales_desig)
            await tenant_session.flush()

        lead_desig_stmt = select(Designation).where(Designation.title == "Team Lead")
        lead_desig_res = await tenant_session.execute(lead_desig_stmt)
        lead_desig = lead_desig_res.scalars().first()
        if not lead_desig:
            lead_desig = Designation(title="Team Lead", level=2, is_system=True)
            tenant_session.add(lead_desig)
            await tenant_session.flush()

        # Admin user
        user_res = await tenant_session.execute(select(User).where(User.email == admin_email))
        super_admin = user_res.scalar_one()
        super_admin.plan_id = gold_plan.id
        super_admin.password_hash = hash_password("AdminPass123!")

        # Warrior 1: Rahul Sharma (Sales Representative)
        w1 = User(
            email=f"rahul_{uid}@autocorp.com",
            password_hash=hash_password("warriorpass123"),
            full_name="Rahul Sharma",
            role=UserRole.EMPLOYEE.value,
            designation_id=sales_desig.id,
            status=TenantUserStatus.ACTIVE.value,
            plan_id=gold_plan.id,
        )
        # Warrior 2: Sneha Kulkarni (Team Lead)
        w2 = User(
            email=f"sneha_{uid}@autocorp.com",
            password_hash=hash_password("warriorpass123"),
            full_name="Sneha Kulkarni",
            role=UserRole.EMPLOYEE.value,
            designation_id=lead_desig.id,
            status=TenantUserStatus.ACTIVE.value,
            plan_id=gold_plan.id,
        )
        tenant_session.add_all([w1, w2])
        await tenant_session.flush()

        today_date = now_ist().date()
        base_today = datetime.combine(today_date, dtime(14, 0), tzinfo=APP_TZ)

        # Campaigns
        camp1 = Campaign(
            name="Q4 Agriculture Outreach",
            description="Tractor and tiller promotion",
            status=CampaignStatus.ONGOING.value,
            start_date=today_date,
            end_date=today_date + timedelta(days=30),
            created_by=super_admin.id,
        )
        camp2 = Campaign(
            name="Retail Dealer Push",
            description="Dealer direct outreach",
            status=CampaignStatus.ONGOING.value,
            start_date=today_date,
            end_date=today_date + timedelta(days=30),
            created_by=super_admin.id,
        )
        tenant_session.add_all([camp1, camp2])
        await tenant_session.flush()

        # Sessions
        sess1 = DialerSession(
            campaign_id=camp1.id,
            user_id=w1.id,
            status=SessionStatus.COMPLETED.value,
            started_at=base_today - timedelta(hours=3),
            stopped_at=base_today - timedelta(hours=1),
            expires_at=base_today + timedelta(hours=1),
            total_paused_seconds=900,
            pause_count=1,
        )
        sess2 = DialerSession(
            campaign_id=camp2.id,
            user_id=w2.id,
            status=SessionStatus.COMPLETED.value,
            started_at=base_today - timedelta(hours=2),
            stopped_at=base_today - timedelta(minutes=30),
            expires_at=base_today + timedelta(hours=2),
            total_paused_seconds=600,
            pause_count=1,
        )
        tenant_session.add_all([sess1, sess2])
        await tenant_session.flush()

        # Leads for W1
        for i in range(5):
            lead = Lead(
                campaign_id=camp1.id,
                assigned_user_id=w1.id,
                first_name=f"LeadW1_{i}",
                phone=f"+91981000000{i}",
                status=LeadStatus.ASSIGNED.value,
            )
            tenant_session.add(lead)
        # Leads for W2
        for i in range(3):
            lead = Lead(
                campaign_id=camp2.id,
                assigned_user_id=w2.id,
                first_name=f"LeadW2_{i}",
                phone=f"+91982000000{i}",
                status=LeadStatus.ASSIGNED.value,
            )
            tenant_session.add(lead)
        await tenant_session.flush()

        # Call logs for W1 (3 attempts: 2 connected, 1 busy)
        l1 = Lead(campaign_id=camp1.id, assigned_user_id=w1.id, first_name="CallLead1", phone="+919830000001", status=LeadStatus.DISPOSED.value)
        l2 = Lead(campaign_id=camp1.id, assigned_user_id=w1.id, first_name="CallLead2", phone="+919830000002", status=LeadStatus.DISPOSED.value)
        l3 = Lead(campaign_id=camp1.id, assigned_user_id=w1.id, first_name="CallLead3", phone="+919830000003", status=LeadStatus.RETRY_PENDING.value)
        tenant_session.add_all([l1, l2, l3])
        await tenant_session.flush()

        clog1 = DialerCallLog(
            session_id=sess1.id, lead_id=l1.id, user_id=w1.id,
            call_category=CallCategory.CONNECTED.value, duration_seconds=240,
            disposition=CallDisposition.INTERESTED.value, lead_status_after=LeadStatus.DISPOSED.value,
            created_at=base_today - timedelta(hours=2, minutes=30),
        )
        clog2 = DialerCallLog(
            session_id=sess1.id, lead_id=l2.id, user_id=w1.id,
            call_category=CallCategory.CONNECTED.value, duration_seconds=180,
            disposition=CallDisposition.CALLBACK_REQUESTED.value, lead_status_after=LeadStatus.DISPOSED.value,
            created_at=base_today - timedelta(hours=2, minutes=10),
        )
        clog3 = DialerCallLog(
            session_id=sess1.id, lead_id=l3.id, user_id=w1.id,
            call_category=CallCategory.NOT_CONNECTED.value, call_sub_reason=NotConnectedSubReason.BUSY.value,
            duration_seconds=0, lead_status_after=LeadStatus.RETRY_PENDING.value,
            created_at=base_today - timedelta(hours=1, minutes=50),
        )

        # Call logs for W2 (2 attempts: 1 connected, 1 no answer)
        l4 = Lead(campaign_id=camp2.id, assigned_user_id=w2.id, first_name="CallLead4", phone="+919840000001", status=LeadStatus.DISPOSED.value)
        l5 = Lead(campaign_id=camp2.id, assigned_user_id=w2.id, first_name="CallLead5", phone="+919840000002", status=LeadStatus.NOT_ANSWERED.value)
        tenant_session.add_all([l4, l5])
        await tenant_session.flush()

        clog4 = DialerCallLog(
            session_id=sess2.id, lead_id=l4.id, user_id=w2.id,
            call_category=CallCategory.CONNECTED.value, duration_seconds=120,
            disposition=CallDisposition.NOT_INTERESTED.value, lead_status_after=LeadStatus.DISPOSED.value,
            created_at=base_today - timedelta(hours=1, minutes=20),
        )
        clog5 = DialerCallLog(
            session_id=sess2.id, lead_id=l5.id, user_id=w2.id,
            call_category=CallCategory.NOT_CONNECTED.value, call_sub_reason=NotConnectedSubReason.NOT_ANSWERED.value,
            duration_seconds=0, lead_status_after=LeadStatus.NOT_ANSWERED.value,
            created_at=base_today - timedelta(hours=1),
        )

        tenant_session.add_all([clog1, clog2, clog3, clog4, clog5])
        await tenant_session.commit()

        super_admin_id = super_admin.id
        w1_id = w1.id
        w2_id = w2.id

    clear_org_features_cache(org_id)
    admin_token = create_access_token({"sub": str(super_admin_id), "tenant_id": org_id, "scope": "full_access", "role": "super_admin"})

    return {
        "admin_token": admin_token,
        "camp1_id": camp1.id,
        "camp2_id": camp2.id,
        "w1_id": w1_id,
        "w2_id": w2_id,
        "desig_id": sales_desig.id,
    }


@pytest.mark.asyncio
async def test_warrior_performance_report_calling_analytics(client: AsyncClient, setup_warrior_test_env):
    """
    Validates GET /admin/calling-analytics/autodialer/warrior-performance returns:
    1. 6 KPI Cards (Total Warriors, Attempts, Connected, Unsuccessful, Dialing Time, Paused Time)
    2. 3 Visualizations (Top Connected Warriors, Attempts by Warrior, Connected vs Unsuccessful)
    3. Warrior Performance Details table with exact columns, avatar, initials, and formatting
    4. Filter dropdown lists
    """
    env = setup_warrior_test_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}
    today_str = str(date.today())

    res = await client.get(
        f"/admin/calling-analytics/autodialer/warrior-performance?from={today_str}&to={today_str}",
        headers=headers,
    )
    assert res.status_code == 200, res.text
    data = res.json()

    # 1. Range metadata
    assert "range" in data
    assert data["range"]["from"] == today_str
    assert data["range"]["to"] == today_str
    assert "formatted" in data["range"]

    # 2. KPI Cards
    assert "cards" in data
    cards = data["cards"]
    assert "total_warriors" in cards
    assert "total_call_attempts" in cards
    assert "connected_calls" in cards
    assert "unsuccessful_calls" in cards
    assert "total_dialing_time" in cards
    assert "total_paused_time" in cards

    # Total call attempts = 5
    assert cards["total_call_attempts"]["value"] == 5
    # Connected calls = 3 (2 for W1 + 1 for W2)
    assert cards["connected_calls"]["value"] == 3
    # Unsuccessful calls = 2 (1 busy + 1 not answered)
    assert cards["unsuccessful_calls"]["value"] == 2
    # Total dialing time = 240 + 180 + 120 = 540s = 9m
    assert cards["total_dialing_time"]["value"] == 540
    assert "9m" in cards["total_dialing_time"]["formatted_value"]
    # Total paused time = 900 + 600 = 1500s = 25m
    assert cards["total_paused_time"]["value"] == 1500
    assert "25m" in cards["total_paused_time"]["formatted_value"]

    # 3. Visualizations
    assert "visualizations" in data
    vis = data["visualizations"]

    # Top Connected Warriors (Rahul Sharma has 2 connected, Sneha has 1)
    top_w = vis["top_connected_warriors"]
    assert len(top_w) >= 2
    assert top_w[0]["employee_name"] == "Rahul Sharma"
    assert top_w[0]["connected_calls"] == 2
    assert top_w[0]["initials"] == "RS"
    assert "avatar_color" in top_w[0]
    assert top_w[0]["progress_pct"] == 100.0

    assert top_w[1]["employee_name"] == "Sneha Kulkarni"
    assert top_w[1]["connected_calls"] == 1
    assert top_w[1]["initials"] == "SK"

    # Call Attempts by Warrior (Rahul has 3, Sneha has 2)
    attempts_chart = vis["attempts_by_warrior"]
    assert len(attempts_chart) >= 2
    assert attempts_chart[0]["employee_name"] == "Rahul Sharma"
    assert attempts_chart[0]["short_name"] == "Rahul"
    assert attempts_chart[0]["call_attempts"] == 3

    # Connected vs Unsuccessful
    stacked = vis["connected_vs_unsuccessful"]
    assert len(stacked) >= 2
    assert stacked[0]["short_name"] == "Rahul"
    assert stacked[0]["connected"] == 2
    assert stacked[0]["unsuccessful"] == 1

    # 4. Table Details
    assert "table" in data
    table = data["table"]
    assert "items" in table
    assert len(table["items"]) >= 2

    w1_item = next(item for item in table["items"] if item["employee"]["name"] == "Rahul Sharma")
    assert w1_item["designation"] == "Sales Representative"
    assert w1_item["call_attempts"] == 3
    assert w1_item["connected_calls"] == 2
    assert w1_item["unsuccessful"] == 1
    assert round(w1_item["connect_percentage"], 1) == 66.7
    assert w1_item["assigned_leads"] >= 5
    assert w1_item["employee"]["initials"] == "RS"
    assert "03:30" in w1_item["avg_call_duration_formatted"]  # (240+180)/2 = 210s = 03:30

    # 5. Pagination
    assert "pagination" in table
    assert table["pagination"]["total_records"] >= 2
    assert table["pagination"]["page"] == 1
    assert table["pagination"]["page_size"] == 10

    # 6. Filter Options
    assert "filters" in data
    assert len(data["filters"]["available_campaigns"]) >= 2
    assert len(data["filters"]["available_designations"]) >= 1
    assert len(data["filters"]["available_statuses"]) == 3


@pytest.mark.asyncio
async def test_warrior_performance_dashboard_and_campaign_filter(client: AsyncClient, setup_warrior_test_env):
    """
    Validates GET /admin/dashboard/autodialer/warrior-performance with campaign_id filter.
    """
    env = setup_warrior_test_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}
    today_str = str(date.today())
    camp2_id = env["camp2_id"]

    res = await client.get(
        f"/admin/dashboard/autodialer/warrior-performance?from={today_str}&to={today_str}&campaign_id={camp2_id}",
        headers=headers,
    )
    assert res.status_code == 200, res.text
    data = res.json()

    # Filtered to camp2 (Sneha Kulkarni only had calls in camp2)
    assert data["cards"]["total_call_attempts"]["value"] == 2
    assert data["cards"]["connected_calls"]["value"] == 1
    assert data["cards"]["unsuccessful_calls"]["value"] == 1


@pytest.mark.asyncio
async def test_warrior_performance_search_filter(client: AsyncClient, setup_warrior_test_env):
    """
    Validates search filter by employee name.
    """
    env = setup_warrior_test_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}
    today_str = str(date.today())

    res = await client.get(
        f"/api/v1/admin/autodialer/warrior-performance?from={today_str}&to={today_str}&search=Rahul",
        headers=headers,
    )
    assert res.status_code == 200, res.text
    data = res.json()

    assert data["table"]["pagination"]["total_records"] == 1
    assert data["table"]["items"][0]["employee"]["name"] == "Rahul Sharma"


@pytest.mark.asyncio
async def test_warrior_performance_csv_export(client: AsyncClient, setup_warrior_test_env):
    """
    Validates GET /admin/calling-analytics/autodialer/warrior-performance/export returns CSV stream.
    """
    env = setup_warrior_test_env
    headers = {"Authorization": f"Bearer {env['admin_token']}"}
    today_str = str(date.today())

    res = await client.get(
        f"/admin/calling-analytics/autodialer/warrior-performance/export?from={today_str}&to={today_str}",
        headers=headers,
    )
    assert res.status_code == 200, res.text
    assert "text/csv" in res.headers.get("content-type", "")
    content = res.text

    assert "Rank,Employee Name,Designation,Campaigns,Assigned Leads,Call Attempts,Connected Calls" in content
    assert "Rahul Sharma" in content
    assert "Sneha Kulkarni" in content
