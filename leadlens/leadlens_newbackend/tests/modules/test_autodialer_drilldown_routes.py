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
from app.modules.autodialer.models import (
    Campaign,
    CampaignType,
    CampaignStatus,
    DialerSession,
    DialerCallLog,
    Lead,
    CallCategory,
    SessionStatus,
)
from app.core.database import tenant_db_manager, TenantBase


@pytest.mark.asyncio
async def test_autodialer_drilldown_routes(client: AsyncClient, db_session):
    # 1. Master DB Setup
    org = Organization(
        org_name="Autodialer Drilldown Org",
        org_code="AUTO_DRILL_ORG",
        gst_number="27AAACS1234A1Z2",
        status=OrganizationStatus.ACTIVE,
        registration_request_id=9903,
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

    plan = Plan(name="Autodialer Drill Plan", display_order=1)
    db_session.add_all([sub, plan])
    await db_session.flush()
    db_session.add(PlanFeature(plan_id=plan.id, feature_key="admin_dashboard"))

    tenant_db_rec = TenantDatabase(
        organization_id=org.id,
        db_server="localhost",
        db_name=f"autodrill_{org.id}",
        provisioning_status=ProvisioningStatus.READY,
    )
    db_session.add(tenant_db_rec)
    await db_session.commit()

    from app.modules.payment_flow.service import clear_org_features_cache
    clear_org_features_cache(org.id)

    # 2. Setup Tenant DB
    tenant_sessionmaker = tenant_db_manager.get_tenant_sessionmaker("localhost", f"autodrill_{org.id}")
    async with tenant_sessionmaker() as t_session:
        engine = t_session.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(t_session)

        desig = Designation(title="Telecaller", level=1)
        t_session.add(desig)
        await t_session.flush()

        perm = DesignationPermission(
            designation_id=desig.id,
            permission_key="view_call_logs",
            scope=PermissionScope.ALL,
        )
        t_session.add(perm)

        # Users:
        # Admin / Super Admin
        admin_user = User(
            full_name="PArdeshi Akhilesh",
            email="akhilesh@shoption.com",
            phone="+919284980123",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
            plan_id=plan.id,
            password_hash="hashed",
        )
        # Warrior 2 (Active with calls)
        warrior2 = User(
            full_name="Piyush Sharma",
            email="piyush@shoption.com",
            phone="+919797224694",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
            plan_id=plan.id,
            password_hash="hashed",
        )
        # Warrior 3 (Idle, no calls)
        warrior3 = User(
            full_name="Rahul Verma",
            email="rahul@shoption.com",
            phone="+919876543299",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
            plan_id=plan.id,
            password_hash="hashed",
        )
        t_session.add_all([admin_user, warrior2, warrior3])
        await t_session.flush()

        now = datetime.now(timezone.utc)
        today = date.today()

        # Campaigns:
        # 1. Valid autodialer campaign
        camp_auto = Campaign(
            name="Alpha Outbound Dialer",
            campaign_type=CampaignType.AUTODIALER.value,
            status=CampaignStatus.ONGOING.value,
            created_by=admin_user.id,
            start_date=today - timedelta(days=2),
            end_date=today + timedelta(days=5),
        )
        # 2. General campaign (must NOT show in autodialer drilldowns)
        camp_manual = Campaign(
            name="Manual Followup Campaign",
            campaign_type=CampaignType.GENERAL.value,
            status=CampaignStatus.ONGOING.value,
            created_by=admin_user.id,
            start_date=today - timedelta(days=2),
            end_date=today + timedelta(days=5),
        )
        t_session.add_all([camp_auto, camp_manual])
        await t_session.flush()

        # Leads for autodialer campaign
        # Assigned to admin_user:
        lead1 = Lead(
            campaign_id=camp_auto.id,
            assigned_user_id=admin_user.id,
            first_name="John",
            last_name="Doe",
            phone="+919800000001",
            status="call_done",
        )
        lead2 = Lead(
            campaign_id=camp_auto.id,
            assigned_user_id=admin_user.id,
            first_name="Jane",
            last_name="Smith",
            phone="+919800000002",
            status="pending",
        )
        lead3 = Lead(
            campaign_id=camp_auto.id,
            assigned_user_id=admin_user.id,
            first_name="Bob",
            last_name="Johnson",
            phone="+919800000003",
            status="retry_pending",
        )
        # Assigned to warrior2:
        lead4 = Lead(
            campaign_id=camp_auto.id,
            assigned_user_id=warrior2.id,
            first_name="Alice",
            last_name="Brown",
            phone="+919800000004",
            status="converted",
        )
        lead5 = Lead(
            campaign_id=camp_auto.id,
            assigned_user_id=warrior2.id,
            first_name="Charlie",
            last_name="Davis",
            phone="+919800000005",
            status="pending",
        )
        # Assigned to warrior3: none

        # Lead for manual campaign (should be ignored)
        lead_manual = Lead(
            campaign_id=camp_manual.id,
            assigned_user_id=admin_user.id,
            first_name="Manual",
            last_name="Lead",
            phone="+919800000099",
            status="pending",
        )
        t_session.add_all([lead1, lead2, lead3, lead4, lead5, lead_manual])
        await t_session.flush()

        # Sessions for autodialer
        sess1 = DialerSession(
            campaign_id=camp_auto.id,
            user_id=admin_user.id,
            status=SessionStatus.COMPLETED.value,
            started_at=now - timedelta(hours=3),
            stopped_at=now - timedelta(hours=1),
            expires_at=now + timedelta(hours=1),
            total_paused_seconds=1800,
        )
        sess2 = DialerSession(
            campaign_id=camp_auto.id,
            user_id=warrior2.id,
            status=SessionStatus.COMPLETED.value,
            started_at=now - timedelta(hours=2),
            stopped_at=now - timedelta(hours=1),
            expires_at=now + timedelta(hours=1),
            total_paused_seconds=0,
        )
        t_session.add_all([sess1, sess2])
        await t_session.flush()

        # Dialer Call Logs
        # Call 1: Connected call by admin_user
        c1 = DialerCallLog(
            session_id=sess1.id,
            lead_id=lead1.id,
            user_id=admin_user.id,
            call_category=CallCategory.CONNECTED.value,
            call_sub_reason="call_done",
            disposition="interested",
            lead_status_after="call_done",
            duration_seconds=150,
            created_at=now - timedelta(hours=2),
        )
        # Call 2: Unsuccessful call (no_answer) by admin_user
        c2 = DialerCallLog(
            session_id=sess1.id,
            lead_id=lead2.id,
            user_id=admin_user.id,
            call_category=CallCategory.NOT_CONNECTED.value,
            call_sub_reason="no_answer",
            disposition="no_answer",
            lead_status_after="retry_pending",
            duration_seconds=0,
            created_at=now - timedelta(hours=2, minutes=10),
        )
        # Call 3: Unsuccessful call with Callback Scheduled by admin_user
        c3 = DialerCallLog(
            session_id=sess1.id,
            lead_id=lead3.id,
            user_id=admin_user.id,
            call_category=CallCategory.NOT_CONNECTED.value,
            call_sub_reason="callback_requested",
            disposition="callback_requested",
            lead_status_after="retry_pending",
            duration_seconds=10,
            callback_requested_at=now + timedelta(days=1),
            created_at=now - timedelta(hours=2, minutes=5),
        )
        # Call 4: Connected call by warrior2
        c4 = DialerCallLog(
            session_id=sess2.id,
            lead_id=lead4.id,
            user_id=warrior2.id,
            call_category=CallCategory.CONNECTED.value,
            call_sub_reason="sale_won",
            disposition="converted",
            lead_status_after="converted",
            duration_seconds=300,
            created_at=now - timedelta(hours=1, minutes=30),
        )
        # Call 5: Manual call (should be ignored by autodialer drilldowns)
        c5_manual = DialerCallLog(
            session_id=None,
            lead_id=lead_manual.id,
            user_id=admin_user.id,
            call_category=CallCategory.CONNECTED.value,
            lead_status_after="call_done",
            duration_seconds=500,
            created_at=now - timedelta(hours=1),
        )
        t_session.add_all([c1, c2, c3, c4, c5_manual])
        await t_session.commit()

        admin_id = admin_user.id
        warrior2_id = warrior2.id

    # 3. Create Auth Token
    token = create_access_token(
        data={
            "sub": str(admin_id),
            "email": "akhilesh@shoption.com",
            "org_id": org.id,
            "organization_id": org.id,
            "org_code": org.org_code,
            "role": "ADMIN",
        }
    )
    headers = {"Authorization": f"Bearer {token}"}
    today_str = date.today().isoformat()
    from_str = (date.today() - timedelta(days=6)).isoformat()

    # ==========================================================================
    # 1. TEST /admin/dashboard/autodialer/drilldown/calls
    # ==========================================================================
    # 1.1 Category: all (should return 4 autodialer calls, manual call ignored)
    res = await client.get(
        "/admin/dashboard/autodialer/drilldown/calls",
        params={"from": from_str, "to": today_str, "category": "all"},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    d = res.json()
    assert d["total_count"] == 4
    assert len(d["items"]) == 4
    assert d["summary"]["total_call_attempts"] == 4
    assert d["summary"]["connected_calls"] == 2
    assert d["summary"]["unsuccessful_calls"] == 2
    assert d["summary"]["callbacks_scheduled"] == 1
    assert d["summary"]["connect_rate_pct"] == 50.0

    # 1.2 Category: connected (should return 2 connected calls)
    res = await client.get(
        "/admin/dashboard/autodialer/drilldown/calls",
        params={"from": from_str, "to": today_str, "category": "connected"},
        headers=headers,
    )
    assert res.status_code == 200
    d = res.json()
    assert d["total_count"] == 2
    assert all(it["call_category"].lower() == "connected" for it in d["items"])

    # 1.3 Category: unsuccessful (should return 2 unsuccessful calls)
    res = await client.get(
        "/admin/dashboard/autodialer/drilldown/calls",
        params={"from": from_str, "to": today_str, "category": "unsuccessful"},
        headers=headers,
    )
    assert res.status_code == 200
    d = res.json()
    assert d["total_count"] == 2
    assert all(it["call_category"].lower() != "connected" for it in d["items"])

    # 1.4 Category: callbacks (should return 1 call)
    res = await client.get(
        "/admin/dashboard/autodialer/drilldown/calls",
        params={"from": from_str, "to": today_str, "category": "callbacks"},
        headers=headers,
    )
    assert res.status_code == 200
    d = res.json()
    assert d["total_count"] == 1
    assert d["items"][0]["disposition"] == "callback_requested"
    assert d["items"][0]["callback_requested_at"] is not None

    # 1.5 Filter by employee_id / user_id
    res = await client.get(
        "/admin/dashboard/autodialer/drilldown/calls",
        params={"from": from_str, "to": today_str, "category": "all", "employee_id": warrior2_id},
        headers=headers,
    )
    assert res.status_code == 200
    d = res.json()
    assert d["total_count"] == 1
    assert d["items"][0]["user_id"] == warrior2_id

    # ==========================================================================
    # 2. TEST /admin/dashboard/autodialer/drilldown/warriors
    # ==========================================================================
    # 2.1 status=active (Active Dialer Users card -> only agents with activity in range)
    res = await client.get(
        "/admin/dashboard/autodialer/drilldown/warriors",
        params={"from": from_str, "to": today_str, "status": "active"},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    d = res.json()
    assert d["summary"]["active_warriors"] == 2
    assert d["summary"]["total_warriors"] == 3
    assert d["summary"]["total_call_attempts"] == 4
    assert d["summary"]["connected_calls"] == 2
    assert d["summary"]["unsuccessful_calls"] == 2
    assert d["pagination"]["total_records"] == 2  # Only 2 active warriors
    assert len(d["items"]) == 2
    warrior_ids = [it["user_id"] for it in d["items"]]
    assert admin_id in warrior_ids
    assert warrior2_id in warrior_ids

    # 2.2 status=all (Total Warriors card -> all warriors)
    res = await client.get(
        "/admin/dashboard/autodialer/drilldown/warriors",
        params={"from": from_str, "to": today_str, "status": "all"},
        headers=headers,
    )
    assert res.status_code == 200
    d = res.json()
    assert d["summary"]["total_warriors"] == 3
    assert d["pagination"]["total_records"] == 3
    assert len(d["items"]) == 3

    # ==========================================================================
    # 3. TEST /admin/dashboard/autodialer/drilldown/leads (OPTION B)
    # ==========================================================================
    # 3.1 category=pending
    res = await client.get(
        "/admin/dashboard/autodialer/drilldown/leads",
        params={"from": from_str, "to": today_str, "category": "pending"},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    d = res.json()
    assert d["category"] == "pending"
    assert d["summary"]["total_agents"] == 3
    # admin_user: lead1(call_done), lead2(pending), lead3(retry_pending) -> assigned: 3, pending: 2
    # warrior2: lead4(converted), lead5(pending) -> assigned: 2, pending: 1, converted: 1
    # total leads assigned across all autodialer campaigns = 5
    # total pending = 2 + 1 = 3
    # total converted = 1
    assert d["summary"]["total_leads_in_pipeline"] == 5
    assert d["summary"]["total_leads_pending"] == 3
    assert d["summary"]["total_leads_converted"] == 1
    assert d["summary"]["overall_conversion_rate_pct"] == 20.0

    # Verify user list
    assert len(d["items"]) == 3
    admin_item = next(it for it in d["items"] if it["user_id"] == admin_id)
    assert admin_item["total_assigned_leads"] == 3
    assert admin_item["pending_leads"] == 1
    assert admin_item["retry_pending_leads"] == 1

    warrior2_item = next(it for it in d["items"] if it["user_id"] == warrior2_id)
    assert warrior2_item["total_assigned_leads"] == 2
    assert warrior2_item["pending_leads"] == 1
    assert warrior2_item["converted_leads"] == 1
    assert warrior2_item["conversion_rate_pct"] == 50.0

    # 3.2 category=converted
    res = await client.get(
        "/admin/dashboard/autodialer/drilldown/leads",
        params={"from": from_str, "to": today_str, "category": "converted"},
        headers=headers,
    )
    assert res.status_code == 200
    d = res.json()
    assert d["category"] == "converted"
    assert d["items"][0]["user_id"] == warrior2_id  # warrior2 has 1 converted lead, sorted first
