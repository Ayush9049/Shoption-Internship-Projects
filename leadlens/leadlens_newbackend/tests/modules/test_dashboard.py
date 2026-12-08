import pytest
import zoneinfo
from datetime import datetime, date, timedelta, timezone
from httpx import AsyncClient

from sqlalchemy import select
from app.core.security import create_access_token
from app.modules.organizations.models import Organization, OrganizationStatus, ProvisioningStatus, TenantDatabase
from app.modules.payment_flow.models import Subscription, SubscriptionStatus, Plan, Feature, PlanFeature
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.hierarchy.models import Designation, DesignationPermission, PermissionScope
from app.modules.hierarchy.service import seed_permissions
from app.modules.call_sync.models import CallLog
from app.modules.autodialer.models import OrgSetting
from app.core.database import TenantBase, tenant_db_manager


@pytest.mark.asyncio
async def test_dashboard_gating_matrix(client: AsyncClient, db_session):
    # 1. Org Setup
    org = Organization(
        org_name="Dash Gate Org",
        org_code="DASHGATE",
        gst_number="27AAACS1234A1Z3",
        status=OrganizationStatus.ACTIVE,
        registration_request_id=903,
    )
    db_session.add(org)
    await db_session.flush()

    sub = Subscription(
        organization_id=org.id,
        status=SubscriptionStatus.ACTIVE,
        period_start=datetime.now(timezone.utc) - timedelta(days=1),
        period_end=datetime.now(timezone.utc) + timedelta(days=30),
    )
    feat_res = await db_session.execute(select(Feature).where(Feature.key == "admin_dashboard"))
    feat = feat_res.scalar_one_or_none()
    if not feat:
        feat = Feature(key="admin_dashboard", description="Admin Dashboard")
        db_session.add(feat)
    plan = Plan(name="Dashboard Plan", display_order=1)
    db_session.add_all([sub, plan])
    await db_session.flush()

    # Note: Plan feature NOT attached yet for testing 402 FEATURE_NOT_IN_PLAN
    tenant_db_rec = TenantDatabase(
        organization_id=org.id,
        db_server="localhost",
        db_name=f"dash_gate_{org.id}",
        provisioning_status=ProvisioningStatus.READY,
    )
    db_session.add(tenant_db_rec)
    await db_session.commit()

    tenant_sess = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_sess:
        engine = tenant_sess.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(tenant_sess)
        desig_no_perm = Designation(title="No Perm Role", level=1, is_system=False)
        desig_with_perm = Designation(title="Dash Role", level=2, is_system=False)
        tenant_sess.add_all([desig_no_perm, desig_with_perm])
        await tenant_sess.flush()

        tenant_sess.add(
            DesignationPermission(
                designation_id=desig_with_perm.id,
                permission_key="view_call_logs",
                scope=PermissionScope.ALL,
            )
        )

        user_no_perm = User(
            full_name="User No Perm",
            email="noperm@dashgate.com",
            status=TenantUserStatus.ACTIVE,
            designation_id=desig_no_perm.id,
            plan_id=plan.id,
        )
        user_with_perm = User(
            full_name="User With Perm",
            email="withperm@dashgate.com",
            status=TenantUserStatus.ACTIVE,
            designation_id=desig_with_perm.id,
            plan_id=plan.id,
        )
        tenant_sess.add_all([user_no_perm, user_with_perm])
        await tenant_sess.commit()
        u_noperm_id = user_no_perm.id
        u_withperm_id = user_with_perm.id

    token_noperm = create_access_token(data={"sub": str(u_noperm_id), "tenant_id": org.id, "org_code": org.org_code})
    token_withperm = create_access_token(data={"sub": str(u_withperm_id), "tenant_id": org.id, "org_code": org.org_code})

    # Test 1: User without view_call_logs permission gets 403 PERMISSION_DENIED
    res = await client.get("/admin/dashboard/summary?from=2026-10-01&to=2026-10-05", headers={"Authorization": f"Bearer {token_noperm}"})
    assert res.status_code == 403
    assert res.json()["code"] == "PERMISSION_DENIED"

    # Test 2: User with permission but org missing feature gets 402 FEATURE_NOT_IN_PLAN
    res2 = await client.get("/admin/dashboard/summary?from=2026-10-01&to=2026-10-05", headers={"Authorization": f"Bearer {token_withperm}"})
    assert res2.status_code == 402
    assert res2.json()["code"] == "FEATURE_NOT_IN_PLAN"

    # Attach feature to plan
    db_session.add(PlanFeature(plan_id=plan.id, feature_key="admin_dashboard"))
    await db_session.commit()

    from app.modules.payment_flow.service import clear_org_features_cache
    clear_org_features_cache(org.id)

    # Test 3: Now user with permission gets 200 OK
    res3 = await client.get("/admin/dashboard/summary?from=2026-10-01&to=2026-10-05", headers={"Authorization": f"Bearer {token_withperm}"})
    assert res3.status_code == 200

    # Test 4: Inactive org status gets 402 SUBSCRIPTION_INACTIVE
    sub.status = SubscriptionStatus.EXPIRED
    sub.period_end = datetime.now(timezone.utc) - timedelta(days=10)  # past grace
    await db_session.commit()

    # Clear cached subscription state
    from app.modules.payment_flow.service import clear_subscription_state_cache
    clear_subscription_state_cache(org.id)

    res4 = await client.get("/admin/dashboard/summary?from=2026-10-01&to=2026-10-05", headers={"Authorization": f"Bearer {token_withperm}"})
    assert res4.status_code == 402
    assert res4.json()["code"] == "SUBSCRIPTION_INACTIVE"

    from sqlalchemy import delete
    await db_session.execute(delete(PlanFeature).where(PlanFeature.plan_id == plan.id))
    await db_session.execute(delete(Plan).where(Plan.id == plan.id))
    await db_session.commit()


