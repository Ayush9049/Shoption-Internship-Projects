import uuid
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select
from app.core.database import tenant_db_manager
from app.core.security import create_access_token
from app.modules.hierarchy.models import Designation, PermissionScope
from app.modules.hierarchy.service import create_designation, set_designation_permissions
from app.modules.organizations.models import Organization, OrganizationStatus
from app.modules.payment_flow.models import (
    Plan, Feature, PlanFeature, PlanPricing,
    Subscription, Payment, SubscriptionStatus, PaymentStatus, BillingCycle
)
from app.modules.payment_flow.service import seed_plans_and_pricing, activate_subscription, get_subscription_status
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus


@pytest_asyncio.fixture
async def setup_payment_tenant(client: AsyncClient, db_session):
    """Fixture that registers an org, approves it, seeds plans, and returns (org_id, admin_id, token)."""
    # Seed master DB plans & pricing
    await seed_plans_and_pricing(db_session)

    uid = uuid.uuid4().hex[:6]
    email = f"pay_admin_{uid}@testcorp.com"
    org_name = f"Pay Corp {uid}"
    digits_part = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits_part}A1Z5"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Payment Admin",
        "email": email,
        "phone": "+919876543210"
    })
    req_id = reg_res.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token_owner = owner_login.json()["access_token"]

    approve_res = await client.post(
        f"/owner/registrations/{req_id}/approve",
        headers={"Authorization": f"Bearer {token_owner}"}
    )
    org_id = approve_res.json()["organization_id"]

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        user_res = await tenant_session.execute(select(User).where(User.email == email))
        super_admin = user_res.scalar_one()
        admin_id = super_admin.id

    token = create_access_token({
        "sub": str(admin_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "super_admin"
    })
    return org_id, admin_id, token


@pytest.mark.asyncio
async def test_seed_plans_and_pricing_idempotent(db_session):
    """Test 1: seed_plans_and_pricing creates expected rows and can be safely called twice."""
    await seed_plans_and_pricing(db_session)
    await seed_plans_and_pricing(db_session)

    res_plans = await db_session.execute(select(Plan))
    plans = list(res_plans.scalars().all())
    assert len(plans) >= 3
    plan_names = {p.name for p in plans}
    assert {"Bronze", "Silver", "Gold"}.issubset(plan_names)

    res_features = await db_session.execute(select(Feature))
    features = list(res_features.scalars().all())
    assert len(features) >= 8

    res_pf = await db_session.execute(select(PlanFeature))
    assert len(list(res_pf.scalars().all())) >= 17

    res_pricing = await db_session.execute(select(PlanPricing))
    assert len(list(res_pricing.scalars().all())) >= 9


@pytest.mark.asyncio
async def test_list_teams_multi_depth(client: AsyncClient, db_session, setup_payment_tenant):
    """Test 2: list_teams identifies leaders and returns accurate team_size for multi-branch, multi-depth tree."""
    org_id, admin_id, token = setup_payment_tenant
    headers = {"Authorization": f"Bearer {token}"}

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        # Create hierarchy:
        # Top Leader (A) -> Sub Leader (B) -> Rep C & Rep D
        user_b = User(full_name="Sub Leader B", email="user_b@testcorp.com", status=TenantUserStatus.ACTIVE, reports_to_user_id=admin_id)
        tenant_session.add(user_b)
        await tenant_session.commit()
        b_id = user_b.id

        user_c = User(full_name="Rep C", email="user_c@testcorp.com", status=TenantUserStatus.ACTIVE, reports_to_user_id=b_id)
        user_d = User(full_name="Rep D", email="user_d@testcorp.com", status=TenantUserStatus.ACTIVE, reports_to_user_id=b_id)
        tenant_session.add_all([user_c, user_d])
        await tenant_session.commit()

    res = await client.get("/admin/teams", headers=headers)
    assert res.status_code == 200
    teams = res.json()
    assert len(teams) >= 2

    teams_by_id = {t["leader_id"]: t for t in teams}
    # Admin_id has A + B + C + D = 4 members
    assert teams_by_id[admin_id]["team_size"] == 4
    # Sub leader B has B + C + D = 3 members
    assert teams_by_id[b_id]["team_size"] == 3


@pytest.mark.asyncio
async def test_assign_plan_to_team_partial_inclusion(client: AsyncClient, db_session, setup_payment_tenant):
    """Test 3: assign_plan_to_team updates plan_id ONLY on included users, leaving excluded user untouched."""
    org_id, admin_id, token = setup_payment_tenant
    headers = {"Authorization": f"Bearer {token}"}

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        user_b = User(full_name="Team B", email="teamb@testcorp.com", status=TenantUserStatus.ACTIVE, reports_to_user_id=admin_id)
        user_c = User(full_name="Team C", email="teamc@testcorp.com", status=TenantUserStatus.ACTIVE, reports_to_user_id=admin_id)
        user_d = User(full_name="Team D", email="teamd@testcorp.com", status=TenantUserStatus.ACTIVE, reports_to_user_id=admin_id)
        tenant_session.add_all([user_b, user_c, user_d])
        await tenant_session.commit()
        b_id, c_id, d_id = user_b.id, user_c.id, user_d.id

    # Get Silver plan (id=2)
    plans_res = await client.get("/plans", headers=headers)
    silver_plan = next(p for p in plans_res.json() if p["name"] == "Silver")
    silver_id = silver_plan["id"]

    # Assign to admin_id, b_id, c_id ONLY (excluding d_id)
    payload = {
        "plan_id": silver_id,
        "included_user_ids": [admin_id, b_id, c_id]
    }
    assign_res = await client.post(f"/admin/teams/{admin_id}/assign-plan", json=payload, headers=headers)
    assert assign_res.status_code == 200

    # Verify user plan statuses
    async with tenant_session:
        res = await tenant_session.execute(select(User).where(User.id.in_([admin_id, b_id, c_id, d_id])))
        users_map = {u.id: u for u in res.scalars().all()}
        assert users_map[admin_id].plan_id == silver_id
        assert users_map[b_id].plan_id == silver_id
        assert users_map[c_id].plan_id == silver_id
        assert users_map[d_id].plan_id is None  # Excluded user remains unchanged (null)


@pytest.mark.asyncio
async def test_assign_plan_to_team_outside_subtree_rejected(client: AsyncClient, db_session, setup_payment_tenant):
    """Test 4: assign_plan_to_team rejects user_id not in leader's subtree with validation error."""
    org_id, admin_id, token = setup_payment_tenant
    headers = {"Authorization": f"Bearer {token}"}

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        user_b = User(full_name="Team B", email="subb@testcorp.com", status=TenantUserStatus.ACTIVE, reports_to_user_id=admin_id)
        user_outside = User(full_name="Outside User", email="out@testcorp.com", status=TenantUserStatus.ACTIVE, reports_to_user_id=None)
        tenant_session.add_all([user_b, user_outside])
        await tenant_session.commit()
        b_id, outside_id = user_b.id, user_outside.id

    # Attempt to assign plan under Leader B including outside_id
    payload = {
        "plan_id": 1,
        "included_user_ids": [b_id, outside_id]
    }
    res = await client.post(f"/admin/teams/{b_id}/assign-plan", json=payload, headers=headers)
    assert res.status_code in [400, 422]


@pytest.mark.asyncio
async def test_set_user_plan_single_user_and_clear(client: AsyncClient, db_session, setup_payment_tenant):
    """Test 5: set_user_plan updates one user, and plan_id=None clears existing assignment."""
    org_id, admin_id, token = setup_payment_tenant
    headers = {"Authorization": f"Bearer {token}"}

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        target_user = User(full_name="Target User", email="target@testcorp.com", status=TenantUserStatus.ACTIVE)
        other_user = User(full_name="Other User", email="other@testcorp.com", status=TenantUserStatus.ACTIVE)
        tenant_session.add_all([target_user, other_user])
        await tenant_session.commit()
        target_id, other_id = target_user.id, other_user.id

    # Set Gold plan (id=3) for target_user
    res_set = await client.patch(f"/admin/users/{target_id}/plan", json={"plan_id": 3}, headers=headers)
    assert res_set.status_code == 200

    async with tenant_session:
        res = await tenant_session.execute(select(User).where(User.id.in_([target_id, other_id])))
        u_map = {u.id: u for u in res.scalars().all()}
        assert u_map[target_id].plan_id == 3
        assert u_map[other_id].plan_id is None

    # Clear plan for target_user (plan_id=None)
    res_clear = await client.patch(f"/admin/users/{target_id}/plan", json={"plan_id": None}, headers=headers)
    assert res_clear.status_code == 200

    async with tenant_session:
        res = await tenant_session.execute(select(User).where(User.id == target_id))
        assert res.scalar_one().plan_id is None


@pytest.mark.asyncio
async def test_calculate_billing_preview(client: AsyncClient, db_session, setup_payment_tenant):
    """Test 6: calculate_billing_preview produces correct grouped totals and excludes unassigned users from sum."""
    org_id, admin_id, token = setup_payment_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # Fetch plan IDs by name
    plans_res = await client.get("/plans", headers=headers)
    p_map = {p["name"]: p["id"] for p in plans_res.json()}

    bronze_id = p_map["Bronze"]  # 499.00
    silver_id = p_map["Silver"]  # 999.00
    gold_id = p_map["Gold"]      # 1499.00

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        # Create users: 2 Bronze, 1 Silver, 1 Gold, 2 Unassigned (including super_admin + 1 new)
        u1 = User(full_name="B1", email="b1@test.com", status=TenantUserStatus.ACTIVE, plan_id=bronze_id)
        u2 = User(full_name="B2", email="b2@test.com", status=TenantUserStatus.ACTIVE, plan_id=bronze_id)
        u3 = User(full_name="S1", email="s1@test.com", status=TenantUserStatus.ACTIVE, plan_id=silver_id)
        u4 = User(full_name="G1", email="g1@test.com", status=TenantUserStatus.ACTIVE, plan_id=gold_id)
        u5 = User(full_name="Unassigned1", email="u1@test.com", status=TenantUserStatus.ACTIVE, plan_id=None)
        tenant_session.add_all([u1, u2, u3, u4, u5])
        await tenant_session.commit()

    res = await client.get("/admin/billing/preview", headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert data["billing_cycle"] == "monthly"
    assert data["unassigned_user_count"] >= 1  # u5 is unassigned active user
    assert data["total"] == 3496.00

    bd_map = {item["plan_id"]: item for item in data["breakdown"]}
    assert bd_map[bronze_id]["user_count"] == 2
    assert bd_map[bronze_id]["subtotal"] == 998.00
    assert bd_map[silver_id]["user_count"] == 1
    assert bd_map[silver_id]["subtotal"] == 999.00
    assert bd_map[gold_id]["user_count"] == 1
    assert bd_map[gold_id]["subtotal"] == 1499.00


@pytest.mark.asyncio
async def test_payment_flow_permission_checks(client: AsyncClient, db_session, setup_payment_tenant):
    """Test 7: User without manage_users permission gets 403 on plan assignment endpoints."""
    org_id, _, _ = setup_payment_tenant

    # Create user with basic designation (NO manage_users permission)
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        desig = await create_designation(tenant_session, title="Basic Rep", level=4)
        await set_designation_permissions(tenant_session, desig.id, [])
        rep = User(full_name="No Perm Rep", email="noperm@test.com", status=TenantUserStatus.ACTIVE, designation_id=desig.id)
        tenant_session.add(rep)
        await tenant_session.commit()
        rep_id = rep.id

    rep_token = create_access_token({
        "sub": str(rep_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "employee"
    })
    headers = {"Authorization": f"Bearer {rep_token}"}

    # Assign team plan -> 403
    res_team = await client.post(f"/admin/teams/{rep_id}/assign-plan", json={"plan_id": 1, "included_user_ids": [rep_id]}, headers=headers)
    assert res_team.status_code == 403

    # Set individual plan -> 403
    res_ind = await client.patch(f"/admin/users/{rep_id}/plan", json={"plan_id": 1}, headers=headers)
    assert res_ind.status_code == 403


@pytest.mark.asyncio
async def test_activate_subscription_creates_rows_and_flips_org_status(client: AsyncClient, db_session, setup_payment_tenant):
    """Test 8: activate_subscription creates payments and subscriptions rows and flips organization.status to active."""
    org_id, _, _ = setup_payment_tenant

    sub = await activate_subscription(db_session, org_id, amount=1499.00, gateway="mock")
    assert sub.organization_id == org_id
    assert sub.status == SubscriptionStatus.ACTIVE
    assert sub.period_start is not None
    assert sub.period_end is not None

    # Check Organization status flipped to ACTIVE
    res_org = await db_session.execute(select(Organization).where(Organization.id == org_id))
    org = res_org.scalar_one()
    assert org.status == OrganizationStatus.ACTIVE

    # Check Payment row created
    res_pay = await db_session.execute(select(Payment).where(Payment.organization_id == org_id))
    payment = res_pay.scalar_one()
    assert payment.amount == 1499.00
    assert payment.gateway == "mock"
    assert payment.status == PaymentStatus.SUCCESS
    assert payment.invoice_no.startswith("INV-")


@pytest.mark.asyncio
async def test_period_end_calculation_for_all_billing_cycles(db_session, setup_payment_tenant):
    """Test 9: period_end is calculated correctly for monthly (30d), six_month (180d), and yearly (365d)."""
    org_id, _, _ = setup_payment_tenant

    res_org = await db_session.execute(select(Organization).where(Organization.id == org_id))
    org = res_org.scalar_one()

    # Case 1: Monthly (30 days)
    org.billing_cycle = BillingCycle.MONTHLY
    await db_session.commit()
    sub_m = await activate_subscription(db_session, org_id, amount=499.00, gateway="mock")
    delta_m = (sub_m.period_end - sub_m.period_start).days
    assert delta_m == 30

    # Case 2: Six Month (180 days)
    org.billing_cycle = BillingCycle.SIX_MONTH
    await db_session.commit()
    sub_s = await activate_subscription(db_session, org_id, amount=2700.00, gateway="mock")
    delta_s = (sub_s.period_end - sub_s.period_start).days
    assert delta_s == 180

    # Case 3: Yearly (365 days)
    org.billing_cycle = BillingCycle.YEARLY
    await db_session.commit()
    sub_y = await activate_subscription(db_session, org_id, amount=4800.00, gateway="mock")
    delta_y = (sub_y.period_end - sub_y.period_start).days
    assert delta_y == 365


@pytest.mark.asyncio
async def test_mock_checkout_route_activates_unpaid_org(client: AsyncClient, db_session, setup_payment_tenant):
    """Test 10: POST /admin/billing/mock-checkout activates an unpaid organization."""
    org_id, _, token = setup_payment_tenant
    headers = {"Authorization": f"Bearer {token}"}

    res = await client.post("/admin/billing/mock-checkout", json={"amount": 999.00}, headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["subscription_status"] == "active"
    assert "period_start" in data
    assert "period_end" in data


@pytest.mark.asyncio
async def test_get_subscription_status_route_reflects_state(client: AsyncClient, db_session, setup_payment_tenant):
    """Test 11: GET /admin/billing/status reflects subscription state before and after mock-checkout."""
    org_id, _, token = setup_payment_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # Before mock-checkout -> status unpaid/inactive
    status_before = await client.get("/admin/billing/status", headers=headers)
    assert status_before.status_code == 200
    assert status_before.json()["is_active"] is False

    # Process mock-checkout
    await client.post("/admin/billing/mock-checkout", json={"amount": 499.00}, headers=headers)

    # After mock-checkout -> status active
    status_after = await client.get("/admin/billing/status", headers=headers)
    assert status_after.status_code == 200
    data = status_after.json()
    assert data["subscription_status"] == "active"
    assert data["is_active"] is True

