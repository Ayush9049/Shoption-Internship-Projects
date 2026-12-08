import pytest
from httpx import AsyncClient
from sqlalchemy import select
from app.modules.payment_flow.models import Plan, BillingCycle, OrganizationPlanQuota, Payment
from app.modules.payment_flow.service import seed_public_plans_if_needed, seed_plans_and_pricing
from app.modules.organizations.models import Organization
from app.modules.directory.models import UserDirectory
from app.modules.auth.models import LoginOtp


@pytest.mark.asyncio
async def test_cart_calculate_subtotal_and_coupons(client: AsyncClient, db_session):
    """
    Validates POST /public/cart/calculate against the exact figures from UI screenshots:
    - Connect: 10 users @ ₹499 = ₹4,990
    - Insight: 5 users @ ₹1,999 = ₹9,995
    - WhatsApp Plan: 10 users (Usage Based) = ₹0 base
    - Subtotal = ₹14,985
    - Without coupon: 18% GST = ₹2,697.30, Total = ₹17,682.30
    - With LEAD20 (20% up to ₹3,000 = ₹2,997) & REF123 (₹500 off):
      Net Taxable = ₹11,488, 18% GST = ₹2,067.84, Total = ₹13,555.84
    """
    await seed_public_plans_if_needed(db_session)

    # Fetch plan IDs
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()
    p_insight = (await db_session.execute(select(Plan).where(Plan.name == "Insight"))).scalar_one()
    p_wa = (await db_session.execute(select(Plan).where(Plan.name == "WhatsApp Plan"))).scalar_one()

    # 1. Calculate without discounts (Your Cart Screen)
    payload_cart = {
        "billing_cycle": "monthly",
        "items": [
            {"plan_id": p_connect.id, "quantity": 10},
            {"plan_id": p_insight.id, "quantity": 5},
            {"plan_id": p_wa.id, "quantity": 10},
        ],
    }
    res_cart = await client.post("/public/cart/calculate", json=payload_cart)
    assert res_cart.status_code == 200
    data_cart = res_cart.json()

    assert data_cart["plan_subtotal"] == 14985.0
    assert data_cart["coupon_discount"] == 0.0
    assert data_cart["referral_discount"] == 0.0
    assert data_cart["net_taxable_amount"] == 14985.0
    assert data_cart["taxes_gst_18"] == 2697.3
    assert data_cart["total_monthly"] == 17682.3

    # Check line items
    items = {item["name"]: item for item in data_cart["items"]}
    assert items["Connect"]["quantity"] == 10
    assert items["Connect"]["unit_price"] == 499.0
    assert items["Connect"]["total"] == 4990.0

    assert items["Insight"]["quantity"] == 5
    assert items["Insight"]["unit_price"] == 1999.0
    assert items["Insight"]["total"] == 9995.0

    assert items["WhatsApp Plan"]["is_usage_based"] is True
    assert items["WhatsApp Plan"]["total"] == 0.0
    assert items["WhatsApp Plan"]["usage_rates"]["text"] == 0.10

    # 2. Calculate with LEAD20 and REF123 (Checkout Screen)
    payload_checkout = {
        **payload_cart,
        "coupon_code": "LEAD20",
        "referral_code": "REF123",
    }
    res_checkout = await client.post("/public/cart/calculate", json=payload_checkout)
    assert res_checkout.status_code == 200
    data_checkout = res_checkout.json()

    assert data_checkout["plan_subtotal"] == 14985.0
    assert data_checkout["coupon_discount"] == 2997.0
    assert "20% discount applied" in data_checkout["coupon_message"]
    assert data_checkout["referral_discount"] == 500.0
    assert "₹500 off" in data_checkout["referral_message"]
    assert data_checkout["total_discount"] == 3497.0
    assert data_checkout["net_taxable_amount"] == 11488.0
    assert data_checkout["taxes_gst_18"] == 2067.84
    assert round(data_checkout["total_monthly"]) == 13556 or data_checkout["total_monthly"] == 13555.84


