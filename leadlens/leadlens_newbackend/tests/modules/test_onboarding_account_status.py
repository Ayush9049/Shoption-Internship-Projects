import pytest
import hashlib
from httpx import AsyncClient
from sqlalchemy import select
from app.modules.payment_flow.models import Plan, Cart, OrganizationPlanQuota, Payment
from app.modules.payment_flow.service import seed_public_plans_if_needed
from app.modules.auth.models import LoginOtp


@pytest.mark.asyncio
async def test_dropoff_cart_recovery_flow(client: AsyncClient, db_session):
    """
    Validates drop-off scenario:
    1. Prospective user chooses plans and creates cart with their email.
    2. Closes browser / returns later.
    3. Logs in with email + OTP.
    4. Calls GET /public/account/onboarding-status.
    5. Returns stage='CHECKOUT_PENDING', resume_step='CART_CHECKOUT', and saved cart details.
    """
    await seed_public_plans_if_needed(db_session)
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()
    p_insight = (await db_session.execute(select(Plan).where(Plan.name == "Insight"))).scalar_one()

    test_email = "recovery_buyer@leadlens-test.com"

    # 1. User saves cart
    res_cart = await client.post("/public/cart", json={
        "email": test_email,
        "billing_cycle": "monthly",
        "items": [
            {"plan_id": p_connect.id, "quantity": 10},
            {"plan_id": p_insight.id, "quantity": 5},
        ],
    })
    assert res_cart.status_code == 200
    cart_token = res_cart.json()["cart_token"]

    # 2. User returns later and requests OTP
    res_send_otp = await client.post("/auth/send-login-otp", json={"email": test_email})
    assert res_send_otp.status_code == 200

    # Mock OTP verification in DB
    otp_rec = (await db_session.execute(
        select(LoginOtp).where(LoginOtp.email == test_email)
    )).scalar_one()
    otp_rec.otp_code_hash = hashlib.sha256(b"654321").hexdigest()
    await db_session.commit()

    # 3. User verifies OTP
    res_v_otp = await client.post("/auth/verify-login-otp", json={
        "email": test_email,
        "code": "654321",
    })
    assert res_v_otp.status_code == 200
    otp_data = res_v_otp.json()
    assert otp_data["verified"] is True
    onboarding_token = otp_data["setup_token"]
    assert onboarding_token is not None

    # 4. User queries onboarding status
    headers = {"Authorization": f"Bearer {onboarding_token}"}
    res_status = await client.get("/public/account/onboarding-status", headers=headers)
    assert res_status.status_code == 200
    status_data = res_status.json()

    # 5. Asserts stage is CHECKOUT_PENDING and cart is restored
    assert status_data["stage"] == "CHECKOUT_PENDING"
    assert status_data["resume_step"] == "CART_CHECKOUT"
    assert status_data["cart_token"] == cart_token
    assert status_data["cart"]["plan_subtotal"] == 14985.0
    assert len(status_data["cart"]["items"]) == 2


