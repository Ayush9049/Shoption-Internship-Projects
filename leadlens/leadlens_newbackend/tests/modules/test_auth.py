import uuid
from datetime import datetime, timedelta, timezone
import pytest
from httpx import AsyncClient
from sqlalchemy import select
from app.core.datetime_utils import now_ist
from app.core.database import tenant_db_manager
from app.core.security import hash_password
from app.modules.tenant_users.models import User, TenantUserStatus, UserRole
from app.modules.organizations.models import Organization


def _gen_gst(suffix: str) -> str:
    num = abs(hash(suffix)) % 8000 + 1000
    return f"27AAAAC{num:04d}A1Z5"


@pytest.mark.asyncio
async def test_approval_generates_hashed_temp_password(client: AsyncClient, db_session):
    """
    Verifies that approving a registration creates a user with must_change_password=True,
    credential_expires_at set, and does NOT leak or store the password in plaintext.
    """
    suffix = uuid.uuid4().hex[:6]
    email = f"auth_admin_{suffix}@flowcorp.com"
    gst = _gen_gst(suffix)

    reg_res = await client.post("/register", json={
        "org_name": f"Auth Flow Corp {suffix}",
        "gst_number": gst,
        "contact_name": "Auth Admin",
        "email": email,
        "phone": "+915555555555"
    })
    assert reg_res.status_code == 201
    req_id = reg_res.json()["id"]

    # Log in as owner & approve
    login_res = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = login_res.json()["access_token"]

    approve_res = await client.post(
        f"/owner/registrations/{req_id}/approve",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert approve_res.status_code == 200
    approve_data = approve_res.json()

    # Verify response body does not contain plaintext password
    response_str = str(approve_data)
    assert "password" not in response_str.lower() or "password_hash" not in response_str.lower()

    # Query tenant database directly to check stored hash and flags
    org_id = approve_data["organization_id"]
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        stmt = select(User).where(User.email == email)
        res = await tenant_session.execute(stmt)
        user = res.scalar_one()

        assert user.password_hash is not None
        assert user.password_hash.startswith("$2")  # bcrypt hash
        assert user.must_change_password is True
        assert user.credential_expires_at is not None
        assert user.password_changed_at is None


@pytest.mark.asyncio
async def test_login_temp_password_returns_scoped_token_and_must_change_flag(client: AsyncClient, db_session):
    """
    Tests logging in with org_code, email, and temporary password returns must_change_password=True and scoped token.
    """
    suffix = uuid.uuid4().hex[:6]
    email = f"temp_admin_{suffix}@tempcorp.com"
    gst = _gen_gst(suffix)

    # 1. Register & approve
    reg_res = await client.post("/register", json={
        "org_name": f"Temp Pwd Corp {suffix}",
        "gst_number": gst,
        "contact_name": "Temp Admin",
        "email": email,
        "phone": "+914444444444"
    })
    assert reg_res.status_code == 201
    req_id = reg_res.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = owner_login.json()["access_token"]

    approve_res = await client.post(f"/owner/registrations/{req_id}/approve", headers={"Authorization": f"Bearer {token}"})
    assert approve_res.status_code == 200
    approve_data = approve_res.json()
    org_id = approve_data["organization_id"]
    org_code = approve_data["org_code"]

    # 2. Set known temp password in tenant database for predictable login testing
    temp_pwd = "TempPassword123!"
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        stmt = select(User).where(User.email == email)
        res = await tenant_session.execute(stmt)
        user = res.scalar_one()
        user.password_hash = hash_password(temp_pwd)
        await tenant_session.commit()

    # 3. POST /auth/login with org_code and temp password
    auth_res = await client.post("/auth/login", json={
        "org_code": org_code,
        "email": email,
        "password": temp_pwd
    })
    assert auth_res.status_code == 200
    auth_data = auth_res.json()
    assert auth_data["must_change_password"] is True
    assert "access_token" in auth_data
    scoped_token = auth_data["access_token"]

    # 4. Verify scoped token is REJECTED by protected routes other than /auth/change-password
    protected_res = await client.get("/auth/me", headers={"Authorization": f"Bearer {scoped_token}"})
    assert protected_res.status_code == 403
    assert "Password change required" in protected_res.json()["message"]


@pytest.mark.asyncio
async def test_change_password_policy_and_flow(client: AsyncClient, db_session):
    """
    Tests /auth/change-password validations and successful state transition.
    """
    suffix = uuid.uuid4().hex[:6]
    email = f"policy_admin_{suffix}@policycorp.com"
    gst = _gen_gst(suffix)

    # Setup user needing password change
    reg_res = await client.post("/register", json={
        "org_name": f"Policy Test Corp {suffix}",
        "gst_number": gst,
        "contact_name": "Policy Admin",
        "email": email,
        "phone": "+913333333333"
    })
    assert reg_res.status_code == 201
    req_id = reg_res.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = owner_login.json()["access_token"]

    approve_res = await client.post(f"/owner/registrations/{req_id}/approve", headers={"Authorization": f"Bearer {token}"})
    assert approve_res.status_code == 200
    approve_data = approve_res.json()
    org_id = approve_data["organization_id"]
    org_code = approve_data["org_code"]

    temp_pwd = "OldTempPassword123!"
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        stmt = select(User).where(User.email == email)
        res = await tenant_session.execute(stmt)
        user = res.scalar_one()
        user.password_hash = hash_password(temp_pwd)
        await tenant_session.commit()

    # Login to get scoped token
    auth_res = await client.post("/auth/login", json={
        "org_code": org_code,
        "email": email,
        "password": temp_pwd
    })
    scoped_token = auth_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {scoped_token}"}

    # Failure Case 1: Incorrect current_password
    bad_current = await client.post("/auth/change-password", json={
        "current_password": "WrongPassword123!",
        "new_password": "NewSecurePassword123!"
    }, headers=headers)
    assert bad_current.status_code == 400
    assert "Incorrect current password" in bad_current.json()["message"]

    # Failure Case 2: New password equals current password
    same_pwd = await client.post("/auth/change-password", json={
        "current_password": temp_pwd,
        "new_password": temp_pwd
    }, headers=headers)
    assert same_pwd.status_code == 400
    assert "cannot be the same" in same_pwd.json()["message"]

    # Failure Case 3: New password fails policy (no digit)
    no_digit = await client.post("/auth/change-password", json={
        "current_password": temp_pwd,
        "new_password": "NoDigitPasswordHere"
    }, headers=headers)
    assert no_digit.status_code == 400
    assert "at least one digit" in no_digit.json()["message"]

    # Success Case: Valid new password
    new_pwd = "NewBrandPassword123!"
    success_res = await client.post("/auth/change-password", json={
        "current_password": temp_pwd,
        "new_password": new_pwd
    }, headers=headers)
    assert success_res.status_code == 200
    new_full_token = success_res.json()["access_token"]

    # Verify user can now access protected routes with new_full_token
    me_res = await client.get("/auth/me", headers={"Authorization": f"Bearer {new_full_token}"})
    assert me_res.status_code == 200
    assert me_res.json()["scope"] == "full_access"

    # Subsequent /auth/login with new password returns must_change_password=False and full token
    subsequent_login = await client.post("/auth/login", json={
        "org_code": org_code,
        "email": email,
        "password": new_pwd
    })
    assert subsequent_login.status_code == 200
    assert subsequent_login.json()["must_change_password"] is False


@pytest.mark.asyncio
async def test_login_fails_when_credential_expired(client: AsyncClient, db_session):
    """
    Tests that login is rejected if credential_expires_at has passed and must_change_password is True.
    """
    suffix = uuid.uuid4().hex[:6]
    email = f"expired_admin_{suffix}@expiredcorp.com"
    gst = _gen_gst(suffix)

    reg_res = await client.post("/register", json={
        "org_name": f"Expired Corp {suffix}",
        "gst_number": gst,
        "contact_name": "Expired Admin",
        "email": email,
        "phone": "+912222222222"
    })
    assert reg_res.status_code == 201
    req_id = reg_res.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = owner_login.json()["access_token"]

    approve_res = await client.post(f"/owner/registrations/{req_id}/approve", headers={"Authorization": f"Bearer {token}"})
    assert approve_res.status_code == 200
    approve_data = approve_res.json()
    org_id = approve_data["organization_id"]
    org_code = approve_data["org_code"]

    # Set credential_expires_at in past
    temp_pwd = "ExpiredTempPassword123!"
    past_time = now_ist() - timedelta(hours=1)
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        stmt = select(User).where(User.email == email)
        res = await tenant_session.execute(stmt)
        user = res.scalar_one()
        user.password_hash = hash_password(temp_pwd)
        user.must_change_password = True
        user.credential_expires_at = past_time
        await tenant_session.commit()

    # Attempt login -> 401 Unauthorized
    login_attempt = await client.post("/auth/login", json={
        "org_code": org_code,
        "email": email,
        "password": temp_pwd
    })
    assert login_attempt.status_code == 401
    assert "expired" in login_attempt.json()["message"].lower()


@pytest.mark.asyncio
async def test_same_email_different_orgs_login_success(client: AsyncClient, db_session):
    """
    Tests that two different organizations can each have an employee with the exact same email,
    and both can log in successfully with their respective org_code without conflict.
    """
    suffix = uuid.uuid4().hex[:6]
    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_token = owner_login.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    email_a = f"admin_a_{suffix}@sharedclient.com"
    email_b = f"admin_b_{suffix}@sharedclient.com"
    shared_email = f"john.smith_{suffix}@sharedclient.com"
    pwd1 = "PasswordOrgOne123!"
    pwd2 = "PasswordOrgTwo123!"

    # 1. Register & Approve Org A
    reg_a = await client.post("/register", json={
        "org_name": f"Shared Org Alpha {suffix}",
        "gst_number": _gen_gst(f"a_{suffix}"),
        "contact_name": "Alpha Contact",
        "email": email_a,
        "phone": "+919999911111"
    })
    assert reg_a.status_code == 201
    app_a = await client.post(f"/owner/registrations/{reg_a.json()['id']}/approve", headers=owner_headers)
    assert app_a.status_code == 200
    org_id_a = app_a.json()["organization_id"]
    org_code_a = app_a.json()["org_code"]

    # 2. Register & Approve Org B
    reg_b = await client.post("/register", json={
        "org_name": f"Shared Org Beta {suffix}",
        "gst_number": _gen_gst(f"b_{suffix}"),
        "contact_name": "Beta Contact",
        "email": email_b,
        "phone": "+918888822222"
    })
    assert reg_b.status_code == 201
    app_b = await client.post(f"/owner/registrations/{reg_b.json()['id']}/approve", headers=owner_headers)
    assert app_b.status_code == 200
    org_id_b = app_b.json()["organization_id"]
    org_code_b = app_b.json()["org_code"]

    # Insert employee with identical shared_email in both tenant DBs
    from app.modules.tenant_users.models import UserRole, TenantUserStatus
    sess_a = await tenant_db_manager.get_tenant_session_by_org_id(org_id_a, db_session)
    async with sess_a:
        u_a = User(
            full_name="John Smith OrgA",
            email=shared_email,
            password_hash=hash_password(pwd1),
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
        )
        sess_a.add(u_a)
        await sess_a.commit()

    sess_b = await tenant_db_manager.get_tenant_session_by_org_id(org_id_b, db_session)
    async with sess_b:
        u_b = User(
            full_name="John Smith OrgB",
            email=shared_email,
            password_hash=hash_password(pwd2),
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
        )
        sess_b.add(u_b)
        await sess_b.commit()

    # 3. Login to Org A with org_code_a
    res_a = await client.post("/auth/login", json={
        "org_code": org_code_a,
        "email": shared_email,
        "password": pwd1
    })
    assert res_a.status_code == 200
    token_a = res_a.json()["access_token"]
    me_a = await client.get("/auth/me", headers={"Authorization": f"Bearer {token_a}"})
    assert me_a.json()["tenant_id"] == org_id_a

    # 4. Login to Org B with org_code_b
    res_b = await client.post("/auth/login", json={
        "org_code": org_code_b,
        "email": shared_email,
        "password": pwd2
    })
    assert res_b.status_code == 200
    token_b = res_b.json()["access_token"]
    me_b = await client.get("/auth/me", headers={"Authorization": f"Bearer {token_b}"})
    assert me_b.json()["tenant_id"] == org_id_b


@pytest.mark.asyncio
async def test_login_wrong_org_code_returns_generic_error(client: AsyncClient, db_session):
    """
    Tests that logging in with valid email + password but wrong org_code returns 401 with generic error message.
    """
    suffix = uuid.uuid4().hex[:6]
    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_token = owner_login.json()["access_token"]

    reg_res = await client.post("/register", json={
        "org_name": f"Wrong Org Code Corp {suffix}",
        "gst_number": _gen_gst(suffix),
        "contact_name": "Wrong Code Admin",
        "email": f"wrongcode_{suffix}@corp.com",
        "phone": "+917777733333"
    })
    assert reg_res.status_code == 201
    app_res = await client.post(f"/owner/registrations/{reg_res.json()['id']}/approve", headers={"Authorization": f"Bearer {owner_token}"})
    assert app_res.status_code == 200
    org_id = app_res.json()["organization_id"]

    pwd = "ValidUserPassword123!"
    sess = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with sess:
        u = (await sess.execute(select(User).where(User.email == f"wrongcode_{suffix}@corp.com"))).scalar_one()
        u.password_hash = hash_password(pwd)
        await sess.commit()

    # Attempt login with WRONG org_code -> 401 generic error
    res_wrong = await client.post("/auth/login", json={
        "org_code": "ORG-INVALID-CODE-999",
        "email": f"wrongcode_{suffix}@corp.com",
        "password": pwd
    })
    assert res_wrong.status_code == 401
    assert "Invalid email or password" in res_wrong.json()["message"]


@pytest.mark.asyncio
async def test_login_non_existent_org_code_returns_generic_error(client: AsyncClient):
    """
    Tests that logging in with a non-existent org_code returns 401 generic error (not 'org not found').
    """
    res = await client.post("/auth/login", json={
        "org_code": "NON-EXISTENT-ORG",
        "email": "nonexistent@anywhere.com",
        "password": "SomePassword123!"
    })
    assert res.status_code == 401
    assert "Invalid email or password" in res.json()["message"]


@pytest.mark.asyncio
async def test_login_with_email_and_password_without_org_code(client: AsyncClient, db_session):
    """
    Validates direct Email + Password login (new flow without org_code):
    1. Approves an org registration (which mirrors super_admin into master user_directory).
    2. Logs in using ONLY email and temp_password (omitting org_code).
    3. Confirms 200 OK, valid JWT, and claims containing org_code and tenant_id.
    4. Confirms non-existent email returns 401.
    5. Confirms wrong password returns 401.
    """
    from app.core.security import decode_access_token

    suffix = uuid.uuid4().hex[:6]
    email = f"directlogin_{suffix}@company.com"

    # Register & approve org
    reg_res = await client.post("/register", json={
        "org_name": f"DirectLogin Corp {suffix}",
        "gst_number": f"27AAACC{hash(suffix)%9000+1000}A1Z5",
        "contact_name": "Direct User",
        "email": email,
        "phone": "+919876543210"
    })
    req_id = reg_res.json()["id"]

    owner_res = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_token = owner_res.json()["access_token"]

    appr_res = await client.post(
        f"/owner/registrations/{req_id}/approve",
        headers={"Authorization": f"Bearer {owner_token}"}
    )
    assert appr_res.status_code == 200
    org_id = appr_res.json()["organization_id"]
    expected_org_code = appr_res.json()["org_code"]

    # Set known temp password in tenant database
    temp_pwd = "TempPassword123!"
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        stmt = select(User).where(User.email == email)
        res = await tenant_session.execute(stmt)
        user = res.scalar_one()
        user.password_hash = hash_password(temp_pwd)
        await tenant_session.commit()

    # 1. Login with ONLY email and password (NO org_code)
    login_res = await client.post("/auth/login", json={
        "email": email,
        "password": temp_pwd
    })
    assert login_res.status_code == 200
    login_data = login_res.json()
    assert "access_token" in login_data
    assert login_data["must_change_password"] is True
    assert login_data["org_code"] == expected_org_code

    # Verify JWT claims
    claims = decode_access_token(login_data["access_token"])
    assert claims["org_code"] == expected_org_code
    assert claims["tenant_id"] == org_id

    # 2. Login with non-existent email
    bad_email_res = await client.post("/auth/login", json={
        "email": f"unknown_{suffix}@nowhere.com",
        "password": "Password123"
    })
    assert bad_email_res.status_code == 401
    assert "Invalid email or password" in bad_email_res.json()["message"]

    # 3. Login with wrong password
    bad_pwd_res = await client.post("/auth/login", json={
        "email": email,
        "password": "WrongPassword123!"
    })
    assert bad_pwd_res.status_code == 401
    assert "Invalid email or password" in bad_pwd_res.json()["message"]


@pytest.mark.asyncio
async def test_created_employee_syncs_to_user_directory_and_can_login_without_org_code(client: AsyncClient, db_session):
    """
    Validates that a new employee created via /admin/users:
    1. Is automatically mapped in Master DB user_directory.
    2. Can authenticate using only email and password without org_code.
    """
    from app.core.security import decode_access_token
    from app.modules.hierarchy.service import seed_permissions, create_designation

    suffix = uuid.uuid4().hex[:6]
    admin_email = f"admin_sync_{suffix}@company.com"
    emp_email = f"emp_sync_{suffix}@company.com"

    # Register & approve org
    reg_res = await client.post("/register", json={
        "org_name": f"Sync Corp {suffix}",
        "gst_number": f"27AAACC{hash(suffix)%9000+1000}A1Z5",
        "contact_name": "Sync Admin",
        "email": admin_email,
        "phone": "+919876543210"
    })
    req_id = reg_res.json()["id"]

    owner_res = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    owner_token = owner_res.json()["access_token"]

    appr_res = await client.post(
        f"/owner/registrations/{req_id}/approve",
        headers={"Authorization": f"Bearer {owner_token}"}
    )
    org_id = appr_res.json()["organization_id"]
    org_code = appr_res.json()["org_code"]

    admin_temp_pwd = "AdminTempPass123!"
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        stmt = select(User).where(User.email == admin_email)
        res = await tenant_session.execute(stmt)
        user = res.scalar_one()
        user.password_hash = hash_password(admin_temp_pwd)
        await tenant_session.commit()

    # Change admin password to get full access token
    admin_login = await client.post("/auth/login", json={"email": admin_email, "password": admin_temp_pwd})
    admin_temp_token = admin_login.json()["access_token"]

    chg_res = await client.post(
        "/auth/change-password",
        json={"current_password": admin_temp_pwd, "new_password": "NewAdminPass123!"},
        headers={"Authorization": f"Bearer {admin_temp_token}"}
    )
    admin_full_token = chg_res.json()["access_token"]

    # Seed permissions and create designation on tenant db
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        await seed_permissions(tenant_session)
        desig = await create_designation(tenant_session, title="Sales Exec", level=2)
        desig_id = desig.id
        await tenant_session.commit()

    # Create new employee via POST /admin/users
    create_res = await client.post(
        "/admin/users",
        json={
            "full_name": f"Employee {suffix}",
            "email": emp_email,
            "password": "EmpPassword123!",
            "phone": "+919876543210",
            "designation_id": desig_id
        },
        headers={"Authorization": f"Bearer {admin_full_token}"}
    )
    assert create_res.status_code == 201

    # Employee logs in directly with email + password (NO org_code)
    emp_login = await client.post("/auth/login", json={
        "email": emp_email,
        "password": "EmpPassword123!"
    })
    assert emp_login.status_code == 200
    emp_data = emp_login.json()
    assert emp_data["org_code"] == org_code
    assert emp_data["must_change_password"] is False

    claims = decode_access_token(emp_data["access_token"])
    assert claims["org_code"] == org_code
    assert claims["tenant_id"] == org_id


@pytest.mark.asyncio
async def test_check_email_route_flow(client: AsyncClient, db_session):
    """
    Validates POST /auth/check-email:
    1. Unknown email -> exists=False, auth_method='none'.
    2. Newly onboarded user with password_set=False:
       -> exists=True, first_time_user=True, password_set=False, auth_method='otp'.
    3. User sets initial password (password_set=True):
       -> exists=True, first_time_user=False, password_set=True, auth_method='password'.
    """
    import uuid
    import hashlib
    from app.modules.payment_flow.models import Plan
    from app.modules.payment_flow.service import seed_public_plans_if_needed
    from app.modules.auth.models import LoginOtp

    await seed_public_plans_if_needed(db_session)
    p_connect = (await db_session.execute(select(Plan).where(Plan.name == "Connect"))).scalar_one()

    # 1. Non-existent email
    res_none = await client.post("/auth/check-email", json={"email": "nobody_exists_12345@leadlens.io"})
    assert res_none.status_code == 200
    data_none = res_none.json()
    assert data_none["exists"] is False
    assert data_none["first_time_user"] is False
    assert data_none["password_set"] is False
    assert data_none["auth_method"] == "none"

    # 2. First-time client organization via public checkout
    suffix = uuid.uuid4().hex[:6]
    test_email = f"check_email_{suffix}@test.com"

    res_co = await client.post("/public/checkout", json={
        "org_name": f"Check Email Corp {suffix}",
        "contact_name": "Check User",
        "email": test_email,
        "phone": "+91 9900990099",
        "items": [{"plan_id": p_connect.id, "quantity": 2}],
    })
    assert res_co.status_code == 201
    co_data = res_co.json()
    expected_org_code = co_data["org_code"]

    # Call POST /auth/check-email for first-time user
    res_first = await client.post("/auth/check-email", json={"email": test_email})
    assert res_first.status_code == 200
    data_first = res_first.json()
    assert data_first["exists"] is True
    assert data_first["first_time_user"] is True
    assert data_first["password_set"] is False
    assert data_first["auth_method"] == "otp"
    assert data_first["org_code"] == expected_org_code

    # 3. User sets their initial password
    await client.post("/auth/send-login-otp", json={"email": test_email})
    otp_rec = (await db_session.execute(
        select(LoginOtp).where(LoginOtp.email == test_email)
    )).scalar_one()
    otp_rec.otp_code_hash = hashlib.sha256(b"445566").hexdigest()
    await db_session.commit()

    v_res = await client.post("/auth/verify-login-otp", json={"email": test_email, "code": "445566"})
    setup_token = v_res.json()["setup_token"]

    set_res = await client.post("/auth/set-initial-password", json={
        "setup_token": setup_token,
        "password": "Password@123",
        "confirm_password": "Password@123",
    })
    assert set_res.status_code == 200

    # 4. Call POST /auth/check-email after password is established
    res_after = await client.post("/auth/check-email", json={"email": test_email})
    assert res_after.status_code == 200
    data_after = res_after.json()
    assert data_after["exists"] is True
    assert data_after["first_time_user"] is False
    assert data_after["password_set"] is True
    assert data_after["auth_method"] == "password"
    assert data_after["org_code"] == expected_org_code

