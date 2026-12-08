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
    DialerSessionEvent,
    DialerCallLog,
    Lead,
    CallCategory,
    SessionStatus,
)
from app.core.database import tenant_db_manager


@pytest.mark.asyncio
async def test_autodialer_dashboard_only_includes_autodialer_data(client: AsyncClient, db_session):
    # 1. Setup Organization & Subscription & Plan
    org = Organization(
        org_name="Isolation Test Org",
        org_code="ISOLATE_ORG",
        gst_number="27AAACS9999A1Z1",
        status=OrganizationStatus.ACTIVE,
        registration_request_id=9901,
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
    ad_feat_res = await db_session.execute(select(Feature).where(Feature.key == "auto_dialer"))
    ad_feat = ad_feat_res.scalar_one_or_none()
    if not ad_feat:
        ad_feat = Feature(key="auto_dialer", description="Auto Dialer")
        db_session.add(ad_feat)
    plan = Plan(name="Isolation Plan", display_order=1)
    db_session.add_all([sub, plan])
    await db_session.flush()
    db_session.add(PlanFeature(plan_id=plan.id, feature_key="admin_dashboard"))
    db_session.add(PlanFeature(plan_id=plan.id, feature_key="auto_dialer"))

    tenant_db_rec = TenantDatabase(
        organization_id=org.id,
        db_server="localhost",
        db_name=f"isolate_{org.id}",
        provisioning_status=ProvisioningStatus.READY,
    )
    db_session.add(tenant_db_rec)
    await db_session.commit()

    from app.modules.payment_flow.service import clear_org_features_cache
    clear_org_features_cache(org.id)

    # 2. Setup Tenant DB
    from app.core.database import TenantBase
    tenant_sessionmaker = tenant_db_manager.get_tenant_sessionmaker("localhost", f"isolate_{org.id}")
    async with tenant_sessionmaker() as t_session:
        engine = t_session.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(t_session)

        desig = Designation(title="Admin", level=1)
        t_session.add(desig)
        await t_session.flush()

        perm = DesignationPermission(
            designation_id=desig.id,
            permission_key="view_call_logs",
            scope=PermissionScope.ALL,
        )
        t_session.add(perm)

        admin_user = User(
            full_name="Admin User",
            email="admin@isolate.com",
            phone="+919876543210",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id,
            plan_id=plan.id,
        )
        t_session.add(admin_user)
        await t_session.flush()

        today = date.today()

        # Create 3 Campaigns:
        # 1) Auto-Dialer Active Campaign
        camp_auto = Campaign(
            name="Valid AutoDialer Camp",
            campaign_type=CampaignType.AUTODIALER.value,
            status=CampaignStatus.ONGOING.value,
            created_by=admin_user.id,
            start_date=today - timedelta(days=2),
            end_date=today + timedelta(days=5),
        )
        # 2) General / Manual Campaign
        camp_general = Campaign(
            name="Manual General Camp",
            campaign_type=CampaignType.GENERAL.value,
            status=CampaignStatus.ONGOING.value,
            created_by=admin_user.id,
            start_date=today - timedelta(days=2),
            end_date=today + timedelta(days=5),
        )
        # 3) Deleted Auto-Dialer Campaign
        camp_deleted = Campaign(
            name="Deleted AutoDialer Camp",
            campaign_type=CampaignType.AUTODIALER.value,
            status=CampaignStatus.DELETED.value,
            created_by=admin_user.id,
            deleted_at=datetime.now(timezone.utc),
            start_date=today - timedelta(days=10),
            end_date=today - timedelta(days=1),
        )
        t_session.add_all([camp_auto, camp_general, camp_deleted])
        await t_session.flush()

        # Leads:
        # Lead in autodialer campaign
        lead_auto = Lead(
            campaign_id=camp_auto.id,
            assigned_user_id=admin_user.id,
            first_name="Auto",
            last_name="Lead",
            phone="+919111111111",
            status="assigned",
        )
        # Lead in general campaign
        lead_general = Lead(
            campaign_id=camp_general.id,
            assigned_user_id=admin_user.id,
            first_name="Manual",
            last_name="Lead",
            phone="+919222222222",
            status="assigned",
        )
        # Lead in deleted campaign
        lead_deleted = Lead(
            campaign_id=camp_deleted.id,
            assigned_user_id=admin_user.id,
            first_name="Deleted",
            last_name="Lead",
            phone="+919333333333",
            status="assigned",
        )
        t_session.add_all([lead_auto, lead_general, lead_deleted])
        await t_session.flush()

        # Session for autodialer campaign
        sess_auto = DialerSession(
            campaign_id=camp_auto.id,
            user_id=admin_user.id,
            status=SessionStatus.COMPLETED.value,
            started_at=datetime.now(timezone.utc) - timedelta(hours=2),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
            total_paused_seconds=60,
            pause_count=1,
            pause_reason="Lunch Break",
        )
        # Session for deleted autodialer campaign (must be excluded everywhere!)
        sess_deleted = DialerSession(
            campaign_id=camp_deleted.id,
            user_id=admin_user.id,
            status=SessionStatus.TERMINATED.value,
            started_at=datetime.now(timezone.utc) - timedelta(hours=2),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
            total_paused_seconds=3600,
            pause_count=2,
            pause_reason="Campaign deleted by admin",
        )
        t_session.add_all([sess_auto, sess_deleted])
        await t_session.flush()

        # Pause event on deleted session (must be excluded!)
        ev_deleted = DialerSessionEvent(
            session_id=sess_deleted.id,
            user_id=admin_user.id,
            event="session_paused",
            timestamp=datetime.now(timezone.utc) - timedelta(hours=1),
            duration_seconds=3600,
            reason="Campaign deleted by admin",
        )
        t_session.add(ev_deleted)

        # Calls:
        # 1. Valid autodialer call under sess_auto
        call_auto = DialerCallLog(
            session_id=sess_auto.id,
            lead_id=lead_auto.id,
            user_id=admin_user.id,
            call_category=CallCategory.CONNECTED.value,
            duration_seconds=120,
            disposition="interested",
            lead_status_after="call_done",
            created_at=datetime.now(timezone.utc) - timedelta(hours=1),
        )
        # 2. Manual call (session_id=None, under general lead)
        call_manual = DialerCallLog(
            session_id=None,
            lead_id=lead_general.id,
            user_id=admin_user.id,
            call_category=CallCategory.CONNECTED.value,
            duration_seconds=300,
            disposition="converted",
            lead_status_after="call_done",
            created_at=datetime.now(timezone.utc) - timedelta(hours=1),
        )
        # 3. Call under deleted autodialer campaign (must be excluded everywhere!)
        call_deleted = DialerCallLog(
            session_id=sess_deleted.id,
            lead_id=lead_deleted.id,
            user_id=admin_user.id,
            call_category=CallCategory.NOT_CONNECTED.value,
            call_sub_reason="busy",
            duration_seconds=0,
            lead_status_after="retry_pending",
            created_at=datetime.now(timezone.utc) - timedelta(hours=1),
        )
        t_session.add_all([call_auto, call_manual, call_deleted])
        await t_session.commit()

    # 3. Call GET /admin/dashboard/autodialer
    token = create_access_token(
        data={
            "sub": str(admin_user.id),
            "tenant_id": org.id,
            "org_code": org.org_code,
        }
    )

    from_str = (today - timedelta(days=3)).isoformat()
    to_str = (today + timedelta(days=3)).isoformat()

    res = await client.get(
        f"/admin/dashboard/autodialer?from={from_str}&to={to_str}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 200, res.text
    data = res.json()

    # Verify Available Campaigns:
    # ONLY Valid AutoDialer Camp must appear!
    camp_names = [c["name"] for c in data["available_campaigns"]]
    assert "Valid AutoDialer Camp" in camp_names
    assert "Manual General Camp" not in camp_names, "General campaign should NOT be in autodialer campaigns dropdown"
    assert "Deleted AutoDialer Camp" not in camp_names, "Deleted campaign should NOT be in autodialer campaigns dropdown"
    assert len(data["available_campaigns"]) == 1

    # Verify Metrics:
    # Only the autodialer call must be counted (total_calls = 1, NOT 2)
    cards = data["cards"]
    assert cards["total_calls"] == 1, f"Expected 1 total autodialer call, got {cards['total_calls']}"
    assert cards["connected_calls"] == 1
    assert cards["total_talk_time_seconds"] == 120, f"Expected 120s, got {cards['total_talk_time_seconds']}"

    # Verify Leads:
    # Only autodialer leads must be counted (leads_total = 1, NOT 3)
    assert cards["leads_total"] == 1, f"Expected 1 autodialer lead, got {cards['leads_total']}"

    # ------------------------------------------------------------------
    # 4. Verify Tab 1: Overview Report (/admin/calling-analytics/autodialer/report)
    # ------------------------------------------------------------------
    res_ov = await client.get(
        f"/admin/calling-analytics/autodialer/report?from={from_str}&to={to_str}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res_ov.status_code == 200, res_ov.text
    ov = res_ov.json()
    assert ov["cards"]["total_call_attempts"]["value"] == 1
    assert ov["cards"]["connected_calls"]["value"] == 1
    assert ov["cards"]["unsuccessful_calls"]["value"] == 0
    assert ov["cards"]["total_paused_time"]["value"] == 60
    assert [c["campaign_name"] for c in ov["top_campaigns"]] == ["Valid AutoDialer Camp"]
    assert [s["campaign_name"] for s in ov["recent_sessions"]] == ["Valid AutoDialer Camp"]
    assert [c["name"] for c in ov["filters"]["available_campaigns"]] == ["Valid AutoDialer Camp"]

    # ------------------------------------------------------------------
    # 5. Verify Tab 2: Warrior Performance (/admin/calling-analytics/autodialer/warrior-performance)
    # ------------------------------------------------------------------
    res_wp = await client.get(
        f"/admin/calling-analytics/autodialer/warrior-performance?from={from_str}&to={to_str}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res_wp.status_code == 200, res_wp.text
    wp = res_wp.json()
    assert wp["cards"]["total_call_attempts"]["value"] == 1
    assert wp["cards"]["connected_calls"]["value"] == 1
    assert wp["cards"]["unsuccessful_calls"]["value"] == 0
    assert wp["cards"]["total_paused_time"]["value"] == 60
    assert wp["table"]["items"][0]["assigned_leads"] == 1
    assert wp["table"]["items"][0]["campaigns_count"] == 1
    assert [c["name"] for c in wp["filters"]["available_campaigns"]] == ["Valid AutoDialer Camp"]

    # ------------------------------------------------------------------
    # 6. Verify Tab 3: Sessions & Pauses (/admin/calling-analytics/autodialer/sessions-pauses)
    # ------------------------------------------------------------------
    res_sp = await client.get(
        f"/admin/calling-analytics/autodialer/sessions-pauses?from={from_str}&to={to_str}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res_sp.status_code == 200, res_sp.text
    sp = res_sp.json()
    assert sp["cards"]["total_sessions"]["value"] == 1
    assert sp["cards"]["total_paused_time"]["value"] == 60
    assert [it["campaign"]["name"] for it in sp["table"]["items"]] == ["Valid AutoDialer Camp"]
    pause_reasons = [r["reason"] for r in sp["visualizations"]["pause_reason_distribution"]["items"]]
    assert "Campaign deleted by admin" not in pause_reasons
    assert [c["name"] for c in sp["filters"]["available_campaigns"]] == ["Valid AutoDialer Camp"]

    # ------------------------------------------------------------------
    # 7. Verify Tab 4: Lead Outcomes (/admin/calling-analytics/autodialer/lead-outcomes)
    # ------------------------------------------------------------------
    res_lo = await client.get(
        f"/admin/calling-analytics/autodialer/lead-outcomes?from={from_str}&to={to_str}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res_lo.status_code == 200, res_lo.text
    lo = res_lo.json()
    assert lo["cards"]["total_call_attempts"]["value"] == 1
    assert lo["cards"]["connected_calls"]["value"] == 1
    assert lo["cards"]["unsuccessful_calls"]["value"] == 0
    assert lo["cards"]["leads_pending"]["value"] == 1
    assert [it["campaign"]["name"] for it in lo["table"]["items"]] == ["Valid AutoDialer Camp"]
    assert [c["name"] for c in lo["filters"]["available_campaigns"]] == ["Valid AutoDialer Camp"]

    # Cleanup master db
    from sqlalchemy import delete
    await db_session.execute(delete(PlanFeature).where(PlanFeature.plan_id == plan.id))
    await db_session.execute(delete(Plan).where(Plan.id == plan.id))
    await db_session.commit()