@pytest.mark.asyncio
async def test_dashboard_calculations_and_recovery(client: AsyncClient, db_session):
    # 1. Org & Active Plan
    org = Organization(
        org_name="Dash Calc Org",
        org_code="DASHCALC",
        gst_number="27AAACS1234A1Z4",
        status=OrganizationStatus.ACTIVE,
        registration_request_id=904,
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
    plan = Plan(name="Calc Plan", display_order=1)
    db_session.add_all([sub, plan])
    await db_session.flush()
    db_session.add(PlanFeature(plan_id=plan.id, feature_key="admin_dashboard"))

    tenant_db_rec = TenantDatabase(
        organization_id=org.id,
        db_server="localhost",
        db_name=f"dash_calc_{org.id}",
        provisioning_status=ProvisioningStatus.READY,
    )
    db_session.add(tenant_db_rec)
    await db_session.commit()

    # 2. Setup Calls in Tenant DB
    tenant_sess = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_sess:
        engine = tenant_sess.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(tenant_sess)
        desig = Designation(title="Admin", level=1, is_system=True)
        tenant_sess.add(desig)
        await tenant_sess.flush()

        agent1 = User(full_name="Agent One", email="agent1@calc.com", status=TenantUserStatus.ACTIVE, designation_id=desig.id, plan_id=plan.id)
        agent2 = User(full_name="Agent Two", email="agent2@calc.com", status=TenantUserStatus.ACTIVE, designation_id=desig.id, plan_id=plan.id)
        tenant_sess.add_all([agent1, agent2])
        await tenant_sess.flush()

        tz_ist = zoneinfo.ZoneInfo("Asia/Kolkata")
        # 2026-10-01 23:30:00 IST -> UTC 2026-10-01 18:00:00 UTC
        call1_ts = datetime(2026, 10, 1, 23, 30, tzinfo=tz_ist).astimezone(timezone.utc)
        # 2026-10-02 10:00:00 IST
        call2_ts = datetime(2026, 10, 2, 10, 0, tzinfo=tz_ist).astimezone(timezone.utc)
        # 2026-10-02 11:00:00 IST (recovery call for call2)
        call3_ts = datetime(2026, 10, 2, 11, 0, tzinfo=tz_ist).astimezone(timezone.utc)

        c1 = CallLog(
            user_id=agent1.id,
            system_call_id="call_sys_1",
            phone_number="+919876543210",
            direction="outgoing",
            status="completed",
            duration_seconds=120,
            call_timestamp=call1_ts,
        )
        c2 = CallLog(
            user_id=agent1.id,
            system_call_id="call_sys_2",
            phone_number="+919876543211",
            direction="incoming",
            status="missed",
            duration_seconds=0,
            call_timestamp=call2_ts,
        )
        c3 = CallLog(
            user_id=agent2.id,  # Agent two recovers agent one's missed call!
            system_call_id="call_sys_3",
            phone_number="+919876543211",
            direction="outgoing",
            status="completed",
            duration_seconds=60,
            call_timestamp=call3_ts,
        )
        tenant_sess.add_all([c1, c2, c3])
        await tenant_sess.commit()
        agent1_id = agent1.id

    token = create_access_token(data={"sub": str(agent1_id), "tenant_id": org.id, "org_code": org.org_code})

    # Summary Test
    res = await client.get("/admin/dashboard/summary?from=2026-10-01&to=2026-10-02", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.json()

    # Total calls = 3, answered = 2, missed = 1
    assert data["totals"]["total_calls"] == 3
    assert data["totals"]["answered_calls"] == 2
    assert data["totals"]["missed_calls"] == 1
    assert data["totals"]["talk_time_seconds"] == 180
    # avg_duration_seconds = round(180 / 3) = 60
    assert data["totals"]["avg_duration_seconds"] == 60
    assert data["totals"]["active_agents"] == 2
    assert data["totals"]["responded_calls"] == 1
    assert data["totals"]["unresponded_calls"] == 0
    assert data["rates"]["response_rate_pct"] == 100.0
    assert data["series"]["responded_calls"] == [0, 1]
    assert data["series"]["unresponded_calls"] == [0, 0]

    # Ratio Recovery Test
    res_rec = await client.get("/admin/dashboard/ratio-recovery?from=2026-10-01&to=2026-10-02", headers={"Authorization": f"Bearer {token}"})
    assert res_rec.status_code == 200
    rec_data = res_rec.json()
    assert rec_data["recovery"]["missed_total"] == 1
    assert rec_data["recovery"]["recovered"] == 1
    assert rec_data["recovery"]["unrecovered"] == 0

    # Range > 92 days Validation Test
    res_err = await client.get("/admin/dashboard/summary?from=2026-01-01&to=2026-06-01", headers={"Authorization": f"Bearer {token}"})
    assert res_err.status_code == 400
    assert res_err.json()["code"] == "VALIDATION_ERROR"

    from sqlalchemy import delete
    await db_session.execute(delete(PlanFeature).where(PlanFeature.plan_id == plan.id))
    await db_session.execute(delete(Plan).where(Plan.id == plan.id))
    await db_session.commit()


@pytest.mark.asyncio
async def test_dashboard_employee_registry(client: AsyncClient, db_session):
    # 1. Org Setup
    org = Organization(
        org_name="Registry Org",
        org_code="REGORG",
        gst_number="27AAACS1234A1Z4",
        status=OrganizationStatus.ACTIVE,
        registration_request_id=905,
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
    plan = Plan(name="Registry Plan", display_order=1)
    db_session.add_all([sub, plan])
    await db_session.flush()
    db_session.add(PlanFeature(plan_id=plan.id, feature_key="admin_dashboard"))

    tenant_db_rec = TenantDatabase(
        organization_id=org.id,
        db_server="localhost",
        db_name=f"dash_reg_{org.id}",
        provisioning_status=ProvisioningStatus.READY,
    )
    db_session.add(tenant_db_rec)
    await db_session.commit()

    tenant_sess = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_sess:
        engine = tenant_sess.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(tenant_sess)
        desig = Designation(title="Admin", level=1, is_system=True)
        tenant_sess.add(desig)
        await tenant_sess.flush()

        admin_user = User(
            full_name="Alice Admin",
            email="alice@reg.com",
            phone="+919800000001",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
            plan_id=plan.id,
        )
        emp1 = User(
            full_name="Bob Employee",
            email="bob@reg.com",
            phone="+919800000002",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
            plan_id=plan.id,
        )
        emp2 = User(
            full_name="Charlie Employee",
            email="charlie@reg.com",
            phone="+919800000003",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
            plan_id=plan.id,
        )
        tenant_sess.add_all([admin_user, emp1, emp2])
        await tenant_sess.flush()

        # Wire manager
        emp1.reports_to_user_id = admin_user.id
        emp2.reports_to_user_id = admin_user.id

        tz_ist = zoneinfo.ZoneInfo("Asia/Kolkata")
        call_time = datetime(2026, 10, 1, 14, 0, tzinfo=tz_ist).astimezone(timezone.utc)

        # Bob has 1 completed call (100s) and 1 missed incoming call
        c1 = CallLog(
            user_id=emp1.id,
            system_call_id="call_bob_1",
            phone_number="+919111111111",
            direction="outgoing",
            status="completed",
            duration_seconds=100,
            call_timestamp=call_time,
        )
        c2 = CallLog(
            user_id=emp1.id,
            system_call_id="call_bob_2",
            phone_number="+919111111112",
            direction="incoming",
            status="missed",
            duration_seconds=0,
            call_timestamp=call_time,
        )
        # Charlie has 1 completed incoming call (60s)
        c3 = CallLog(
            user_id=emp2.id,
            system_call_id="call_charlie_1",
            phone_number="+919222222222",
            direction="incoming",
            status="completed",
            duration_seconds=60,
            call_timestamp=call_time,
        )
        tenant_sess.add_all([c1, c2, c3])
        await tenant_sess.commit()
        admin_id = admin_user.id

    token = create_access_token(data={"sub": str(admin_id), "tenant_id": org.id, "org_code": org.org_code})

    # Test 1: Full tabular list with default sorting and metrics
    res = await client.get("/admin/dashboard/employee-registry?from=2026-10-01&to=2026-10-02", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.json()

    assert data["summary"]["total_employees"] == 3
    assert data["summary"]["total_calls"] == 3
    assert data["summary"]["answered_calls"] == 2
    assert data["summary"]["missed_calls"] == 1
    assert data["summary"]["total_talk_time_seconds"] == 160
    assert len(data["items"]) == 3

    # Bob should be first with total_calls=2 (default sort is total_calls desc)
    bob_item = next(i for i in data["items"] if i["full_name"] == "Bob Employee")
    assert bob_item["total_calls"] == 2
    assert bob_item["answered_calls"] == 1
    assert bob_item["missed_calls"] == 1
    assert bob_item["total_talk_time_seconds"] == 100
    assert bob_item["manager_name"] == "Alice Admin"
    assert bob_item["role"] == "employee"

    # Alice has 0 calls in period, but shows up in the tabular registry with 0s
    alice_item = next(i for i in data["items"] if i["full_name"] == "Alice Admin")
    assert alice_item["total_calls"] == 0
    assert alice_item["answered_calls"] == 0
    assert alice_item["role"] == "admin"

    # Test 2: Role filter (role=employee)
    res_role = await client.get("/admin/dashboard/employee-registry?from=2026-10-01&to=2026-10-02&role=employee", headers={"Authorization": f"Bearer {token}"})
    assert res_role.status_code == 200
    data_role = res_role.json()
    assert data_role["pagination"]["total_records"] == 2
    assert all(i["role"] == "employee" for i in data_role["items"])

    # Test 3: Search bar filter (search=Charlie)
    res_search = await client.get("/admin/dashboard/employee-registry?from=2026-10-01&to=2026-10-02&search=charlie", headers={"Authorization": f"Bearer {token}"})
    assert res_search.status_code == 200
    data_search = res_search.json()
    assert data_search["pagination"]["total_records"] == 1
    assert data_search["items"][0]["full_name"] == "Charlie Employee"

    # Test 4: Pagination
    res_page = await client.get("/admin/dashboard/employee-registry?from=2026-10-01&to=2026-10-02&page=1&page_size=2", headers={"Authorization": f"Bearer {token}"})
    assert res_page.status_code == 200
    data_page = res_page.json()
    assert data_page["pagination"]["total_records"] == 3
    assert data_page["pagination"]["total_pages"] == 2
    assert len(data_page["items"]) == 2

    # Test 5: Autodialer Analytics endpoint
    res_auto = await client.get("/admin/dashboard/autodialer?from=2026-10-01&to=2026-10-07", headers={"Authorization": f"Bearer {token}"})
    assert res_auto.status_code == 200
    data_auto = res_auto.json()
    assert "range" in data_auto
    assert data_auto["range"]["from"] == "2026-10-01"
    assert data_auto["range"]["to"] == "2026-10-07"
    assert data_auto["range"]["days"] == 7
    assert "cards" in data_auto
    assert "graphs" in data_auto
    assert "daily_trend" in data_auto["graphs"]
    assert "dispositions_breakdown" in data_auto["graphs"]
    assert "telecom_drop_reasons" in data_auto["graphs"]
    assert "best_time_to_call" in data_auto["graphs"]
    assert "agents" in data_auto
    assert isinstance(data_auto["agents"], list)

    # Test 6: Autodialer Agent Performance Tabular endpoint
    res_agents = await client.get("/admin/dashboard/autodialer/agents?from=2026-10-01&to=2026-10-07", headers={"Authorization": f"Bearer {token}"})
    assert res_agents.status_code == 200
    data_agents = res_agents.json()
    assert "range" in data_agents
    assert "summary" in data_agents
    assert "pagination" in data_agents
    assert "items" in data_agents
    assert data_agents["pagination"]["total_records"] == 3

    # Clean up master db records
    from sqlalchemy import delete
    await db_session.execute(delete(PlanFeature).where(PlanFeature.plan_id == plan.id))
    await db_session.execute(delete(Plan).where(Plan.id == plan.id))
    await db_session.commit()



@pytest.mark.asyncio
async def test_dashboard_summary_responded_and_unresponded_without_24h_limit(client: AsyncClient, db_session):
    # 1. Org & Active Plan
    org = Organization(
        org_name="Dash Resp Org",
        org_code="DASHRESP",
        gst_number="27AAACS1234A1Z9",
        status=OrganizationStatus.ACTIVE,
        registration_request_id=909,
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
    plan = Plan(name="Resp Plan", display_order=2)
    db_session.add_all([sub, plan])
    await db_session.flush()
    db_session.add(PlanFeature(plan_id=plan.id, feature_key="admin_dashboard"))

    tenant_db_rec = TenantDatabase(
        organization_id=org.id,
        db_server="localhost",
        db_name=f"dash_resp_{org.id}",
        provisioning_status=ProvisioningStatus.READY,
    )
    db_session.add(tenant_db_rec)
    await db_session.commit()

    # 2. Setup Calls in Tenant DB
    tenant_sess = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_sess:
        engine = tenant_sess.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(tenant_sess)
        desig = Designation(title="Admin", level=1, is_system=True)
        tenant_sess.add(desig)
        await tenant_sess.flush()

        agent = User(full_name="Agent Resp", email="agent@resp.com", status=TenantUserStatus.ACTIVE, designation_id=desig.id, plan_id=plan.id)
        tenant_sess.add(agent)
        await tenant_sess.flush()

        tz_ist = zoneinfo.ZoneInfo("Asia/Kolkata")
        # Oct 1 calls
        t_prior = datetime(2026, 10, 1, 10, 0, tzinfo=tz_ist).astimezone(timezone.utc)
        t_missed1 = datetime(2026, 10, 1, 11, 0, tzinfo=tz_ist).astimezone(timezone.utc)
        t_missed2 = datetime(2026, 10, 1, 12, 0, tzinfo=tz_ist).astimezone(timezone.utc)
        # Oct 2 calls
        t_missed3 = datetime(2026, 10, 2, 10, 0, tzinfo=tz_ist).astimezone(timezone.utc)
        t_answered3 = datetime(2026, 10, 2, 10, 30, tzinfo=tz_ist).astimezone(timezone.utc)
        t_missed4 = datetime(2026, 10, 2, 14, 0, tzinfo=tz_ist).astimezone(timezone.utc)
        # Oct 5 callback (4 days later -> beyond 24 hours!)
        t_callback2 = datetime(2026, 10, 5, 16, 0, tzinfo=tz_ist).astimezone(timezone.utc)

        # Call 0: Outgoing prior to missed call 1 (should NOT respond to missed call 1)
        c0 = CallLog(
            user_id=agent.id, system_call_id="call_0", phone_number="+919999999901",
            direction="outgoing", status="completed", duration_seconds=60, call_timestamp=t_prior
        )
        # Call 1: Missed (never called back after 11:00 AM -> UNRESPONDED)
        c1 = CallLog(
            user_id=agent.id, system_call_id="call_1", phone_number="+919999999901",
            direction="incoming", status="missed", duration_seconds=0, call_timestamp=t_missed1
        )
        # Call 2: Missed (called back 4 days later on Oct 5 -> RESPONDED without 24h limit)
        c2 = CallLog(
            user_id=agent.id, system_call_id="call_2", phone_number="+919999999902",
            direction="incoming", status="missed", duration_seconds=0, call_timestamp=t_missed2
        )
        # Callback for Call 2 on Oct 5
        c2_cb = CallLog(
            user_id=agent.id, system_call_id="call_2_cb", phone_number="+919999999902",
            direction="outgoing", status="completed", duration_seconds=90, call_timestamp=t_callback2
        )
        # Call 3: Missed on Oct 2 (customer called back and answered at 10:30 AM -> RESPONDED)
        c3 = CallLog(
            user_id=agent.id, system_call_id="call_3", phone_number="+919999999903",
            direction="incoming", status="missed", duration_seconds=0, call_timestamp=t_missed3
        )
        c3_ans = CallLog(
            user_id=agent.id, system_call_id="call_3_ans", phone_number="+919999999903",
            direction="incoming", status="completed", duration_seconds=120, call_timestamp=t_answered3
        )
        # Call 4: Missed on Oct 2 (never called back -> UNRESPONDED)
        c4 = CallLog(
            user_id=agent.id, system_call_id="call_4", phone_number="+919999999904",
            direction="incoming", status="missed", duration_seconds=0, call_timestamp=t_missed4
        )

        tenant_sess.add_all([c0, c1, c2, c2_cb, c3, c3_ans, c4])
        await tenant_sess.commit()
        agent_id = agent.id

    token = create_access_token(data={"sub": str(agent_id), "tenant_id": org.id, "org_code": org.org_code})

    res = await client.get("/admin/dashboard/summary?from=2026-10-01&to=2026-10-05", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.json()

    # Totals verification
    assert data["totals"]["total_calls"] == 7
    assert data["totals"]["missed_calls"] == 4
    assert data["totals"]["responded_calls"] == 2
    assert data["totals"]["unresponded_calls"] == 2
    assert data["rates"]["response_rate_pct"] == 50.0

    # Series daily verification across 5 days (Oct 1 to Oct 5)
    assert data["series"]["dates"] == ["2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04", "2026-10-05"]
    assert data["series"]["missed_calls"] == [2, 2, 0, 0, 0]
    assert data["series"]["responded_calls"] == [1, 1, 0, 0, 0]
    assert data["series"]["unresponded_calls"] == [1, 1, 0, 0, 0]

    # Clean up master db records
    from sqlalchemy import delete
    await db_session.execute(delete(PlanFeature).where(PlanFeature.plan_id == plan.id))
    await db_session.execute(delete(Plan).where(Plan.id == plan.id))
    await db_session.commit()