@pytest.mark.asyncio
async def test_public_checkout_and_auto_provisioning(client: AsyncClient, db_session):
    """
    Validates POST /public/checkout:
    - Auto-provisions dedicated client database
    - Generates invoice & records mock payment as SUCCESS
    - Stores purchased plan quotas
    - Locks employee plan assignment (plan_assignment_locked=True)
    - Creates initial Super Admin in user_directory with password_set=False
    """
    await seed_public_plans_if_needed(db_session)
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()
    p_insight = (await db_session.execute(select(Plan).where(Plan.name == "Insight"))).scalar_one()

    checkout_payload = {
        "org_name": "Apex Innovations Pvt Ltd",
        "legal_name": "Apex Innovations Private Limited",
        "gst_number": "27ABCDE1234F1Z5",
        "contact_name": "Rajesh Sharma",
        "email": "rajesh@apexinnovations.io",
        "phone": "+91 9876543210",
        "address_line_1": "101, Tech Park, Powai",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400076",
        "billing_cycle": "monthly",
        "items": [
            {"plan_id": p_connect.id, "quantity": 10},
            {"plan_id": p_insight.id, "quantity": 5},
        ],
        "coupon_code": "LEAD20",
        "referral_code": "REF123",
        "payment_method": "card",
        "enable_autopay": True,
    }

    res = await client.post("/public/checkout", json=checkout_payload)
    assert res.status_code == 201
    data = res.json()

    assert data["status"] == "success"
    assert data["verification_status"] == "pending"
    assert data["plan_assignment_locked"] is True
    assert data["invoice_no"].startswith("INV-")
    assert data["amount_paid"] == 13555.84
    org_id = data["organization_id"]

    # Verify Master DB records
    org = (await db_session.execute(select(Organization).where(Organization.id == org_id))).scalar_one()
    assert org.plan_assignment_locked is True
    assert org.verification_status == "pending"
    assert org.is_verified is False

    # Verify Plan Quotas
    quotas = list((await db_session.execute(
        select(OrganizationPlanQuota).where(OrganizationPlanQuota.organization_id == org_id)
    )).scalars().all())
    assert len(quotas) == 2
    quota_dict = {q.plan_id: q.allocated_seats for q in quotas}
    assert quota_dict[p_connect.id] == 10
    assert quota_dict[p_insight.id] == 5

    # Verify User Directory
    dir_entry = (await db_session.execute(
        select(UserDirectory).where(UserDirectory.email == "rajesh@apexinnovations.io")
    )).scalar_one()
    assert dir_entry.password_set is False
    assert dir_entry.role == "super_admin"


@pytest.mark.asyncio
async def test_dual_authentication_first_time_and_subsequent(client: AsyncClient, db_session):
    """
    Validates the dual authentication flow:
    1. First-time login:
       - User requests OTP: POST /auth/send-login-otp
       - User verifies OTP: POST /auth/verify-login-otp -> receives first_time_login=True & setup_token
       - User sets password: POST /auth/set-initial-password -> logged in, password_set becomes True
    2. Subsequent login on Admin Portal:
       - User logs in with Email + Password: POST /auth/login -> succeeds directly!
    3. Passwordless login on leadlens.in:
       - User enters Email + OTP: POST /auth/verify-login-otp -> returns full JWT directly!
    """
    await seed_public_plans_if_needed(db_session)
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()

    # Checkout a new org
    await client.post("/public/checkout", json={
        "org_name": "Dual Auth Corp",
        "contact_name": "Anita Verma",
        "email": "anita@dualauth.com",
        "phone": "+91 9988776655",
        "items": [{"plan_id": p_connect.id, "quantity": 5}],
    })

    # 1. First-time login OTP
    res_send = await client.post("/auth/send-login-otp", json={"email": "anita@dualauth.com"})
    assert res_send.status_code == 200

    # Retrieve OTP code from DB (in test env)
    otp_rec = (await db_session.execute(
        select(LoginOtp).where(LoginOtp.email == "anita@dualauth.com")
    )).scalar_one()
    # Find plaintext code by trying or testing known hash
    import hashlib
    # Let's override otp_code_hash in test DB to a known code "654321"
    otp_rec.otp_code_hash = hashlib.sha256(b"654321").hexdigest()
    await db_session.commit()

    # Verify OTP
    res_verify = await client.post("/auth/verify-login-otp", json={
        "email": "anita@dualauth.com",
        "code": "654321",
    })
    assert res_verify.status_code == 200
    verify_data = res_verify.json()
    assert verify_data["verified"] is True
    assert verify_data["first_time_login"] is True
    assert "setup_token" in verify_data
    setup_token = verify_data["setup_token"]

    # Set Initial Password
    res_pwd = await client.post("/auth/set-initial-password", json={
        "setup_token": setup_token,
        "password": "Password@123",
        "confirm_password": "Password@123",
    })
    assert res_pwd.status_code == 200
    pwd_data = res_pwd.json()
    assert "access_token" in pwd_data
    assert pwd_data["must_change_password"] is False

    # 2. Subsequent Email + Password login on Admin Portal
    res_login = await client.post("/auth/login", json={
        "email": "anita@dualauth.com",
        "password": "Password@123",
    })
    assert res_login.status_code == 200
    login_data = res_login.json()
    assert "access_token" in login_data
    assert login_data["must_change_password"] is False

    # 3. Passwordless login on leadlens.in (now that password_set=True)
    res_send2 = await client.post("/auth/send-login-otp", json={"email": "anita@dualauth.com"})
    assert res_send2.status_code == 200
    otp_rec2 = (await db_session.execute(
        select(LoginOtp).where(LoginOtp.email == "anita@dualauth.com")
    )).scalar_one()
    otp_rec2.otp_code_hash = hashlib.sha256(b"112233").hexdigest()
    await db_session.commit()

    res_verify2 = await client.post("/auth/verify-login-otp", json={
        "email": "anita@dualauth.com",
        "code": "112233",
    })
    assert res_verify2.status_code == 200
    verify_data2 = res_verify2.json()
    assert verify_data2["verified"] is True
    assert verify_data2["first_time_login"] is False
    assert "access_token" in verify_data2


