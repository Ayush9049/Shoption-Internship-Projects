import pytest
from datetime import datetime, timezone, timedelta
from httpx import AsyncClient
from sqlalchemy import select

from app.core.security import create_access_token
from app.core.database import TenantBase
from app.modules.organizations.models import Organization, OrganizationStatus, ProvisioningStatus, TenantDatabase
from app.modules.payment_flow.models import Subscription, SubscriptionStatus, Payment, PaymentStatus, Plan, Feature, PlanFeature
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.hierarchy.models import Designation, Permission, DesignationPermission, PermissionScope
from app.modules.hierarchy.service import seed_permissions, FIXED_PERMISSIONS
from app.core.database import tenant_db_manager


@pytest.mark.asyncio
async def test_session_password_reset_scoped_token(client: AsyncClient, db_session):
    # Token with scope="password_reset_only"
    token = create_access_token(
        data={"sub": "1", "tenant_id": 1, "org_code": "TESTORG", "scope": "password_reset_only"}
    )
    headers = {"Authorization": f"Bearer {token}"}

    res = await client.get("/admin/session", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data == {"must_change_password": True, "next_step": "change_password"}


@pytest.mark.asyncio
async def test_session_full_flow(client: AsyncClient, db_session):
    # 1. Setup Master DB Organization & Subscription
    org = Organization(
        org_name="Session Test Org",
        org_code="SESSORG1",
        gst_number="27AAACS1234A1Z1",
        status=OrganizationStatus.ACTIVE,
        registration_request_id=901,
    )
    db_session.add(org)
    await db_session.flush()

    sub = Subscription(
        organization_id=org.id,
        status=SubscriptionStatus.ACTIVE,
        period_start=datetime.now(timezone.utc) - timedelta(days=5),
        period_end=datetime.now(timezone.utc) + timedelta(days=25),
    )
    db_session.add(sub)

    # Add plan & feature
    feat_res = await db_session.execute(select(Feature).where(Feature.key == "admin_dashboard"))
    feat = feat_res.scalar_one_or_none()
    if not feat:
        feat = Feature(key="admin_dashboard", description="Admin Dashboard")
        db_session.add(feat)
    plan = Plan(name="Session Gold Plan", display_order=1)
    db_session.add_all([plan])
    await db_session.flush()
    db_session.add(PlanFeature(plan_id=plan.id, feature_key=feat.key))

    # Payment
    pay = Payment(
        organization_id=org.id,
        subscription_id=sub.id,
        amount=1000.0,
        gateway="razorpay",
        status=PaymentStatus.SUCCESS,
        invoice_no="INV-SESS-001",
    )
    db_session.add(pay)

    tenant_db_rec = TenantDatabase(
        organization_id=org.id,
        db_server="localhost",
        db_name=f"sess_test_{org.id}",
        provisioning_status=ProvisioningStatus.READY,
    )
    db_session.add(tenant_db_rec)
    await db_session.commit()

    # 2. Setup Tenant DB
    from app.core.database import TenantBase
    tenant_sess = await tenant_db_manager.get_tenant_session_by_org_id(org.id, db_session)
    async with tenant_sess:
        engine = tenant_sess.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)

        await seed_permissions(tenant_sess)

        # Create system designation
        sys_desig = Designation(title="Super Admin Designation", level=1, is_system=True)
        # Create non-system designation
        user_desig = Designation(title="Sales Manager", level=2, is_system=False)
        tenant_sess.add_all([sys_desig, user_desig])
        await tenant_sess.flush()

        # Add permissions to non-system desig
        tenant_sess.add(
            DesignationPermission(
                designation_id=user_desig.id,
                permission_key="view_call_logs",
                scope=PermissionScope.ALL,
            )
        )
        tenant_sess.add(
            DesignationPermission(
                designation_id=user_desig.id,
                permission_key="view_billing",
                scope=PermissionScope.ALL,
            )
        )

        # Create active user
        user1 = User(
            full_name="Alice Super",
            email="alice@sessorg.io",
            role=UserRole.SUPER_ADMIN,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            designation_id=sys_desig.id,
            plan_id=plan.id,
        )
        user2 = User(
            full_name="Bob Manager",
            email="bob@sessorg.io",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            designation_id=user_desig.id,
            plan_id=plan.id,
        )
        tenant_sess.add_all([user1, user2])
        await tenant_sess.commit()
        user1_id = user1.id
        user2_id = user2.id

    # 3. Test Session for System Admin User (Alice)
    token_alice = create_access_token(
        data={"sub": str(user1_id), "tenant_id": org.id, "org_code": org.org_code, "scope": "full_access"}
    )
    res = await client.get("/admin/session", headers={"Authorization": f"Bearer {token_alice}"})
    assert res.status_code == 200
    data = res.json()

    assert data["must_change_password"] is False
    assert data["user"]["email"] == "alice@sessorg.io"
    assert data["user"]["designation"]["is_system"] is True
    # System designation gets every permission key with 'all'
    assert len(data["permissions"]) == len(FIXED_PERMISSIONS)
    assert data["permissions"]["view_call_logs"] == "all"

    assert "admin_dashboard" in data["features"]
    assert "admin_dashboard" in data["org_features"]
    assert data["organization"]["subscription"]["status"] == "active"
    assert data["setup"]["has_hierarchy"] is True
    assert data["setup"]["user_count"] == 2
    assert data["setup"]["users_without_plan"] == 0
    assert data["setup"]["ever_activated"] is True
    assert data["next_step"] == "dashboard"

    # 4. Test Session for Manager User (Bob)
    token_bob = create_access_token(
        data={"sub": str(user2_id), "tenant_id": org.id, "org_code": org.org_code, "scope": "full_access"}
    )
    res_bob = await client.get("/admin/session", headers={"Authorization": f"Bearer {token_bob}"})
    assert res_bob.status_code == 200
    data_bob = res_bob.json()
    assert data_bob["user"]["designation"]["is_system"] is False
    assert "view_call_logs" in data_bob["permissions"]
    assert "manage_designations" not in data_bob["permissions"]
    assert data_bob["next_step"] == "dashboard"


