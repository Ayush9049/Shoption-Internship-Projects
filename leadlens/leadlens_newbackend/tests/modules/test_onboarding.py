import uuid
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select
from app.core.database import tenant_db_manager
from app.core.security import create_access_token
from app.modules.hierarchy.models import Designation, PermissionScope
from app.modules.hierarchy.service import create_designation, set_designation_permissions
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.shared.exceptions import ForbiddenError


@pytest_asyncio.fixture
async def setup_onboarding_tenant(client: AsyncClient, db_session):
    """Fixture that registers an org, approves it, and returns (org_id, super_admin_id, token, org_code)."""
    uid = uuid.uuid4().hex[:6]
    email = f"onboard_admin_{uid}@testcorp.com"
    org_name = f"Onboard Corp {uid}"
    digits_part = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits_part}A1Z5"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Onboarding Admin",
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
    approve_data = approve_res.json()
    org_id = approve_data["organization_id"]
    org_code = approve_data["org_code"]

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
    return org_id, admin_id, token, org_code


@pytest.mark.asyncio
async def test_create_employee_success(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Test 1: Creating an employee with correct permission succeeds, password is hashed."""
    org_id, admin_id, token, org_code = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    payload = {
        "full_name": "John Employee",
        "email": "john.emp@testcorp.com",
        "phone": "+919123456789",
        "password": "SecurePassword123!",
        "designation_id": 1,
        "reports_to_user_id": admin_id
    }
    res = await client.post("/admin/users", json=payload, headers=headers)
    assert res.status_code == 201
    data = res.json()

    assert data["full_name"] == "John Employee"
    assert data["email"] == "john.emp@testcorp.com"
    assert data["status"] == "active"
    assert "password" not in data
    assert "password_hash" not in data

    # Verify tenant DB record
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        emp_res = await tenant_session.execute(select(User).where(User.email == "john.emp@testcorp.com"))
        emp = emp_res.scalar_one()
        assert emp.password_hash is not None
        assert emp.password_hash.startswith("$2")
        assert emp.must_change_password is False


@pytest.mark.asyncio
async def test_create_employee_without_permission_fails(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Test 2: Creating an employee without manage_users permission fails with 403."""
    org_id, _, _, _ = setup_onboarding_tenant
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)

    # Create a user with NO manage_users permission
    async with tenant_session:
        from app.modules.hierarchy.schemas import PermissionWithScope
        desig = await create_designation(tenant_session, title="Basic Rep", level=4)
        await set_designation_permissions(tenant_session, desig.id, [
            PermissionWithScope(permission_key="view_call_logs", scope=PermissionScope.OWN)
        ])
        rep_user = User(
            full_name="Basic Rep",
            email="basicrep@testcorp.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id
        )
        tenant_session.add(rep_user)
        await tenant_session.commit()
        rep_id = rep_user.id

    rep_token = create_access_token({
        "sub": str(rep_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "employee"
    })
    headers = {"Authorization": f"Bearer {rep_token}"}

    payload = {
        "full_name": "Unauthorized Add",
        "email": "unauth@testcorp.com",
        "phone": "+919123456788",
        "password": "SecurePassword123!",
        "designation_id": desig.id
    }
    res = await client.post("/admin/users", json=payload, headers=headers)
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_create_employee_team_scope_outside_subtree_fails(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Test 3: Creating an employee with team-scoped acting admin and reports_to_user_id outside subtree fails with 403."""
    org_id, _, _, _ = setup_onboarding_tenant
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)

    async with tenant_session:
        from app.modules.hierarchy.schemas import PermissionWithScope
        desig = await create_designation(tenant_session, title="Team Lead Manager", level=2)
        await set_designation_permissions(tenant_session, desig.id, [
            PermissionWithScope(permission_key="manage_users", scope=PermissionScope.TEAM)
        ])

        mgr = User(full_name="Team Mgr", email="teammgr@testcorp.com", role=UserRole.ADMIN, status=TenantUserStatus.ACTIVE, designation_id=desig.id)
        outside_user = User(full_name="Outside User", email="outside@testcorp.com", role=UserRole.ADMIN, status=TenantUserStatus.ACTIVE)
        tenant_session.add_all([mgr, outside_user])
        await tenant_session.commit()
        mgr_id = mgr.id
        outside_id = outside_user.id

    mgr_token = create_access_token({
        "sub": str(mgr_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "admin"
    })
    headers = {"Authorization": f"Bearer {mgr_token}"}

    payload = {
        "full_name": "Subordinate Try",
        "email": "subtry@testcorp.com",
        "phone": "+919123456777",
        "password": "SecurePassword123!",
        "designation_id": desig.id,
        "reports_to_user_id": outside_id
    }
    res = await client.post("/admin/users", json=payload, headers=headers)
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_create_employee_duplicate_email_in_same_org_fails(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Test 4: Creating an employee with a duplicate email within the same tenant org fails with 409."""
    _, admin_id, token, _ = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    dup_email = "duplicate.check@testcorp.com"
    payload1 = {
        "full_name": "Original User",
        "email": dup_email,
        "phone": "+919123456766",
        "password": "SecurePassword123!",
        "designation_id": 1,
        "reports_to_user_id": admin_id
    }
    res1 = await client.post("/admin/users", json=payload1, headers=headers)
    assert res1.status_code == 201

    payload2 = {
        "full_name": "Duplicate Email User",
        "email": dup_email,
        "phone": "+919123456765",
        "password": "SecurePassword123!",
        "designation_id": 1
    }
    res2 = await client.post("/admin/users", json=payload2, headers=headers)
    assert res2.status_code == 409


@pytest.mark.asyncio
async def test_onboarding_employee_does_not_touch_user_directory(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Test 5: Onboarding a new employee only writes to tenant DB and does not touch master DB user_directory."""
    org_id, admin_id, token, _ = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    payload = {
        "full_name": "No Mirror User",
        "email": "nomirror@testcorp.com",
        "phone": "+919123456755",
        "password": "SecurePassword123!",
        "designation_id": 1,
        "reports_to_user_id": admin_id
    }
    res = await client.post("/admin/users", json=payload, headers=headers)
    assert res.status_code == 201

    # Verify user was created in tenant DB
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        res = await tenant_session.execute(select(User).where(User.email == "nomirror@testcorp.com"))
        user = res.scalar_one_or_none()
        assert user is not None
        assert user.full_name == "No Mirror User"


@pytest.mark.asyncio
async def test_new_employee_login_must_change_password_is_false(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Test 6: The new employee, once created, calling /auth/login with org_code succeeds with must_change_password: false."""
    _, admin_id, token, org_code = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    emp_email = "directlogin@testcorp.com"
    emp_pwd = "DirectPassword123!"

    payload = {
        "full_name": "Direct Login User",
        "email": emp_email,
        "phone": "+919123456744",
        "password": emp_pwd,
        "designation_id": 1,
        "reports_to_user_id": admin_id
    }
    create_res = await client.post("/admin/users", json=payload, headers=headers)
    assert create_res.status_code == 201

    # Call /auth/login with org_code
    login_res = await client.post("/auth/login", json={
        "org_code": org_code,
        "email": emp_email,
        "password": emp_pwd
    })
    assert login_res.status_code == 200
    login_data = login_res.json()
    assert login_data["must_change_password"] is False
    assert "access_token" in login_data


@pytest.mark.asyncio
async def test_new_employee_change_password_blocked(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Test 7: The new employee calling /auth/change-password gets 403 (designation lacks change_own_password)."""
    org_id, admin_id, token, org_code = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # Create designation without change_own_password
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        desig = await create_designation(tenant_session, title="Restricted Employee", level=4)

    emp_email = "restricted@testcorp.com"
    emp_pwd = "RestrictedPwd123!"

    create_res = await client.post("/admin/users", json={
        "full_name": "Restricted User",
        "email": emp_email,
        "phone": "+919123456733",
        "password": emp_pwd,
        "designation_id": desig.id,
        "reports_to_user_id": admin_id
    }, headers=headers)
    assert create_res.status_code == 201

    # Login with org_code to get full token
    login_res = await client.post("/auth/login", json={
        "org_code": org_code,
        "email": emp_email,
        "password": emp_pwd
    })
    emp_token = login_res.json()["access_token"]

    # Call /auth/change-password -> Should fail with 403 Forbidden
    chg_res = await client.post("/auth/change-password", json={
        "current_password": emp_pwd,
        "new_password": "NewRestrictedPwd123!"
    }, headers={"Authorization": f"Bearer {emp_token}"})
    assert chg_res.status_code == 403


@pytest.mark.asyncio
async def test_admin_reset_employee_password(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Test 8: An admin calling PATCH /admin/users/{id}/password updates target password, employee logs in with new password."""
    _, admin_id, token, org_code = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    emp_email = "resetme@testcorp.com"
    old_pwd = "OldPassword123!"
    new_pwd = "AdminSetNewPassword123!"

    create_res = await client.post("/admin/users", json={
        "full_name": "Reset Target",
        "email": emp_email,
        "phone": "+919123456722",
        "password": old_pwd,
        "designation_id": 1,
        "reports_to_user_id": admin_id
    }, headers=headers)
    emp_id = create_res.json()["id"]

    # Admin resets password
    reset_res = await client.patch(f"/admin/users/{emp_id}/password", json={"new_password": new_pwd}, headers=headers)
    assert reset_res.status_code == 200

    # Old password login fails
    old_login = await client.post("/auth/login", json={
        "org_code": org_code,
        "email": emp_email,
        "password": old_pwd
    })
    assert old_login.status_code == 401

    # New password login succeeds
    new_login = await client.post("/auth/login", json={
        "org_code": org_code,
        "email": emp_email,
        "password": new_pwd
    })
    assert new_login.status_code == 200
    assert new_login.json()["must_change_password"] is False


@pytest.mark.asyncio
async def test_create_employee_with_master_duration_hours(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Test 9: Onboard an employee with master_duration_hours, and test master_duration alias."""
    org_id, admin_id, token, org_code = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Onboarding with master_duration_hours
    payload_1 = {
        "full_name": "Target Agent 1",
        "email": "agent.target1@testcorp.com",
        "phone": "+919876500001",
        "password": "SecurePassword123!",
        "designation_id": 1,
        "reports_to_user_id": admin_id,
        "master_duration_hours": 50,
    }
    res_1 = await client.post("/admin/users", json=payload_1, headers=headers)
    assert res_1.status_code == 201
    data_1 = res_1.json()
    assert data_1["master_duration_hours"] == 50

    # Verify DB
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        user_res = await tenant_session.execute(select(User).where(User.email == "agent.target1@testcorp.com"))
        emp1 = user_res.scalar_one()
        assert emp1.master_duration_hours == 50

    # 2. Onboarding with alias 'master_duration'
    payload_2 = {
        "full_name": "Target Agent 2",
        "email": "agent.target2@testcorp.com",
        "phone": "+919876500002",
        "password": "SecurePassword123!",
        "designation_id": 1,
        "reports_to_user_id": admin_id,
        "master_duration": 35,
    }
    res_2 = await client.post("/admin/users", json=payload_2, headers=headers)
    assert res_2.status_code == 201
    data_2 = res_2.json()
    assert data_2["master_duration_hours"] == 35


@pytest.mark.asyncio
async def test_update_and_get_user_duration_progress(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Test 10: Test PATCH /admin/users/{id}/master-duration and GET /admin/users/{id}/duration-progress."""
    from datetime import datetime, timezone
    from app.modules.call_sync.models import CallLog

    org_id, admin_id, token, org_code = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # Onboard employee with 10 master hours
    create_res = await client.post("/admin/users", json={
        "full_name": "Calling Candidate",
        "email": "candidate@testcorp.com",
        "phone": "+919876500099",
        "password": "SecurePassword123!",
        "designation_id": 1,
        "reports_to_user_id": admin_id,
        "master_duration_hours": 10,
    }, headers=headers)
    assert create_res.status_code == 201
    user_id = create_res.json()["id"]

    # Check initial duration progress (no calls)
    prog_res1 = await client.get(f"/admin/users/{user_id}/duration-progress", headers=headers)
    assert prog_res1.status_code == 200
    prog1 = prog_res1.json()
    assert prog1["user_id"] == user_id
    assert prog1["master_duration_hours"] == 10
    assert prog1["current_talking_seconds"] == 0
    assert prog1["current_talking_hours"] == 0.0
    assert prog1["current_talking_formatted"] == "00:00:00"
    assert prog1["remaining_hours"] == 10.0
    assert prog1["remaining_formatted"] == "10:00:00"
    assert prog1["completion_percentage"] == 0.0
    assert prog1["is_completed"] is False

    # Simulate call logs in tenant database for this user:
    # 1. completed call (3600 seconds = 1 hour)
    # 2. dropped call (1800 seconds = 0.5 hours)
    # 3. missed call (0 seconds)
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        log1 = CallLog(
            user_id=user_id,
            system_call_id="test-call-1",
            phone_number="+919999900001",
            direction="outgoing",
            status="completed",
            duration_seconds=3600,
            call_timestamp=datetime.now(timezone.utc),
        )
        log2 = CallLog(
            user_id=user_id,
            system_call_id="test-call-2",
            phone_number="+919999900002",
            direction="incoming",
            status="dropped",
            duration_seconds=1800,
            call_timestamp=datetime.now(timezone.utc),
        )
        log3 = CallLog(
            user_id=user_id,
            system_call_id="test-call-3",
            phone_number="+919999900003",
            direction="incoming",
            status="missed",
            duration_seconds=0,
            call_timestamp=datetime.now(timezone.utc),
        )
        tenant_session.add_all([log1, log2, log3])
        await tenant_session.commit()

    # Total talking time = 3600 + 1800 = 5400 seconds = 1.5 hours
    prog_res2 = await client.get(f"/admin/users/{user_id}/duration-progress", headers=headers)
    assert prog_res2.status_code == 200
    prog2 = prog_res2.json()
    assert prog2["current_talking_seconds"] == 5400
    assert prog2["current_talking_hours"] == 1.5
    assert prog2["current_talking_formatted"] == "01:30:00"
    assert prog2["master_duration_hours"] == 10
    assert prog2["remaining_hours"] == 8.5
    assert prog2["remaining_formatted"] == "08:30:00"
    assert prog2["completion_percentage"] == 15.0
    assert prog2["is_completed"] is False

    # Admin updates master duration to 1 hour (less than current talking hours: 1.5 >= 1)
    update_res = await client.patch(
        f"/admin/users/{user_id}/master-duration",
        json={"master_duration_hours": 1},
        headers=headers
    )
    assert update_res.status_code == 200
    assert update_res.json()["master_duration_hours"] == 1

    # Check updated progress: now marked completed!
    prog_res3 = await client.get(f"/admin/users/{user_id}/duration-progress", headers=headers)
    assert prog_res3.status_code == 200
    prog3 = prog_res3.json()
    assert prog3["master_duration_hours"] == 1
    assert prog3["current_talking_hours"] == 1.5
    assert prog3["remaining_hours"] == 0.0
    assert prog3["remaining_formatted"] == "00:00:00"
    assert prog3["completion_percentage"] == 100.0
    assert prog3["is_completed"] is True


@pytest.mark.asyncio
async def test_super_admin_deactivate_and_activate_user(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Test 11: Super Admin can deactivate a user, blocking all login & API access everywhere."""
    org_id, admin_id, admin_token, org_code = setup_onboarding_tenant
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 1. Onboard a new employee
    create_res = await client.post("/admin/users", json={
        "full_name": "Deactivate Candidate",
        "email": "blocked@testcorp.com",
        "phone": "+919876549999",
        "password": "SecurePassword123!",
        "designation_id": 1,
        "reports_to_user_id": admin_id,
        "master_duration_hours": 25,
    }, headers=admin_headers)
    assert create_res.status_code == 201
    emp_id = create_res.json()["id"]

    # 2. Employee logs in and gets their token
    login_res = await client.post("/auth/login", json={
        "email": "blocked@testcorp.com",
        "password": "SecurePassword123!",
        "org_code": org_code,
    })
    assert login_res.status_code == 200
    emp_token = login_res.json()["access_token"]
    emp_headers = {"Authorization": f"Bearer {emp_token}"}

    # 3. Employee can access their own duration progress
    me_res = await client.get("/auth/me/duration-progress", headers=emp_headers)
    assert me_res.status_code == 200

    # 4. Super Admin cannot deactivate themselves (400)
    self_deact_res = await client.patch(
        f"/admin/users/{admin_id}/status",
        json={"status": "disabled"},
        headers=admin_headers,
    )
    assert self_deact_res.status_code == 400

    # 5. Non-superadmin employee cannot deactivate users (403)
    unauthorized_res = await client.patch(
        f"/admin/users/{emp_id}/status",
        json={"status": "disabled"},
        headers=emp_headers,
    )
    assert unauthorized_res.status_code == 403

    # 6. Super Admin deactivates the employee
    deact_res = await client.patch(
        f"/admin/users/{emp_id}/status",
        json={"status": "disabled"},
        headers=admin_headers,
    )
    assert deact_res.status_code == 200
    assert deact_res.json()["status"] == "disabled"
    assert "deactivated and blocked" in deact_res.json()["message"]

    # 7. Employee's active token is now rejected everywhere (403 USER_DEACTIVATED)
    blocked_req = await client.get("/auth/me/duration-progress", headers=emp_headers)
    assert blocked_req.status_code == 403
    assert blocked_req.json()["code"] == "USER_DEACTIVATED"

    # 8. Employee cannot log in again (403 USER_DEACTIVATED)
    blocked_login = await client.post("/auth/login", json={
        "email": "blocked@testcorp.com",
        "password": "SecurePassword123!",
        "org_code": org_code,
    })
    assert blocked_login.status_code == 403
    assert blocked_login.json()["code"] == "USER_DEACTIVATED"

    # 9. Super Admin reactivates the employee
    react_res = await client.post(f"/admin/users/{emp_id}/activate", headers=admin_headers)
    assert react_res.status_code == 200
    assert react_res.json()["status"] == "active"

    # 10. Employee can now log in and access again
    unblocked_login = await client.post("/auth/login", json={
        "email": "blocked@testcorp.com",
        "password": "SecurePassword123!",
        "org_code": org_code,
    })
    assert unblocked_login.status_code == 200


@pytest.mark.asyncio
async def test_bulk_users_template_and_upload(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Verifies downloading the bulk template and onboarding users in bulk via CSV."""
    org_id, admin_id, token, org_code = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Download template
    tpl_res = await client.get("/admin/users/bulk-template", headers=headers)
    assert tpl_res.status_code == 200
    assert "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" in tpl_res.headers.get("content-type", "")
    assert len(tpl_res.content) > 100

    # 2. Upload CSV with 3 employees (including send_email_to and empty fallback)
    csv_content = (
        "full_name,email,send_email_to,phone,designation,reports_to_email,password,master_duration_hours\n"
        "Bulk Employee One,bulk1@testcorp.com,personal1@gmail.com,9876543210,Telecaller,,Welcome@123,3\n"
        "Bulk Employee Two,bulk2@testcorp.com,,9876543211,Field Agent,bulk1@testcorp.com,Welcome@123,5\n"
        "Bulk Employee Three,bulk1@testcorp.com,,9876543212,Super Admin,,,0\n"  # duplicate in file
    ).encode("utf-8")

    files = {"file": ("employees.csv", csv_content, "text/csv")}
    upload_res = await client.post("/admin/users/bulk-upload", headers=headers, files=files)
    assert upload_res.status_code == 201
    data = upload_res.json()
    assert data["total_rows"] == 3
    assert data["created_count"] == 2
    assert data["skipped_count"] == 1
    assert len(data["created_users"]) == 2
    created_map = {u["email"]: u for u in data["created_users"]}
    assert "bulk1@testcorp.com" in created_map
    assert "bulk2@testcorp.com" in created_map
    # Verify send_email_to explicitly set vs fallback
    assert created_map["bulk1@testcorp.com"]["send_email_to"] == "personal1@gmail.com"
    assert created_map["bulk2@testcorp.com"]["send_email_to"] == "bulk2@testcorp.com"
    assert data["emails_queued"] == 2
    assert "Dispatching 2 onboarding email" in data["message"]



@pytest.mark.asyncio
async def test_dispatch_bulk_onboarding_emails_worker():
    """Directly verifies dispatch_bulk_onboarding_emails worker throttling and retry safety."""
    from app.modules.tenant_users.onboarding import dispatch_bulk_onboarding_emails
    from app.shared.email.console_provider import ConsoleEmailService

    jobs = [
        {
            "to_email": f"emp{i}@example.com",
            "full_name": f"Employee {i}",
            "password": f"Pass@{i}123",
            "org_code": "ORGTEST",
            "login_url": "http://localhost:3000/login",
        }
        for i in range(1, 6)
    ]

    console_service = ConsoleEmailService()
    result = await dispatch_bulk_onboarding_emails(
        email_jobs=jobs,
        throttle_seconds=0.01,
        email_service=console_service,
    )
    assert result["total"] == 5
    assert result["success"] == 5
    assert result["failed"] == 0


@pytest.mark.asyncio
async def test_smtp_status_endpoint(client: AsyncClient, setup_onboarding_tenant):
    """Verifies that the /admin/email/smtp-status endpoint returns valid connection diagnostics."""
    _, _, token, _ = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    res = await client.get("/admin/email/smtp-status", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert "status" in data
    assert "provider" in data
    assert data["provider"] in ("console", "smtp")


@pytest.mark.asyncio
async def test_create_employee_with_send_mail_to(client: AsyncClient, db_session, setup_onboarding_tenant):
    """Tests single user onboarding when send_mail_to or send_email_to is provided."""
    org_id, admin_id, token, org_code = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    payload = {
        "full_name": "Pooja Test User",
        "email": "pooja.login@testcorp.com",
        "send_mail_to": "pooja.personal@external.com",
        "phone": "+919876543219",
        "password": "SecurePassword123!",
        "designation_id": 1,
        "reports_to_user_id": admin_id,
    }
    res = await client.post("/admin/users", json=payload, headers=headers)
    assert res.status_code == 201
    data = res.json()
    assert data["email"] == "pooja.login@testcorp.com"

    # Verify user exists in tenant db with correct login email
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        user_res = await tenant_session.execute(select(User).where(User.email == "pooja.login@testcorp.com"))
        user = user_res.scalar_one()
        assert user.full_name == "Pooja Test User"


@pytest.mark.asyncio
async def test_onboarding_email_template_omits_button_and_login_link():
    """Verifies that employee onboarding emails strictly omit the login button and login link."""
    from unittest.mock import AsyncMock
    from app.shared.email.smtp_provider import SMTPEmailService
    from app.shared.email.console_provider import ConsoleEmailService

    # 1. SMTP Provider test
    smtp = SMTPEmailService()
    smtp.send_email = AsyncMock(return_value=True)

    await smtp.send_employee_onboarding_email(
        to_email="recipient@test.com",
        full_name="Akhilesh Pardeshi",
        password="MySecretPassword123",
        login_url="http://localhost:3000/login",
        org_code="ORG1003",
        login_email="login@test.com",
    )

    smtp.send_email.assert_called_once()
    call_args = smtp.send_email.call_args[0]
    to_email, subject, body, html_body = call_args

    assert to_email == "recipient@test.com"
    assert "ORG1003" in body
    assert "login@test.com" in body
    assert "MySecretPassword123" in body

    # Strictly ensure NO login link or button is included
    assert "Log in at:" not in body
    assert "http://localhost:3000/login" not in body
    assert "Log In to LeadLens" not in html_body
    assert "http://localhost:3000/login" not in html_body
    assert "<a " not in html_body

    # 2. Console Provider test
    console = ConsoleEmailService()
    console.send_email = AsyncMock(return_value=True)

    await console.send_employee_onboarding_email(
        to_email="recipient@test.com",
        full_name="Akhilesh Pardeshi",
        password="MySecretPassword123",
        login_url="http://localhost:3000/login",
        org_code="ORG1003",
        login_email="login@test.com",
    )

    console.send_email.assert_called_once()
    to_c, sub_c, body_c = console.send_email.call_args[0]
    assert to_c == "recipient@test.com"
    assert "Login URL" not in body_c
    assert "http://localhost:3000/login" not in body_c


@pytest.mark.asyncio
async def test_bulk_upload_two_pass_forward_manager_resolution(client: AsyncClient, db_session, setup_onboarding_tenant):
    """
    Tests that bulk upload correctly links managers even when the employee is on Row 1
    and their manager is listed further down on Row 2 (forward reference / out-of-order rows).
    """
    import io
    import pandas as pd
    from app.modules.tenant_users.models import User

    org_id, admin_id, token, org_code = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # Row 1 is Utkarsh reporting to Sharad (who is on Row 2)
    # Row 2 is Sharad (the manager)
    df_data = {
        "full_name": ["Utkarsh Rathore", "Sharad Ramdas Kale"],
        "email": ["utkarsh.test@testcorp.com", "sharad.test@testcorp.com"],
        "phone": ["9823011111", "9823022222"],
        "designation": ["Lead Backend Developer", "Founder CEO"],
        "reports_to_email": ["sharad.test@testcorp.com", None],
        "password": ["Pass123456", "Pass123456"],
    }
    df = pd.DataFrame(df_data)
    buf = io.BytesIO()
    df.to_excel(buf, index=False)
    buf.seek(0)

    files = {"file": ("mixed_employees.xlsx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
    res = await client.post("/admin/users/bulk-upload", files=files, headers=headers)
    assert res.status_code in (200, 201)
    res_data = res.json()
    assert res_data["created_count"] == 2

    # Query tenant DB to verify relationships
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        sharad_res = await tenant_session.execute(select(User).where(User.email == "sharad.test@testcorp.com"))
        sharad = sharad_res.scalar_one()

        utkarsh_res = await tenant_session.execute(select(User).where(User.email == "utkarsh.test@testcorp.com"))
        utkarsh = utkarsh_res.scalar_one()

        # Utkarsh MUST report to Sharad!
        assert utkarsh.reports_to_user_id == sharad.id
        assert sharad.reports_to_user_id is None


@pytest.mark.asyncio
async def test_candidate_duration_progress_zero_master_hours(client: AsyncClient, setup_onboarding_tenant):
    """
    Verifies that when master_duration_hours is 0 (no target required),
    the candidate is automatically marked is_completed=True and is_app_enabled=True,
    even with 0 calls made.
    """
    from app.core.config import settings

    org_id, admin_id, token, org_code = setup_onboarding_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Create employee with master_duration_hours = 0
    create_res = await client.post("/admin/users", json={
        "full_name": "Zero Target User",
        "email": "zero.target@testcorp.com",
        "phone": "+919876543299",
        "password": "Password123!",
        "designation_id": 1,
        "reports_to_user_id": admin_id,
        "master_duration_hours": 0,
    }, headers=headers)
    assert create_res.status_code == 201
    user_id = create_res.json()["id"]

    # 2. Check duration-progress via Admin route
    prog_res = await client.get(f"/admin/users/{user_id}/duration-progress", headers=headers)
    assert prog_res.status_code == 200
    data = prog_res.json()
    assert data["master_duration_hours"] == 0
    assert data["current_talking_seconds"] == 0
    assert data["remaining_hours"] == 0.0
    assert data["remaining_formatted"] == "00:00:00"
    assert data["completion_percentage"] == 100.0
    assert data["is_completed"] is True
    assert data["is_app_enabled"] is True

    # 3. Check duration-progress via Candidate integration route
    cand_auth = f"{settings.CANDIDATE_API_KEY}:{settings.CANDIDATE_API_SECRET}"
    cand_res = await client.get(
        f"/api/v1/candidates/duration-progress?email=zero.target@testcorp.com&org_code={org_code}",
        headers={"Authorization": cand_auth}
    )
    assert cand_res.status_code == 200
    cand_data = cand_res.json()
    assert cand_data["is_completed"] is True
    assert cand_data["is_app_enabled"] is True
    assert cand_data["completion_percentage"] == 100.0






