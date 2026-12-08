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
    DialerSessionEvent,
    DialerCallLog,
    CallCategory,
    Lead,
    LeadStatus,
)
from app.core.security import create_access_token, hash_password


@pytest_asyncio.fixture
async def setup_sessions_test_env(client: AsyncClient, db_session):
    """
    Sets up a fully provisioned multi-tenant environment with campaigns,
    warriors, sessions, pause events, and call logs to test Sessions & Pauses report.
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
    admin_email = f"sess_admin_{uid}@autocorp.com"
    org_name = f"Session Corp {uid}"
    digits = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits}A1Z9"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Session Admin",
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
        lead1 = Lead(campaign_id=camp1.id, assigned_user_id=w1.id, first_name="Karan", phone="9111111111", status=LeadStatus.ASSIGNED.value)
        lead2 = Lead(campaign_id=camp2.id, assigned_user_id=w2.id, first_name="Pooja", phone="9222222222", status=LeadStatus.ASSIGNED.value)
        tenant_session.add_all([lead1, lead2])
        await tenant_session.flush()

        # Today's timestamp
        now = datetime.now(APP_TZ)
        today_morning = datetime.combine(now.date(), dtime(10, 0), tzinfo=APP_TZ)

        # Clean slate for test sessions & logs
        await tenant_session.execute(delete(DialerCallLog))
        await tenant_session.execute(delete(DialerSessionEvent))
        await tenant_session.execute(delete(DialerSession))

        # 5. Sessions
        # Session 1: Rahul on Camp 1 (Completed, 2h duration, 20m paused, 2 pauses, Lunch Break)
        s1 = DialerSession(
            campaign_id=camp1.id,
            user_id=w1.id,
            status=SessionStatus.COMPLETED.value,
            started_at=today_morning,
            stopped_at=today_morning + timedelta(hours=2),
            expires_at=today_morning + timedelta(hours=8),
            total_paused_seconds=1200,
            pause_count=2,
            pause_reason="Lunch Break",
        )
        # Session 2: Sneha on Camp 2 (Paused, 1h duration, 10m paused, 1 pause, Personal Work)
        s2 = DialerSession(
            campaign_id=camp2.id,
            user_id=w2.id,
            status=SessionStatus.PAUSED.value,
            started_at=today_morning + timedelta(minutes=30),
            paused_at=today_morning + timedelta(minutes=90),
            expires_at=today_morning + timedelta(hours=8),
            total_paused_seconds=600,
            pause_count=1,
            pause_reason="Personal Work",
        )
        tenant_session.add_all([s1, s2])
        await tenant_session.flush()

        # 6. Session Events
        ev1 = DialerSessionEvent(
            session_id=s1.id,
            user_id=w1.id,
            event="session_paused",
            timestamp=today_morning + timedelta(minutes=45),
            duration_seconds=700,
            reason="Lunch Break",
        )
        ev2 = DialerSessionEvent(
            session_id=s1.id,
            user_id=w1.id,
            event="session_paused",
            timestamp=today_morning + timedelta(minutes=90),
            duration_seconds=500,
            reason="Tea Break",
        )
        ev3 = DialerSessionEvent(
            session_id=s2.id,
            user_id=w2.id,
            event="session_paused",
            timestamp=today_morning + timedelta(minutes=80),
            duration_seconds=600,
            reason="Personal Work",
        )
        tenant_session.add_all([ev1, ev2, ev3])

        # 7. Call Logs
        # For Session 1: 3 calls (2 connected: 300s, 150s; 1 not connected)
        c1 = DialerCallLog(
            session_id=s1.id,
            lead_id=lead1.id,
            user_id=w1.id,
            call_category=CallCategory.CONNECTED.value,
            duration_seconds=300,
            created_at=today_morning + timedelta(minutes=10),
            lead_status_after="contacted",
        )
        c2 = DialerCallLog(
            session_id=s1.id,
            lead_id=lead1.id,
            user_id=w1.id,
            call_category=CallCategory.CONNECTED.value,
            duration_seconds=150,
            created_at=today_morning + timedelta(minutes=25),
            lead_status_after="contacted",
        )
        c3 = DialerCallLog(
            session_id=s1.id,
            lead_id=lead1.id,
            user_id=w1.id,
            call_category=CallCategory.NOT_CONNECTED.value,
            duration_seconds=0,
            created_at=today_morning + timedelta(minutes=35),
            lead_status_after="retry_pending",
        )
        # For Session 2: 2 calls (1 connected: 200s, 1 not connected)
        c4 = DialerCallLog(
            session_id=s2.id,
            lead_id=lead2.id,
            user_id=w2.id,
            call_category=CallCategory.CONNECTED.value,
            duration_seconds=200,
            created_at=today_morning + timedelta(minutes=40),
            lead_status_after="contacted",
        )
        c5 = DialerCallLog(
            session_id=s2.id,
            lead_id=lead2.id,
            user_id=w2.id,
            call_category=CallCategory.NOT_CONNECTED.value,
            duration_seconds=0,
            created_at=today_morning + timedelta(minutes=50),
            lead_status_after="retry_pending",
        )
        tenant_session.add_all([c1, c2, c3, c4, c5])
        await tenant_session.commit()

        # Generate JWT token for admin
        token = create_access_token(
            data={"sub": str(admin_user.id), "org_id": org_id, "role": UserRole.ADMIN.value, "email": admin_email}
        )

    clear_org_features_cache(org_id)
    return {
        "org_id": org_id,
        "token": token,
        "admin_id": admin_user.id,
        "camp1_id": camp1.id,
        "camp2_id": camp2.id,
        "w1_id": w1.id,
        "w2_id": w2.id,
    }


@pytest.mark.asyncio
async def test_sessions_pauses_report_dashboard(client: AsyncClient, setup_sessions_test_env):
    """
    Test GET /admin/dashboard/autodialer/sessions-pauses returns full KPI cards,
    all 6 visualizations, and session table items matching the UI design.
    """
    env = setup_sessions_test_env
    headers = {"Authorization": f"Bearer {env['token']}"}

    today_str = datetime.now(APP_TZ).date().isoformat()
    resp = await client.get(
        f"/admin/dashboard/autodialer/sessions-pauses?from={today_str}&to={today_str}&status=all&page=1&page_size=10",
        headers=headers,
    )
    assert resp.status_code == 200, f"Error: {resp.text}"
    data = resp.json()

    # 1. Range
    assert data["range"]["from"] == today_str
    assert data["range"]["to"] == today_str

    # 2. KPI Cards (6 Cards)
    cards = data["cards"]
    assert "total_sessions" in cards
    assert cards["total_sessions"]["value"] == 2
    assert "total_dialing_time" in cards
    assert cards["total_dialing_time"]["value"] == 650  # 300 + 150 + 200 = 650s
    assert "total_paused_time" in cards
    assert cards["total_paused_time"]["value"] == 1800  # 1200 + 600 = 1800s
    assert "avg_session_duration" in cards
    assert "active_warriors" in cards
    assert cards["active_warriors"]["value"] == 2
    assert "avg_pause_per_session" in cards
    assert cards["avg_pause_per_session"]["value"] == 1.5  # 3 pauses / 2 sessions = 1.5

    # 3. Visualizations
    viz = data["visualizations"]
    assert "session_activity_trend" in viz
    assert len(viz["session_activity_trend"]) >= 1

    assert "pause_reason_distribution" in viz
    assert viz["pause_reason_distribution"]["total_paused_seconds"] == 1800
    assert len(viz["pause_reason_distribution"]["items"]) >= 1

    assert "pause_time_trend" in viz
    assert len(viz["pause_time_trend"]) >= 1

    assert "top_warriors_by_pause_time" in viz
    assert len(viz["top_warriors_by_pause_time"]) == 2
    # Rahul has 1200s pause, Sneha has 600s -> Rahul is rank 1
    assert viz["top_warriors_by_pause_time"][0]["employee_name"] == "Rahul Sharma"
    assert viz["top_warriors_by_pause_time"][0]["rank"] == 1

    assert "top_pause_reasons_by_frequency" in viz
    assert len(viz["top_pause_reasons_by_frequency"]) >= 1

    assert "session_status_distribution" in viz
    assert viz["session_status_distribution"]["total_sessions"] == 2
    # 1 completed, 1 paused
    status_items = {s["status_key"]: s["count"] for s in viz["session_status_distribution"]["items"]}
    assert status_items.get("completed") == 1
    assert status_items.get("paused") == 1

    # 4. Table Items
    table = data["table"]
    assert len(table["items"]) == 2
    item1 = table["items"][0]
    assert "rank" in item1
    assert "session_id" in item1
    assert "date_time_formatted" in item1
    assert "employee" in item1
    assert "campaign" in item1
    assert "session_duration_formatted" in item1
    assert "call_attempts" in item1
    assert "connected_calls" in item1
    assert "paused_time_formatted" in item1
    assert "pause_count" in item1

    # 5. Dropdown Filters
    filters = data["filters"]
    assert len(filters["available_campaigns"]) >= 2
    assert len(filters["available_employees"]) >= 2
    assert len(filters["available_statuses"]) >= 4


@pytest.mark.asyncio
async def test_sessions_pauses_calling_analytics_and_campaign_filter(client: AsyncClient, setup_sessions_test_env):
    """
    Test GET /admin/calling-analytics/autodialer/sessions-pauses filtered by campaign_id.
    """
    env = setup_sessions_test_env
    headers = {"Authorization": f"Bearer {env['token']}"}
    today_str = datetime.now(APP_TZ).date().isoformat()

    resp = await client.get(
        f"/admin/calling-analytics/autodialer/sessions-pauses?from={today_str}&to={today_str}&campaign_id={env['camp1_id']}",
        headers=headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["cards"]["total_sessions"]["value"] == 1
    assert len(data["table"]["items"]) == 1
    assert data["table"]["items"][0]["campaign"]["id"] == env["camp1_id"]
    assert data["table"]["items"][0]["employee"]["name"] == "Rahul Sharma"


@pytest.mark.asyncio
async def test_sessions_pauses_status_and_search_filter(client: AsyncClient, setup_sessions_test_env):
    """
    Test status=paused and search="Sneha" filters.
    """
    env = setup_sessions_test_env
    headers = {"Authorization": f"Bearer {env['token']}"}
    today_str = datetime.now(APP_TZ).date().isoformat()

    # Search by warrior name
    resp = await client.get(
        f"/admin/dashboard/autodialer/sessions-pauses?from={today_str}&to={today_str}&search=Sneha",
        headers=headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["table"]["items"]) == 1
    assert data["table"]["items"][0]["employee"]["name"] == "Sneha Kulkarni"

    # Status filter: paused
    resp_paused = await client.get(
        f"/admin/dashboard/autodialer/sessions-pauses?from={today_str}&to={today_str}&status=paused",
        headers=headers,
    )
    assert resp_paused.status_code == 200
    data_paused = resp_paused.json()
    assert len(data_paused["table"]["items"]) == 1
    assert data_paused["table"]["items"][0]["status"] == "paused"


@pytest.mark.asyncio
async def test_sessions_pauses_csv_export(client: AsyncClient, setup_sessions_test_env):
    """
    Test GET /admin/dashboard/autodialer/sessions-pauses/export downloads valid CSV.
    """
    env = setup_sessions_test_env
    headers = {"Authorization": f"Bearer {env['token']}"}
    today_str = datetime.now(APP_TZ).date().isoformat()

    resp = await client.get(
        f"/admin/dashboard/autodialer/sessions-pauses/export?from={today_str}&to={today_str}",
        headers=headers,
    )
    assert resp.status_code == 200
    assert "text/csv" in resp.headers["content-type"]
    assert "sessions_pauses_report" in resp.headers["content-disposition"]

    content = resp.text
    assert "Session ID" in content
    assert "Employee Name" in content
    assert "Campaign" in content
    assert "Rahul Sharma" in content
    assert "Sneha Kulkarni" in content