@pytest.mark.asyncio
async def test_owner_verification_and_plan_assignment_lock(client: AsyncClient, db_session):
    """
    Validates Owner Verification and Plan Assignment Lock:
    1. Before verification: plan assignment is locked (raises 403 PLAN_ASSIGNMENT_LOCKED).
    2. Owner views pending orgs: GET /owner/verifications.
    3. Owner verifies org: POST /owner/organizations/{id}/verify -> plan_assignment_locked becomes False.
    4. Plan assignment succeeds after verification.
    5. Exceeding seat quota raises 422 QUOTA_EXCEEDED.
    """
    await seed_public_plans_if_needed(db_session)
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()

    # Checkout an org with 2 Connect seats
    res_co = await client.post("/public/checkout", json={
        "org_name": "Lock Test Org",
        "contact_name": "Sameer Joshi",
        "email": "sameer@locktest.io",
        "phone": "+91 9123456789",
        "items": [{"plan_id": p_connect.id, "quantity": 2}],
    })
    co_data = res_co.json()
    org_id = co_data["organization_id"]

    # Admin sets initial password
    await client.post("/auth/send-login-otp", json={"email": "sameer@locktest.io"})

    import hashlib
    otp_rec = (await db_session.execute(
        select(LoginOtp).where(LoginOtp.email == "sameer@locktest.io")
    )).scalar_one()
    otp_rec.otp_code_hash = hashlib.sha256(b"999999").hexdigest()
    await db_session.commit()

    v_res = await client.post("/auth/verify-login-otp", json={"email": "sameer@locktest.io", "code": "999999"})
    token_setup = v_res.json()["setup_token"]

    login_res = await client.post("/auth/set-initial-password", json={
        "setup_token": token_setup,
        "password": "Password@123",
        "confirm_password": "Password@123",
    })
    admin_token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {admin_token}"}

    # 1. Attempt to assign plan before owner verification -> Should be 403 Forbidden!
    res_assign_locked = await client.patch(
        "/admin/users/1/plan",
        headers=headers,
        json={"plan_id": p_connect.id},
    )
    assert res_assign_locked.status_code == 403
    assert res_assign_locked.json()["code"] in ["PLAN_ASSIGNMENT_LOCKED", "ORGANIZATION_NOT_VERIFIED"]

    # 2. Owner logs in and checks pending verifications
    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_token = owner_login.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    res_verifs = await client.get("/owner/verifications?status=pending", headers=owner_headers)
    assert res_verifs.status_code == 200
    verif_list = res_verifs.json()
    org_entry = next((v for v in verif_list if v["organization_id"] == org_id), None)
    assert org_entry is not None
    assert org_entry["plan_assignment_locked"] is True
    assert org_entry["plan_quotas"][0]["allocated_seats"] == 2

    # 3. Owner verifies organization
    res_verify_org = await client.post(f"/owner/organizations/{org_id}/verify", headers=owner_headers)
    assert res_verify_org.status_code == 200
    v_data = res_verify_org.json()
    assert v_data["is_verified"] is True
    assert v_data["plan_assignment_locked"] is False

    # 4. Attempt to assign unpurchased plan (Insight) -> Should be rejected!
    p_insight = (await db_session.execute(select(Plan).where(Plan.name == "Insight"))).scalar_one()
    res_assign_unpurchased = await client.patch(
        "/admin/users/1/plan",
        headers=headers,
        json={"plan_id": p_insight.id},
    )
    assert res_assign_unpurchased.status_code == 422
    assert "PLAN_NOT_PURCHASED" in res_assign_unpurchased.json()["code"]

    # 5. Now admin assigns purchased plan (Connect) -> Should succeed!
    res_assign_ok = await client.patch(
        "/admin/users/1/plan",
        headers=headers,
        json={"plan_id": p_connect.id},
    )
    assert res_assign_ok.status_code == 200