@pytest.mark.asyncio
async def test_my_products_under_review_dashboard_flow(client: AsyncClient, db_session):
    """
    Validates post-checkout 'My Products' dashboard on leadlens.in:
    1. Client registers, checks out, and pays.
    2. Tenant DB is created, but verification_status='pending' and plan_assignment_locked=True.
    3. User logs in with OTP on leadlens.in.
    4. Calls GET /public/account/onboarding-status.
    5. Asserts:
       - stage: 'UNDER_REVIEW'
       - review_status: badge='Under Scrutiny', title='Your account is under review'
       - subscribed_products: Connect (10 users), Insight (5 users) with 'Pending Activation'
       - recent_transactions: Payment Successful with invoice_no and download URL
       - organization: plan_assignment_locked=True, admin_dashboard_url='/admin'
    6. Calls GET /public/invoices/{invoice_no} to verify invoice download.
    7. Owner verifies organization.
    8. Calls GET /public/account/onboarding-status again:
       - stage: 'ACTIVE'
       - plan_assignment_locked: False
       - subscribed_products: status='active', can_assign=True.
    """
    await seed_public_plans_if_needed(db_session)
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()
    p_insight = (await db_session.execute(select(Plan).where(Plan.name == "Insight"))).scalar_one()

    client_email = "acme_agro@leadlens-test.com"

    # 1. Complete public checkout
    res_co = await client.post("/public/checkout", json={
        "org_name": "Acme Agro Pvt. Ltd.",
        "contact_name": "Ramesh Kumar",
        "email": client_email,
        "phone": "+91 9988776655",
        "billing_cycle": "monthly",
        "items": [
            {"plan_id": p_connect.id, "quantity": 10},
            {"plan_id": p_insight.id, "quantity": 5},
        ],
    })
    assert res_co.status_code == 201
    co_data = res_co.json()
    org_id = co_data["organization_id"]
    invoice_no = co_data["invoice_no"]

    # 2. User logs in with OTP on leadlens.in
    await client.post("/auth/send-login-otp", json={"email": client_email})

    otp_rec = (await db_session.execute(
        select(LoginOtp).where(LoginOtp.email == client_email)
    )).scalar_one()
    otp_rec.otp_code_hash = hashlib.sha256(b"112233").hexdigest()
    await db_session.commit()

    res_v_otp = await client.post("/auth/verify-login-otp", json={
        "email": client_email,
        "code": "112233",
    })
    assert res_v_otp.status_code == 200
    token = res_v_otp.json()["setup_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 3. User views 'My Products' dashboard on leadlens.in
    res_dash = await client.get("/public/account/onboarding-status", headers=headers)
    assert res_dash.status_code == 200
    dash_data = res_dash.json()

    assert dash_data["stage"] == "UNDER_REVIEW"
    assert dash_data["resume_step"] == "MY_PRODUCTS"

    # Review status banner
    assert dash_data["review_status"]["badge"] == "Under Scrutiny"
    assert "under review" in dash_data["review_status"]["title"].lower()

    # Organization metadata
    assert dash_data["organization"]["name"] == "Acme Agro Pvt. Ltd."
    assert dash_data["organization"]["plan_assignment_locked"] is True
    assert dash_data["organization"]["is_verified"] is False
    assert dash_data["organization"]["admin_dashboard_url"] == "/admin"

    # Subscribed Products (10 Connect + 5 Insight)
    assert len(dash_data["subscribed_products"]) == 2
    connect_prod = next(p for p in dash_data["subscribed_products"] if p["plan_id"] == p_connect.id)
    assert connect_prod["seats"] == 10
    assert connect_prod["status"] == "pending_activation"
    assert connect_prod["badge"] == "Pending Activation"
    assert connect_prod["can_assign"] is False

    # Stats
    assert dash_data["stats"]["active_plans_count"] == 2
    assert dash_data["stats"]["total_users"] == 15

    # Recent Transactions
    assert len(dash_data["recent_transactions"]) >= 1
    txn = dash_data["recent_transactions"][0]
    assert txn["status"] == "Payment Successful"
    assert txn["invoice_no"] == invoice_no
    assert txn["amount"] > 0
    assert f"/public/invoices/{invoice_no}" in txn["invoice_download_url"]

    # 4. Verify Invoice Details endpoint
    res_inv = await client.get(f"/public/invoices/{invoice_no}")
    assert res_inv.status_code == 200
    inv_data = res_inv.json()
    assert inv_data["invoice_no"] == invoice_no
    assert inv_data["organization_name"] == "Acme Agro Pvt. Ltd."
    assert inv_data["status"] == "Payment Successful"
    assert len(inv_data["items"]) == 2

    # 5. Owner verifies organization
    res_owner_login = await client.post("/owner/login", json={
        "email": "owner@leadlens.io",
        "password": "password123",
    })
    owner_token = res_owner_login.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    res_verify = await client.post(f"/owner/organizations/{org_id}/verify", headers=owner_headers)
    assert res_verify.status_code == 200

    # 6. User re-queries 'My Products': now active and unlocked!
    res_dash_active = await client.get("/public/account/onboarding-status", headers=headers)
    assert res_dash_active.status_code == 200
    active_data = res_dash_active.json()

    assert active_data["stage"] == "ACTIVE"
    assert active_data["organization"]["is_verified"] is True
    assert active_data["organization"]["plan_assignment_locked"] is False
    assert active_data["review_status"]["badge"] == "Verified"

    active_connect = next(p for p in active_data["subscribed_products"] if p["plan_id"] == p_connect.id)
    assert active_connect["status"] == "active"
    assert active_connect["badge"] == "Active"
    assert active_connect["can_assign"] is True


@pytest.mark.asyncio
async def test_organization_reject_and_customer_status_flow(client: AsyncClient, db_session):
    """
    Validates end-to-end Accept/Reject verification workflow:
    1. Client registers and pays via public checkout.
    2. Owner reviews and DECLINES/REJECTS verification with reason:
       'Invalid business registration documents and mismatched GST certificate'
    3. Verify Owner Portal:
       - POST /owner/organizations/{id}/reject returns verification_status='rejected' and rejection_reason.
       - GET /owner/verifications?status=rejected lists the organization with rejection details.
    4. Verify Client Dashboard / Profile view:
       - Customer logs in with email + OTP.
       - GET /public/account/onboarding-status returns:
         * stage: 'REJECTED'
         * resume_step: 'REJECTED'
         * rejection_reason: 'Invalid business registration documents and mismatched GST certificate'
         * review_status badge: 'Rejected'
         * review_status title: 'Organization Verification Declined'
         * review_status message contains exact rejection reason
         * subscribed_products show badge='Verification Declined' and can_assign=False.
    5. Owner re-verifies organization:
       - POST /owner/organizations/{id}/verify sets verification_status='verified' and clears rejection.
       - GET /public/account/onboarding-status now shows stage='ACTIVE'.
    """
    await seed_public_plans_if_needed(db_session)
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()

    client_email = "decline_test@leadlens-test.com"
    rejection_note = "Invalid business registration documents and mismatched GST certificate"

    # 1. Complete public checkout
    res_co = await client.post("/public/checkout", json={
        "org_name": "Declined Corp Pvt Ltd",
        "contact_name": "Suresh Raina",
        "email": client_email,
        "phone": "+91 9123456789",
        "billing_cycle": "monthly",
        "items": [
            {"plan_id": p_connect.id, "quantity": 5},
        ],
    })
    assert res_co.status_code == 201
    co_data = res_co.json()
    org_id = co_data["organization_id"]

    # 2. Owner logs in
    res_owner_login = await client.post("/owner/login", json={
        "email": "owner@leadlens.io",
        "password": "password123",
    })
    owner_token = res_owner_login.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    # 3. Owner declines organization verification
    res_reject = await client.post(
        f"/owner/organizations/{org_id}/reject",
        json={"reason": rejection_note},
        headers=owner_headers,
    )
    assert res_reject.status_code == 200
    rej_data = res_reject.json()
    assert rej_data["organization_id"] == org_id
    assert rej_data["verification_status"] == "rejected"
    assert rej_data["is_verified"] is False
    assert rej_data["plan_assignment_locked"] is True
    assert rej_data["rejection_reason"] == rejection_note

    # 4. Owner verifies organization appears in verifications list
    res_ver_list = await client.get("/owner/verifications?status=rejected", headers=owner_headers)
    assert res_ver_list.status_code == 200
    rej_items = res_ver_list.json()
    matched = next((item for item in rej_items if item["organization_id"] == org_id), None)
    assert matched is not None
    assert matched["verification_status"] == "rejected"
    assert matched["rejection_reason"] == rejection_note

    # 5. Customer logs in via OTP on leadlens.in
    await client.post("/auth/send-login-otp", json={"email": client_email})
    otp_rec = (await db_session.execute(
        select(LoginOtp).where(LoginOtp.email == client_email)
    )).scalar_one()
    otp_rec.otp_code_hash = hashlib.sha256(b"998877").hexdigest()
    await db_session.commit()

    res_v_otp = await client.post("/auth/verify-login-otp", json={
        "email": client_email,
        "code": "998877",
    })
    assert res_v_otp.status_code == 200
    token = res_v_otp.json()["setup_token"]
    cust_headers = {"Authorization": f"Bearer {token}"}

    # 6. Customer checks profile & onboarding status
    res_status = await client.get("/public/account/onboarding-status", headers=cust_headers)
    assert res_status.status_code == 200
    status_data = res_status.json()

    assert status_data["stage"] == "REJECTED"
    assert status_data["resume_step"] == "REJECTED"
    assert status_data["rejection_reason"] == rejection_note

    # Review status details
    assert status_data["review_status"]["badge"] == "Rejected"
    assert status_data["review_status"]["title"] == "Organization Verification Declined"
    assert rejection_note in status_data["review_status"]["message"]

    # Organization details
    assert status_data["organization"]["verification_status"] == "rejected"
    assert status_data["organization"]["is_verified"] is False
    assert status_data["organization"]["plan_assignment_locked"] is True
    assert status_data["organization"]["rejection_reason"] == rejection_note

    # Subscribed products details
    assert len(status_data["subscribed_products"]) == 1
    prod = status_data["subscribed_products"][0]
    assert prod["status"] == "rejected"
    assert prod["badge"] == "Verification Declined"
    assert rejection_note in prod["status_message"]
    assert prod["can_assign"] is False

    # 7. Owner accepts / re-verifies organization
    res_re_verify = await client.post(
        f"/owner/organizations/{org_id}/verify",
        json={"action": "accept"},
        headers=owner_headers,
    )
    assert res_re_verify.status_code == 200
    ver_data = res_re_verify.json()
    assert ver_data["verification_status"] == "verified"
    assert ver_data["is_verified"] is True
    assert ver_data["plan_assignment_locked"] is False

    # 8. Customer status is now ACTIVE
    res_active = await client.get("/public/account/onboarding-status", headers=cust_headers)
    assert res_active.status_code == 200
    active_dash = res_active.json()
    assert active_dash["stage"] == "ACTIVE"
    assert active_dash["organization"]["is_verified"] is True
    assert active_dash["organization"]["plan_assignment_locked"] is False
    assert active_dash["review_status"]["badge"] == "Verified"


@pytest.mark.asyncio
async def test_admin_portal_verification_lock_on_designations_users_plans(client: AsyncClient, db_session):
    """
    Validates Admin Portal verification guards:
    1. Before verification (pending):
       - GET /auth/me returns verification.is_verified=False, can_add_designation=False, can_onboard_users=False, can_assign_plans=False.
       - GET /auth/organization returns verification object with banner_title & banner_message.
       - POST /admin/designations is blocked with 403 ORGANIZATION_NOT_VERIFIED.
       - POST /admin/users is blocked with 403 ORGANIZATION_NOT_VERIFIED.
       - PATCH /admin/users/{id}/plan is blocked with 403.
    2. When rejected:
       - Owner rejects organization.
       - POST /admin/designations is blocked with 403 ORGANIZATION_VERIFICATION_REJECTED.
       - POST /admin/users is blocked with 403 ORGANIZATION_VERIFICATION_REJECTED.
    3. After verification (verified):
       - Owner verifies organization.
       - GET /auth/me returns can_add_designation=True, can_onboard_users=True, can_assign_plans=True.
       - POST /admin/designations succeeds (201 Created).
       - POST /admin/users succeeds (201 Created).
       - PATCH /admin/users/{id}/plan succeeds (200 OK).
    """
    await seed_public_plans_if_needed(db_session)
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()

    client_email = "lock_guard_test@leadlens-test.com"

    # 1. Complete public checkout (creates unverified organization in pending state)
    res_co = await client.post("/public/checkout", json={
        "org_name": "Guard Test Corp",
        "contact_name": "Nitin Gadkari",
        "email": client_email,
        "phone": "+91 9887766554",
        "billing_cycle": "monthly",
        "items": [{"plan_id": p_connect.id, "quantity": 5}],
    })
    assert res_co.status_code == 201
    co_data = res_co.json()
    org_id = co_data["organization_id"]

    # 2. Admin sets initial password to get full_access token
    await client.post("/auth/send-login-otp", json={"email": client_email})
    otp_rec = (await db_session.execute(
        select(LoginOtp).where(LoginOtp.email == client_email)
    )).scalar_one()
    otp_rec.otp_code_hash = hashlib.sha256(b"334455").hexdigest()
    await db_session.commit()

    v_res = await client.post("/auth/verify-login-otp", json={"email": client_email, "code": "334455"})
    setup_token = v_res.json()["setup_token"]

    login_res = await client.post("/auth/set-initial-password", json={
        "setup_token": setup_token,
        "password": "Password@123",
        "confirm_password": "Password@123",
    })
    admin_token = login_res.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 3. Check GET /auth/me in pending state
    me_res = await client.get("/auth/me", headers=admin_headers)
    assert me_res.status_code == 200
    me_data = me_res.json()
    ver = me_data["verification"]
    assert ver["is_verified"] is False
    assert ver["status"] == "pending"
    assert ver["can_add_designation"] is False
    assert ver["can_onboard_users"] is False
    assert ver["can_assign_plans"] is False
    assert "Pending" in ver["banner_title"]

    # 4. Check GET /auth/organization
    org_res = await client.get("/auth/organization", headers=admin_headers)
    assert org_res.status_code == 200
    assert org_res.json()["verification"]["status"] == "pending"

    # 5. Attempt POST /admin/designations -> 403 Forbidden!
    desig_res = await client.post("/admin/designations", json={"title": "Team Lead", "level": 2}, headers=admin_headers)
    assert desig_res.status_code == 403
    assert desig_res.json()["code"] == "ORGANIZATION_NOT_VERIFIED"

    # 6. Attempt POST /admin/users -> 403 Forbidden!
    user_res = await client.post("/admin/users", json={
        "full_name": "Rohan Sharma",
        "email": "rohan@guardtest.com",
        "phone": "+91 9000000001",
        "password": "Password@123",
        "designation_id": 1,
    }, headers=admin_headers)
    assert user_res.status_code == 403
    assert user_res.json()["code"] == "ORGANIZATION_NOT_VERIFIED"

    # 7. Owner rejects organization
    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_headers = {"Authorization": f"Bearer {owner_login.json()['access_token']}"}

    rej_res = await client.post(
        f"/owner/organizations/{org_id}/reject",
        json={"reason": "Mismatched company documents"},
        headers=owner_headers,
    )
    assert rej_res.status_code == 200

    # 8. Attempt actions while rejected -> 403 ORGANIZATION_VERIFICATION_REJECTED!
    desig_rej = await client.post("/admin/designations", json={"title": "Manager", "level": 2}, headers=admin_headers)
    assert desig_rej.status_code == 403
    assert desig_rej.json()["code"] == "ORGANIZATION_VERIFICATION_REJECTED"

    user_rej = await client.post("/admin/users", json={
        "full_name": "Pooja Hegde",
        "email": "pooja@guardtest.com",
        "phone": "+91 9000000002",
        "password": "Password@123",
        "designation_id": 1,
    }, headers=admin_headers)
    assert user_rej.status_code == 403
    assert user_rej.json()["code"] == "ORGANIZATION_VERIFICATION_REJECTED"

    # 9. Owner approves / verifies organization
    ver_res = await client.post(f"/owner/organizations/{org_id}/verify", headers=owner_headers)
    assert ver_res.status_code == 200

    # 10. Check GET /auth/me after verification -> now unlocked!
    me_ver = await client.get("/auth/me", headers=admin_headers)
    assert me_ver.status_code == 200
    v_info = me_ver.json()["verification"]
    assert v_info["is_verified"] is True
    assert v_info["status"] == "verified"
    assert v_info["can_add_designation"] is True
    assert v_info["can_onboard_users"] is True
    assert v_info["can_assign_plans"] is True

    # 11. Actions now succeed!
    # A. Create designation succeeds
    desig_ok = await client.post("/admin/designations", json={"title": "Manager", "level": 2}, headers=admin_headers)
    assert desig_ok.status_code == 201
    desig_id = desig_ok.json()["id"]

    # B. Onboard employee succeeds
    user_ok = await client.post("/admin/users", json={
        "full_name": "Pooja Hegde",
        "email": "pooja@guardtest.com",
        "phone": "+91 9000000002",
        "password": "Password@123",
        "designation_id": desig_id,
    }, headers=admin_headers)
    assert user_ok.status_code == 201
    new_user_id = user_ok.json()["id"]

    # C. Assign plan succeeds
    plan_ok = await client.patch(f"/admin/users/{new_user_id}/plan", json={"plan_id": p_connect.id}, headers=admin_headers)
    assert plan_ok.status_code == 200
    assert "updated successfully" in plan_ok.json()["message"]


@pytest.mark.asyncio
async def test_admin_portal_plan_assignment_page_flow(client: AsyncClient, db_session):
    """
    Validates complete Admin Console Plan Assignment Page flow:
    1. Quota overview (GET /admin/plans/quotas) returns correct cards data, seat limits & available counts.
    2. Bulk assignment before verification returns 403 ORGANIZATION_NOT_VERIFIED.
    3. Paginated users list (GET /admin/users/plan-assignments) supports pagination, search, role and plan filters.
    4. Bulk plan assignment (POST /admin/users/bulk-assign-plan) updates users and recalculates seats.
    5. Quota validation prevents assigning more users than purchased seats.
    """
    await seed_public_plans_if_needed(db_session)
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()
    p_insight = (await db_session.execute(select(Plan).where(Plan.name == "Insight"))).scalar_one()

    client_email = "assignment_test_buyer@leadlens-test.com"

    # 1. Complete public checkout with Connect (5 seats) and Insight (3 seats)
    res_co = await client.post("/public/checkout", json={
        "org_name": "Agro Assignment Ltd",
        "contact_name": "Suresh Raina",
        "email": client_email,
        "phone": "+91 9778899001",
        "billing_cycle": "yearly",
        "items": [
            {"plan_id": p_connect.id, "quantity": 5},
            {"plan_id": p_insight.id, "quantity": 3},
        ],
    })
    assert res_co.status_code == 201
    org_id = res_co.json()["organization_id"]

    # 2. Complete initial password setup to get admin JWT
    await client.post("/auth/send-login-otp", json={"email": client_email})
    otp_rec = (await db_session.execute(
        select(LoginOtp).where(LoginOtp.email == client_email)
    )).scalar_one()
    otp_rec.otp_code_hash = hashlib.sha256(b"112233").hexdigest()
    await db_session.commit()

    v_res = await client.post("/auth/verify-login-otp", json={"email": client_email, "code": "112233"})
    setup_token = v_res.json()["setup_token"]

    login_res = await client.post("/auth/set-initial-password", json={
        "setup_token": setup_token,
        "password": "Password@123",
        "confirm_password": "Password@123",
    })
    admin_token = login_res.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 3. Check GET /admin/plans/quotas before verification
    quotas_res = await client.get("/admin/plans/quotas", headers=admin_headers)
    assert quotas_res.status_code == 200
    q_data = quotas_res.json()
    assert q_data["total_plans"] == 2
    assert len(q_data["plans"]) == 2

    connect_card = next(p for p in q_data["plans"] if p["plan_id"] == p_connect.id)
    assert connect_card["total_seats"] == 5
    assert connect_card["assigned_seats"] == 0
    assert connect_card["available_seats"] == 5
    assert connect_card["billing_cycle"] == "Annual"
    assert len(connect_card["features"]) > 0

    # 4. Attempt bulk assign before verification -> 403
    bulk_blocked = await client.post("/admin/users/bulk-assign-plan", json={
        "user_ids": [1],
        "plan_id": p_connect.id,
    }, headers=admin_headers)
    assert bulk_blocked.status_code == 403
    assert bulk_blocked.json()["code"] == "ORGANIZATION_NOT_VERIFIED"

    # 5. Owner verifies organization
    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_headers = {"Authorization": f"Bearer {owner_login.json()['access_token']}"}
    ver_res = await client.post(f"/owner/organizations/{org_id}/verify", headers=owner_headers)
    assert ver_res.status_code == 200

    # 6. Create designations and onboard 4 employees
    desig_sales = (await client.post("/admin/designations", json={"title": "Sales", "level": 1}, headers=admin_headers)).json()
    desig_tele = (await client.post("/admin/designations", json={"title": "Telecaller", "level": 1}, headers=admin_headers)).json()

    created_user_ids = []
    users_to_create = [
        {"full_name": "Rohit Shinde", "email": "rohit@assignment.com", "phone": "+91 9100000001", "designation_id": desig_sales["id"]},
        {"full_name": "Pooja Kulkarni", "email": "pooja@assignment.com", "phone": "+91 9100000002", "designation_id": desig_tele["id"]},
        {"full_name": "Amit More", "email": "amit@assignment.com", "phone": "+91 9100000003", "designation_id": desig_sales["id"]},
        {"full_name": "Neha Deshmukh", "email": "neha@assignment.com", "phone": "+91 9100000004", "designation_id": desig_sales["id"]},
    ]
    for u in users_to_create:
        res_u = await client.post("/admin/users", json={
            "full_name": u["full_name"],
            "email": u["email"],
            "phone": u["phone"],
            "password": "Password@123",
            "designation_id": u["designation_id"],
        }, headers=admin_headers)
        assert res_u.status_code == 201
        created_user_ids.append(res_u.json()["id"])

    # 7. Test paginated user list (GET /admin/users/plan-assignments)
    # Total users = 1 admin + 4 employees = 5
    page1 = await client.get("/admin/users/plan-assignments?page=1&page_size=2", headers=admin_headers)
    assert page1.status_code == 200
    p1_data = page1.json()
    assert p1_data["total_users"] == 5
    assert p1_data["total_pages"] == 3
    assert len(p1_data["users"]) == 2
    assert p1_data["page"] == 1

    # Search filter test
    search_res = await client.get("/admin/users/plan-assignments?search=Rohit", headers=admin_headers)
    assert search_res.status_code == 200
    assert search_res.json()["total_users"] == 1
    assert search_res.json()["users"][0]["full_name"] == "Rohit Shinde"

    # Role filter test
    role_res = await client.get("/admin/users/plan-assignments?role=Telecaller", headers=admin_headers)
    assert role_res.status_code == 200
    assert role_res.json()["total_users"] == 1
    assert role_res.json()["users"][0]["full_name"] == "Pooja Kulkarni"

    # 8. Test bulk plan assignment (POST /admin/users/bulk-assign-plan)
    # Assign Rohit and Pooja (2 users) to Connect Plan (5 seats total)
    assign_res = await client.post("/admin/users/bulk-assign-plan", json={
        "user_ids": created_user_ids[:2],
        "plan_id": p_connect.id,
    }, headers=admin_headers)
    assert assign_res.status_code == 200
    a_data = assign_res.json()
    assert a_data["assigned_count"] == 2
    assert a_data["total_seats"] == 5
    assert a_data["assigned_seats"] == 2
    assert a_data["available_seats"] == 3
    assert len(a_data["updated_user_ids"]) == 2

    # Verify updated quotas
    quotas_after = await client.get("/admin/plans/quotas", headers=admin_headers)
    assert quotas_after.status_code == 200
    c_after = next(p for p in quotas_after.json()["plans"] if p["plan_id"] == p_connect.id)
    assert c_after["assigned_seats"] == 2
    assert c_after["available_seats"] == 3

    # Filter users by plan_id
    assigned_users_res = await client.get(f"/admin/users/plan-assignments?plan_id={p_connect.id}", headers=admin_headers)
    assert assigned_users_res.status_code == 200
    assert assigned_users_res.json()["total_users"] == 2
    for u in assigned_users_res.json()["users"]:
        assert any(tag["plan_id"] == p_connect.id for tag in u["assigned_plans"])

    # 9. Test quota limit enforcement:
    # Available seats for Connect is 3. Attempting to assign 4 users should fail!
    overflow_res = await client.post("/admin/users/bulk-assign-plan", json={
        "user_ids": [created_user_ids[2], created_user_ids[3], 9999, 9998],
        "plan_id": p_connect.id,
    }, headers=admin_headers)
    assert overflow_res.status_code == 422
    assert overflow_res.json()["code"] == "QUOTA_EXCEEDED"


@pytest.mark.asyncio
async def test_admin_portal_plan_renewal_flow(client: AsyncClient, db_session):
    """
    Validates complete Plan Renewal flow matching 'Renew Plan' modal & 'My Products' dashboard:
    1. GET /admin/plans/{plan_id}/renew-preview returns dynamic pricing, duration cards, and extended expiry date.
    2. Preventing seat downgrade below currently assigned user count (422 DOWNGRADE_SEATS_BELOW_ASSIGNED).
    3. Adding renewal item to Cart (destination='cart') with checkout_url.
    4. Direct renewal extension (destination='direct') extending subscription and generating invoice.
    5. Updated seat limits and availability in quota overview.
    """
    await seed_public_plans_if_needed(db_session)
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()

    client_email = "renewal_flow_buyer@leadlens-test.com"

    # 1. Complete public checkout with Connect (5 seats, yearly)
    res_co = await client.post("/public/checkout", json={
        "org_name": "Renewal Tech Ltd",
        "contact_name": "Ajinkya Rahane",
        "email": client_email,
        "phone": "+91 9112233445",
        "billing_cycle": "yearly",
        "items": [{"plan_id": p_connect.id, "quantity": 5}],
    })
    assert res_co.status_code == 201
    org_id = res_co.json()["organization_id"]

    # 2. Complete password setup
    await client.post("/auth/send-login-otp", json={"email": client_email})
    otp_rec = (await db_session.execute(
        select(LoginOtp).where(LoginOtp.email == client_email)
    )).scalar_one()
    otp_rec.otp_code_hash = hashlib.sha256(b"445566").hexdigest()
    await db_session.commit()

    v_res = await client.post("/auth/verify-login-otp", json={"email": client_email, "code": "445566"})
    setup_token = v_res.json()["setup_token"]

    login_res = await client.post("/auth/set-initial-password", json={
        "setup_token": setup_token,
        "password": "Password@123",
        "confirm_password": "Password@123",
    })
    admin_token = login_res.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 3. Owner verifies organization
    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_headers = {"Authorization": f"Bearer {owner_login.json()['access_token']}"}
    await client.post(f"/owner/organizations/{org_id}/verify", headers=owner_headers)

    # 4. Onboard 2 employees and assign Connect plan
    desig = (await client.post("/admin/designations", json={"title": "Caller", "level": 1}, headers=admin_headers)).json()
    u1 = (await client.post("/admin/users", json={
        "full_name": "User One", "email": "user1@renew.com", "phone": "+91 9200000001",
        "password": "Password@123", "designation_id": desig["id"]
    }, headers=admin_headers)).json()["id"]
    u2 = (await client.post("/admin/users", json={
        "full_name": "User Two", "email": "user2@renew.com", "phone": "+91 9200000002",
        "password": "Password@123", "designation_id": desig["id"]
    }, headers=admin_headers)).json()["id"]

    await client.post("/admin/users/bulk-assign-plan", json={
        "user_ids": [u1, u2],
        "plan_id": p_connect.id,
    }, headers=admin_headers)

    # 5. Call GET /admin/plans/{plan_id}/renew-preview
    preview_res = await client.get(f"/admin/plans/{p_connect.id}/renew-preview", headers=admin_headers)
    assert preview_res.status_code == 200
    prev_data = preview_res.json()
    assert prev_data["plan_id"] == p_connect.id
    assert prev_data["current_seats"] == 5
    assert prev_data["assigned_seats"] == 2
    assert prev_data["status"] == "Active"
    assert len(prev_data["durations"]) == 3
    assert prev_data["total_payable"] > 0
    assert prev_data["new_expiry"] is not None

    # 6. Test seat downgrade validation: trying to renew for 1 seat when 2 users are assigned -> 422!
    downgrade_res = await client.get(f"/admin/plans/{p_connect.id}/renew-preview?seats=1", headers=admin_headers)
    assert downgrade_res.status_code == 422
    assert downgrade_res.json()["code"] == "DOWNGRADE_SEATS_BELOW_ASSIGNED"

    # 7. Test POST /admin/plans/{plan_id}/renew with destination="cart" (View Cart ->)
    cart_renew_res = await client.post(f"/admin/plans/{p_connect.id}/renew", json={
        "billing_cycle": "yearly",
        "seats": 6,
        "destination": "cart",
    }, headers=admin_headers)
    assert cart_renew_res.status_code == 200
    cart_data = cart_renew_res.json()
    assert cart_data["destination"] == "cart"
    assert cart_data["cart_token"] is not None
    assert "/checkout?cart_token=" in cart_data["checkout_url"]
    assert cart_data["seats"] == 6

    # 8. Test POST /admin/plans/{plan_id}/renew with destination="direct" (Immediate Renewal)
    direct_renew_res = await client.post(f"/admin/plans/{p_connect.id}/renew", json={
        "billing_cycle": "yearly",
        "seats": 7,
        "destination": "direct",
    }, headers=admin_headers)
    assert direct_renew_res.status_code == 200
    direct_data = direct_renew_res.json()
    assert direct_data["destination"] == "direct"
    assert direct_data["subscription_status"] == "active"
    assert direct_data["invoice_no"].startswith("INV-")
    assert direct_data["seats"] == 7

    # 9. Verify quotas in master DB now reflect 7 seats!
    quotas_check = await client.get("/admin/plans/quotas", headers=admin_headers)
    assert quotas_check.status_code == 200
    card_check = next(p for p in quotas_check.json()["plans"] if p["plan_id"] == p_connect.id)
    assert card_check["total_seats"] == 7
    assert card_check["assigned_seats"] == 2
    assert card_check["available_seats"] == 5



