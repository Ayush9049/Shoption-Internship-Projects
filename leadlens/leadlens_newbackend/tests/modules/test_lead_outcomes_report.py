import uuid
from datetime import datetime, date, timedelta, time as dtime
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select, delete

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
    DialerSession,
    SessionStatus,
    DialerCallLog,
    CallCategory,
    NotConnectedSubReason,
    CallDisposition,
    Lead,
    LeadStatus,
)
from app.core.security import create_access_token, hash_password


@pytest_asyncio.fixture
async def setup_outcomes_test_env(client: AsyncClient, db_session):
    """
    Sets up a fully provisioned multi-tenant environment with campaigns,
    warriors, leads, and call logs to test Lead Outcomes report (Tab 4).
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
    admin_email = f"outcomes_admin_{uid}@autocorp.com"
    org_name = f"Outcomes Corp {uid}"
    digits = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits}A1Z9"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Outcomes Admin",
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

        # Clean slate
        await tenant_session.execute(delete(DialerCallLog))
        await tenant_session.execute(delete(DialerSession))
        await tenant_session.execute(delete(Lead))

        # 1. Designations
        desig_sr = Designation(title="Sales Representative", level=1)
        desig_bd = Designation(title="Business Development", level=1)
        tenant_session.add_all([desig_sr, desig_bd])
        await tenant_session.flush()

        # 2. Users (Admin + 2 Warriors)
        user_res = await tenant_session.execute(select(User).where(User.email == admin_email))
        admin_user = user_res.scalar_one()
        admin_user.plan_id = gold_plan.id
        admin_user.password_hash = hash_password("Pass@123")

        w1 = User(
            email=f"rahul_{uid}@autocorp.com",
            password_hash=hash_password("Pass@123"),
            full_name="Rahul Sharma",
            phone="9876543201",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
            designation_id=desig_sr.id,
            plan_id=gold_plan.id,
        )
        w2 = User(
            email=f"sneha_{uid}@autocorp.com",
            password_hash=hash_password("Pass@123"),
            full_name="Sneha Kulkarni",
            phone="9876543202",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
            designation_id=desig_bd.id,
            plan_id=gold_plan.id,
        )
        tenant_session.add_all([w1, w2])
        await tenant_session.flush()

        # 3. Campaigns
        today_date = now_ist().date()
        camp1 = Campaign(
            name="Farm Equipment Q4",
            status=CampaignStatus.ONGOING.value,
            start_date=today_date,
            end_date=today_date + timedelta(days=30),
            created_by=admin_user.id,
        )
        camp2 = Campaign(
            name="Dealer Outreach",
            status=CampaignStatus.ONGOING.value,
            start_date=today_date,
            end_date=today_date + timedelta(days=30),
            created_by=admin_user.id,
        )
        tenant_session.add_all([camp1, camp2])
        await tenant_session.flush()

        # 4. Leads
        l1 = Lead(campaign_id=camp1.id, assigned_user_id=w1.id, first_name="Suresh", last_name="Jadhav", phone="+919823011223", status=LeadStatus.ASSIGNED.value)
        l2 = Lead(campaign_id=camp1.id, assigned_user_id=w1.id, first_name="Mahesh", last_name="Gaikwad", phone="+919971566788", status=LeadStatus.ASSIGNED.value)
        l3 = Lead(campaign_id=camp1.id, assigned_user_id=w1.id, first_name="Ramesh", last_name="Shinde", phone="+919098733421", status=LeadStatus.ASSIGNED.value)
        l4 = Lead(campaign_id=camp2.id, assigned_user_id=w2.id, first_name="Sunil", last_name="Pawar", phone="+919762288990", status=LeadStatus.ASSIGNED.value)
        l5 = Lead(campaign_id=camp2.id, assigned_user_id=w2.id, first_name="Prakash", last_name="Koli", phone="+919321455678", status=LeadStatus.DISPOSED.value)
        tenant_session.add_all([l1, l2, l3, l4, l5])
        await tenant_session.flush()

        # 5. Sessions
        now = datetime.now(APP_TZ)
        today_morning = datetime.combine(now.date(), dtime(10, 0), tzinfo=APP_TZ)

        s1 = DialerSession(
            campaign_id=camp1.id,
            user_id=w1.id,
            status=SessionStatus.COMPLETED.value,
            started_at=today_morning,
            stopped_at=today_morning + timedelta(hours=2),
            expires_at=today_morning + timedelta(hours=8),
        )
        s2 = DialerSession(
            campaign_id=camp2.id,
            user_id=w2.id,
            status=SessionStatus.COMPLETED.value,
            started_at=today_morning,
            stopped_at=today_morning + timedelta(hours=2),
            expires_at=today_morning + timedelta(hours=8),
        )
        tenant_session.add_all([s1, s2])
        await tenant_session.flush()

        # 6. Call logs with varied outcomes matching design:
        # Call 1: Connected (252s) -> Suresh Jadhav (Farm Equipment Q4, Rahul)
        cl1 = DialerCallLog(
            session_id=s1.id,
            lead_id=l1.id,
            user_id=w1.id,
            call_category=CallCategory.CONNECTED.value,
            duration_seconds=252,
            lead_status_after=LeadStatus.CONNECTED.value,
            created_at=today_morning + timedelta(minutes=10),
        )
        # Call 2: No Answer (0s) -> Mahesh Gaikwad (Farm Equipment Q4, Rahul)
        cl2 = DialerCallLog(
            session_id=s1.id,
            lead_id=l2.id,
            user_id=w1.id,
            call_category=CallCategory.NOT_CONNECTED.value,
            call_sub_reason=NotConnectedSubReason.NOT_ANSWERED.value,
            duration_seconds=0,
            lead_status_after=LeadStatus.NOT_ANSWERED.value,
            created_at=today_morning + timedelta(minutes=20),
        )
        # Call 3: Busy (0s) -> Ramesh Shinde (Farm Equipment Q4, Rahul)
        cl3 = DialerCallLog(
            session_id=s1.id,
            lead_id=l3.id,
            user_id=w1.id,
            call_category=CallCategory.NOT_CONNECTED.value,
            call_sub_reason=NotConnectedSubReason.BUSY.value,
            duration_seconds=0,
            lead_status_after="busy",
            created_at=today_morning + timedelta(minutes=30),
        )
        # Call 4: Callback Scheduled -> Sunil Pawar (Dealer Outreach, Sneha)
        cl4 = DialerCallLog(
            session_id=s2.id,
            lead_id=l4.id,
            user_id=w2.id,
            call_category=CallCategory.CONNECTED.value,
            disposition="callback_requested",
            callback_requested_at=today_morning + timedelta(days=1),
            duration_seconds=321,
            lead_status_after="callback",
            created_at=today_morning + timedelta(minutes=40),
        )
        # Call 5: Converted / Disposed -> Prakash Koli (Dealer Outreach, Sneha)
        cl5 = DialerCallLog(
            session_id=s2.id,
            lead_id=l5.id,
            user_id=w2.id,
            call_category=CallCategory.CONNECTED.value,
            disposition="converted",
            duration_seconds=224,
            lead_status_after=LeadStatus.DISPOSED.value,
            created_at=today_morning + timedelta(minutes=50),
        )
        tenant_session.add_all([cl1, cl2, cl3, cl4, cl5])
        await tenant_session.commit()

        admin_id = admin_user.id
        w1_id = w1.id
        w2_id = w2.id
        camp1_id = camp1.id
        camp2_id = camp2.id
        desig_id = desig_sr.id

    clear_org_features_cache(org_id)
    token = create_access_token({
        "sub": str(admin_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": UserRole.SUPER_ADMIN.value,
    })

    return {
        "token": token,
        "admin_id": admin_id,
        "w1_id": w1_id,
        "w2_id": w2_id,
        "camp1_id": camp1_id,
        "camp2_id": camp2_id,
        "desig_id": desig_id,
    }


@pytest.mark.asyncio
async def test_lead_outcomes_dashboard_report(client: AsyncClient, setup_outcomes_test_env):
    """
    Test GET /admin/dashboard/autodialer/lead-outcomes returns all KPI cards,
    all 6 visualizations, table details, and filters.
    """
    env = setup_outcomes_test_env
    headers = {"Authorization": f"Bearer {env['token']}"}
    today_str = datetime.now(APP_TZ).date().isoformat()

    resp = await client.get(
        f"/admin/dashboard/autodialer/lead-outcomes?from={today_str}&to={today_str}",
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()

    # 1. Range
    assert data["range"]["from"] == today_str
    assert data["range"]["to"] == today_str
    assert "formatted" in data["range"]

    # 2. KPI Cards (6 cards)
    cards = data["cards"]
    assert "total_call_attempts" in cards
    assert "connected_calls" in cards
    assert "unsuccessful_calls" in cards
    assert "callbacks_scheduled" in cards
    assert "leads_pending" in cards
    assert "leads_converted" in cards

    assert cards["total_call_attempts"]["value"] == 5
    assert cards["connected_calls"]["value"] == 3  # cl1, cl4, cl5
    assert cards["unsuccessful_calls"]["value"] == 2  # cl2 (no_answer), cl3 (busy)
    assert cards["callbacks_scheduled"]["value"] == 1  # cl4
    assert cards["leads_converted"]["value"] == 1  # l5 is DISPOSED

    # 3. Visualizations (6 items)
    vis = data["visualizations"]
    assert "lead_outcome_distribution" in vis
    assert "outcome_trend" in vis
    assert "leads_outcome_by_campaign" in vis
    assert "top_outcomes_by_count" in vis
    assert "top_campaigns_by_connect_rate" in vis
    assert "outcome_by_lead_status" in vis

    # Check outcome distribution
    dist = vis["lead_outcome_distribution"]
    assert dist["total_calls"] == 5
    dist_map = {item["outcome_key"]: item for item in dist["items"]}
    assert "callback" in dist_map
    assert "no_answer" in dist_map
    assert "busy" in dist_map

    # Check campaign stacked bars
    camps = vis["leads_outcome_by_campaign"]
    assert len(camps) == 2
    camp_names = [c["campaign_name"] for c in camps]
    assert "Farm Equipment Q4" in camp_names
    assert "Dealer Outreach" in camp_names

    # Check top campaigns by connect rate
    top_rates = vis["top_campaigns_by_connect_rate"]
    assert len(top_rates) == 2
    assert top_rates[0]["rank"] == 1

    # Check table details
    table = data["table"]
    assert len(table["items"]) == 5
    first_row = table["items"][0]
    assert "rank" in first_row
    assert "call_log_id" in first_row
    assert "date_time_formatted" in first_row
    assert "lead_name" in first_row
    assert "phone_number" in first_row
    assert "campaign" in first_row
    assert "employee" in first_row
    assert "call_duration_formatted" in first_row
    assert "outcome" in first_row
    assert "outcome_color" in first_row
    assert "lead_status" in first_row
    assert "lead_status_color" in first_row

    # Check filters
    filters = data["filters"]
    assert len(filters["available_campaigns"]) >= 2
    assert len(filters["available_employees"]) >= 2
    assert len(filters["available_outcomes"]) >= 6


@pytest.mark.asyncio
async def test_lead_outcomes_calling_analytics_and_campaign_filter(client: AsyncClient, setup_outcomes_test_env):
    """
    Test GET /admin/calling-analytics/autodialer/lead-outcomes filtered by campaign_id.
    """
    env = setup_outcomes_test_env
    headers = {"Authorization": f"Bearer {env['token']}"}
    today_str = datetime.now(APP_TZ).date().isoformat()

    resp = await client.get(
        f"/admin/calling-analytics/autodialer/lead-outcomes?from={today_str}&to={today_str}&campaign_id={env['camp1_id']}",
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()

    assert data["cards"]["total_call_attempts"]["value"] == 3
    assert len(data["table"]["items"]) == 3
    for it in data["table"]["items"]:
        assert it["campaign"]["id"] == env["camp1_id"]


@pytest.mark.asyncio
async def test_lead_outcomes_outcome_and_search_filter(client: AsyncClient, setup_outcomes_test_env):
    """
    Test outcome filter (e.g. outcome=callback) and search filter (e.g. search=Suresh).
    """
    env = setup_outcomes_test_env
    headers = {"Authorization": f"Bearer {env['token']}"}
    today_str = datetime.now(APP_TZ).date().isoformat()

    # 1. Filter by outcome=callback
    resp_cb = await client.get(
        f"/api/v1/admin/autodialer/lead-outcomes?from={today_str}&to={today_str}&outcome=callback",
        headers=headers,
    )
    assert resp_cb.status_code == 200, resp_cb.text
    data_cb = resp_cb.json()
    assert len(data_cb["table"]["items"]) == 1
    assert data_cb["table"]["items"][0]["outcome_key"] == "callback"
    assert data_cb["table"]["items"][0]["lead_name"] == "Sunil Pawar"

    # 2. Search for "Suresh"
    resp_search = await client.get(
        f"/admin/dashboard/autodialer/lead-outcomes?from={today_str}&to={today_str}&search=Suresh",
        headers=headers,
    )
    assert resp_search.status_code == 200, resp_search.text
    data_search = resp_search.json()
    assert len(data_search["table"]["items"]) == 1
    assert "Suresh" in data_search["table"]["items"][0]["lead_name"]


@pytest.mark.asyncio
async def test_lead_outcomes_csv_export(client: AsyncClient, setup_outcomes_test_env):
    """
    Test GET /admin/dashboard/autodialer/lead-outcomes/export downloads valid CSV.
    """
    env = setup_outcomes_test_env
    headers = {"Authorization": f"Bearer {env['token']}"}
    today_str = datetime.now(APP_TZ).date().isoformat()

    resp = await client.get(
        f"/admin/dashboard/autodialer/lead-outcomes/export?from={today_str}&to={today_str}",
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    assert "text/csv" in resp.headers["content-type"]
    assert "lead_outcomes_report" in resp.headers["content-disposition"]

    content = resp.text
    assert "Call ID" in content
    assert "Lead Name" in content
    assert "Campaign" in content
    assert "Suresh Jadhav" in content
    assert "Sunil Pawar" in content