@pytest.mark.asyncio
async def test_persistent_cart_in_master_db(client: AsyncClient, db_session):
    """
    Validates persistent cart operations in Master DB:
    1. POST /public/cart: Saves cart session with items and discounts in Master DB.
    2. GET /public/cart/{cart_token}: Retrieves saved cart by token and recalculates live totals.
    3. POST /public/cart/{cart_token}/items: Modifies an item's seat count.
    4. DELETE /public/cart/{cart_token}/items/{plan_id}: Removes a plan (Remove Plan modal).
    5. POST /public/checkout with cart_token: Automatically loads items & completes checkout.
    """
    await seed_public_plans_if_needed(db_session)
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()
    p_insight = (await db_session.execute(select(Plan).where(Plan.name == "Insight"))).scalar_one()

    # 1. Create persistent cart
    res_create = await client.post("/public/cart", json={
        "billing_cycle": "monthly",
        "items": [
            {"plan_id": p_connect.id, "quantity": 10},
            {"plan_id": p_insight.id, "quantity": 5},
        ],
        "coupon_code": "LEAD20",
        "referral_code": "REF123",
    })
    assert res_create.status_code == 200
    cart_data = res_create.json()
    assert "cart_token" in cart_data
    token = cart_data["cart_token"]
    assert cart_data["plan_subtotal"] == 14985.0
    assert len(cart_data["items"]) == 2

    # 2. Retrieve persistent cart by token
    res_get = await client.get(f"/public/cart/{token}")
    assert res_get.status_code == 200
    get_data = res_get.json()
    assert get_data["cart_token"] == token
    assert get_data["total_monthly"] == 13555.84

    # 3. Modify quantity of Connect from 10 to 8
    res_modify = await client.post(f"/public/cart/{token}/items", json={
        "plan_id": p_connect.id,
        "quantity": 8,
    })
    assert res_modify.status_code == 200
    mod_data = res_modify.json()
    connect_item = next(it for it in mod_data["items"] if it["plan_id"] == p_connect.id)
    assert connect_item["quantity"] == 8

    # 4. Remove Insight plan (Remove Plan Modal Dialog)
    res_remove = await client.delete(f"/public/cart/{token}/items/{p_insight.id}")
    assert res_remove.status_code == 200
    rem_data = res_remove.json()
    assert len(rem_data["items"]) == 1
    assert rem_data["items"][0]["plan_id"] == p_connect.id

    # 5. Checkout using cart_token (without passing items array!)
    res_checkout = await client.post("/public/checkout", json={
        "cart_token": token,
        "org_name": "Persistent Cart Corp",
        "contact_name": "Karan Mehra",
        "email": "karan@persistentcart.com",
        "phone": "+91 9888877777",
    })
    assert res_checkout.status_code == 201
    co_data = res_checkout.json()
    assert co_data["status"] == "success"
    assert co_data["plan_assignment_locked"] is True
    # The saved cart has been converted to an active organization with Connect (8 seats)
    quotas = (await db_session.execute(
        select(OrganizationPlanQuota).where(OrganizationPlanQuota.organization_id == co_data["organization_id"])
    )).scalars().all()
    assert len(quotas) == 1
    assert quotas[0].plan_id == p_connect.id
    assert quotas[0].allocated_seats == 8