@pytest.mark.asyncio
async def test_session_next_step_branches(client: AsyncClient, db_session):
    # Unpaid org setup logic check
    org = Organization(
        org_name="Unpaid Setup Org",
        org_code="UNPAIDORG",
        gst_number="27AAACS1234A1Z2",
        status=OrganizationStatus.SETUP,
        registration_request_id=902,
    )
    db_session.add(org)
    await db_session.flush()

    sub = Subscription(
        organization_id=org.id,
        status=SubscriptionStatus.PENDING,
    )
    db_session.add(sub)

    tenant_db_rec = TenantDatabase(
        organization_id=org.id,
        db_server="localhost",
        db_name=f"unpaid_test_{org.id}",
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
        # Create user with view_billing permission (admin) but no custom designations yet
        admin_desig = Designation(title="Admin", level=1, is_system=True)
        tenant_sess.add(admin_desig)
        await tenant_sess.flush()

        user = User(
            full_name="Admin User",
            email="admin@unpaid.com",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            designation_id=admin_desig.id,
        )
        tenant_sess.add(user)
        await tenant_sess.commit()
        u_id = user.id

    token = create_access_token(data={"sub": str(u_id), "tenant_id": org.id, "org_code": org.org_code})

    # Case A: not has_hierarchy -> next_step: create_hierarchy
    res = await client.get("/admin/session", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["next_step"] == "create_hierarchy"

    # Case B: Add a non-system designation -> user_count <= 1 -> onboard_users
    async with tenant_sess:
        tenant_sess.add(Designation(title="Custom Role", level=2, is_system=False))
        await tenant_sess.commit()

    res = await client.get("/admin/session", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["next_step"] == "onboard_users"

    # Case C: Add second user without plan -> users_without_plan > 0 -> assign_plans
    async with tenant_sess:
        tenant_sess.add(User(full_name="Employee 2", email="emp2@unpaid.com", status=TenantUserStatus.ACTIVE))
        await tenant_sess.commit()

    res = await client.get("/admin/session", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["next_step"] == "assign_plans"
