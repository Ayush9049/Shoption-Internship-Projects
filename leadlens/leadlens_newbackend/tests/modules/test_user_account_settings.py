import uuid
import pytest
import pytest_asyncio
from datetime import timedelta
from httpx import AsyncClient
from sqlalchemy import select, delete

from app.core.database import tenant_db_manager
from app.core.datetime_utils import now_ist
from app.core.security import create_access_token
from app.modules.hierarchy.models import Permission, PermissionScope
from app.modules.hierarchy.schemas import PermissionWithScope
from app.modules.hierarchy.service import create_designation, set_designation_permissions
from app.modules.payment_flow.service import activate_subscription, clear_org_features_cache, seed_plans_and_pricing
from app.modules.tenant_users.models import RefreshToken, TenantUserStatus, User


@pytest_asyncio.fixture
async def setup_account_settings_tenant(client: AsyncClient, db_session):
    """Registers & approves a tenant org, seeds plans, activates subscription, and returns (org_id, super_admin_id, token, org_code)."""
    await seed_plans_and_pricing(db_session)
    await db_session.commit()

    uid = uuid.uuid4().hex[:6]
    email = f"acct_admin_{uid}@testcorp.com"
    digits_part = f"{abs(hash(uid)) % 9000 + 1000}"
    gst = f"27AAAAD{digits_part}A1Z5"

    reg_res = await client.post("/register", json={
        "org_name": f"Acct Corp {uid}",
        "gst_number": gst,
        "contact_name": "Account SuperAdmin",
        "email": email,
        "phone": "+919876540000",
    })
    assert reg_res.status_code in (200, 201), reg_res.text
    req_id = reg_res.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token_owner = owner_login.json()["access_token"]

    approve_res = await client.post(
        f"/owner/registrations/{req_id}/approve",
        headers={"Authorization": f"Bearer {token_owner}"},
    )
    assert approve_res.status_code == 200, approve_res.text
    org_id = approve_res.json()["organization_id"]
    org_code = approve_res.json()["org_code"]

    await activate_subscription(db_session, org_id, amount=999.00, gateway="mock")
    await db_session.commit()
    clear_org_features_cache(org_id)

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        admin_res = await tenant_session.execute(select(User).where(User.email == email))
        super_admin = admin_res.scalar_one()
        super_admin.plan_id = 2
        super_admin.status = TenantUserStatus.ACTIVE
        await tenant_session.commit()
        admin_id = super_admin.id

    token = create_access_token({
        "sub": str(admin_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "super_admin",
    })
    return org_id, admin_id, token, org_code


@pytest.mark.asyncio
async def test_permissions_catalog_auto_seeds_new_keys(client: AsyncClient, db_session, setup_account_settings_tenant):
    """Existing tenant DB missing new permission keys gets them auto-seeded on GET /admin/permissions."""
    org_id, _, token, _ = setup_account_settings_tenant
    headers = {"Authorization": f"Bearer {token}"}

    # Delete the new keys to simulate an older provisioned tenant DB
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        await tenant_session.execute(
            delete(Permission).where(Permission.key.in_(["update_user_details", "change_user_password"]))
        )
        await tenant_session.commit()

    res = await client.get("/admin/permissions", headers=headers)
    assert res.status_code == 200, res.text
    keys = {p["key"] for p in res.json()}
    assert "update_user_details" in keys
    assert "change_user_password" in keys


@pytest.mark.asyncio
async def test_update_user_details_and_employee_profile_fields(client: AsyncClient, db_session, setup_account_settings_tenant):
    """Super Admin can update profile, phones, designation, reporting manager, master_duration_hours, and plan_id."""
    org_id, admin_id, token, _ = setup_account_settings_tenant
    headers = {"Authorization": f"Bearer {token}"}

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        desig_mgr = await create_designation(tenant_session, "Team Lead", level=2)
        desig_rep = await create_designation(tenant_session, "Inside Sales", level=3)
        await tenant_session.commit()
        desig_mgr_id = desig_mgr.id
        desig_rep_id = desig_rep.id

    sfx = uuid.uuid4().hex[:6]
    mgr_res = await client.post("/admin/users", json={
        "full_name": "Lead Manager",
        "email": f"lead.mgr.{sfx}@testcorp.com",
        "phone": f"99{sfx[:8]}",
        "company_phone": f"99{sfx[:8]}",
        "designation_id": desig_mgr_id,
        "reports_to_user_id": admin_id,
        "password": "Password123!",
    }, headers=headers)
    assert mgr_res.status_code == 201, mgr_res.text
    mgr_id = mgr_res.json()["id"]

    rep_res = await client.post("/admin/users", json={
        "full_name": "Target Rep",
        "email": f"target.rep.{sfx}@testcorp.com",
        "phone": f"88{sfx[:8]}",
        "company_phone": f"88{sfx[:8]}",
        "designation_id": desig_rep_id,
        "reports_to_user_id": admin_id,
        "password": "Password123!",
        "master_duration_hours": 2,
    }, headers=headers)
    assert rep_res.status_code == 201, rep_res.text
    rep_id = rep_res.json()["id"]

    # Update via PATCH /admin/users/{id}
    patch_res = await client.patch(
        f"/admin/users/{rep_id}",
        json={
            "full_name": "Target Rep Updated",
            "email": f"target.updated.{sfx}@testcorp.com",
            "company_phone": "8800112244",
            "personal_phone": "7700112244",
            "designation_id": desig_mgr_id,
            "reports_to_user_id": mgr_id,
            "master_duration_hours": 6,
            "plan_id": 2,
        },
        headers=headers,
    )
    assert patch_res.status_code == 200, patch_res.text
    updated = patch_res.json()
    assert updated["full_name"] == "Target Rep Updated"
    assert updated["email"] == f"target.updated.{sfx}@testcorp.com"
    assert updated["company_phone"] == "8800112244"
    assert updated["phone"] == "8800112244"
    assert updated["personal_phone"] == "7700112244"
    assert updated["designation_id"] == desig_mgr_id
    assert updated["designation_title"] == "Team Lead"
    assert updated["reports_to_user_id"] == mgr_id
    assert updated["master_duration_hours"] == 6
    assert updated["plan_id"] == 2

    # Update with float duration (e.g. 1.5 hours)
    patch_float = await client.patch(
        f"/admin/users/{rep_id}",
        json={"master_duration_hours": 1.5},
        headers=headers,
    )
    assert patch_float.status_code == 200, patch_float.text
    assert patch_float.json()["master_duration_hours"] == 1.5

    # Check progress endpoint returns 1.5
    prog_res = await client.get(f"/admin/users/{rep_id}/duration-progress", headers=headers)
    assert prog_res.status_code == 200, prog_res.text
    assert prog_res.json()["master_duration_hours"] == 1.5

    # Duplicate email conflict check
    dup_res = await client.patch(
        f"/admin/users/{rep_id}",
        json={"email": f"lead.mgr.{sfx}@testcorp.com"},
        headers=headers,
    )
    assert dup_res.status_code == 409

    # Cycle check: mgr reporting to rep
    cycle_res = await client.patch(
        f"/admin/users/{mgr_id}",
        json={"reports_to_user_id": rep_id},
        headers=headers,
    )
    assert cycle_res.status_code == 400

    # Verify GET /admin/employees/{id} reflects newly exposed fields
    detail_res = await client.get(f"/admin/employees/{rep_id}", headers=headers)
    assert detail_res.status_code == 200, detail_res.text
    detail = detail_res.json()
    assert detail["company_phone"] == "8800112244"
    assert detail["personal_phone"] == "7700112244"
    assert detail["master_duration_hours"] == 1.5
    assert detail["role"] == "employee"
    assert detail["plan"]["id"] == 2
    assert detail["reporting_manager"]["id"] == mgr_id


@pytest.mark.asyncio
async def test_permission_boundaries_for_details_and_password(client: AsyncClient, db_session, setup_account_settings_tenant):
    """Verifies strict separation and team-scoping for update_user_details and change_user_password."""
    org_id, admin_id, token, org_code = setup_account_settings_tenant
    admin_headers = {"Authorization": f"Bearer {token}"}

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        desig_details_only = await create_designation(tenant_session, "HR Updater", level=2)
        await set_designation_permissions(
            tenant_session,
            desig_details_only.id,
            permissions=[PermissionWithScope(permission_key="update_user_details", scope=PermissionScope.TEAM)],
        )

        desig_pw_only = await create_designation(tenant_session, "Password Resetter", level=2)
        await set_designation_permissions(
            tenant_session,
            desig_pw_only.id,
            permissions=[PermissionWithScope(permission_key="change_user_password", scope=PermissionScope.ALL)],
        )

        desig_basic = await create_designation(tenant_session, "Rep", level=3)
        await tenant_session.commit()
        desig_details_id = desig_details_only.id
        desig_pw_id = desig_pw_only.id
        desig_basic_id = desig_basic.id

    hr_res = await client.post("/admin/users", json={
        "full_name": "HR Manager",
        "email": "hr.mgr@testcorp.com",
        "phone": "9111111111",
        "company_phone": "9111111111",
        "designation_id": desig_details_id,
        "reports_to_user_id": admin_id,
        "password": "Password123!",
    }, headers=admin_headers)
    assert hr_res.status_code == 201, hr_res.text
    hr_id = hr_res.json()["id"]

    sub_res = await client.post("/admin/users", json={
        "full_name": "HR Sub Rep",
        "email": "sub.rep@testcorp.com",
        "phone": "9222222222",
        "company_phone": "9222222222",
        "designation_id": desig_basic_id,
        "reports_to_user_id": hr_id,
        "password": "OldPassword123!",
    }, headers=admin_headers)
    assert sub_res.status_code == 201, sub_res.text
    sub_id = sub_res.json()["id"]

    outsider_res = await client.post("/admin/users", json={
        "full_name": "Outsider Rep",
        "email": "outsider@testcorp.com",
        "phone": "9333333333",
        "company_phone": "9333333333",
        "designation_id": desig_basic_id,
        "reports_to_user_id": admin_id,
        "password": "Password123!",
    }, headers=admin_headers)
    assert outsider_res.status_code == 201, outsider_res.text
    outsider_id = outsider_res.json()["id"]

    pw_admin_res = await client.post("/admin/users", json={
        "full_name": "Security Resetter",
        "email": "sec.admin@testcorp.com",
        "phone": "9444444444",
        "company_phone": "9444444444",
        "designation_id": desig_pw_id,
        "reports_to_user_id": admin_id,
        "password": "Password123!",
    }, headers=admin_headers)
    assert pw_admin_res.status_code == 201, pw_admin_res.text
    pw_admin_id = pw_admin_res.json()["id"]

    # Insert an active refresh token for sub_rep
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        tenant_session.add(
            RefreshToken(
                user_id=sub_id,
                token_hash="dummy-active-refresh-token-hash",
                expires_at=now_ist() + timedelta(days=7),
            )
        )
        await tenant_session.commit()

    hr_headers = {
        "Authorization": f"Bearer {create_access_token({'sub': str(hr_id), 'tenant_id': org_id, 'scope': 'full_access', 'role': 'employee'})}"
    }
    pw_headers = {
        "Authorization": f"Bearer {create_access_token({'sub': str(pw_admin_id), 'tenant_id': org_id, 'scope': 'full_access', 'role': 'employee'})}"
    }

    # HR manager (update_user_details: team) can load sub_rep details & update details + master duration
    assert (await client.get(f"/admin/employees/{sub_id}", headers=hr_headers)).status_code == 200
    assert (await client.patch(f"/admin/users/{sub_id}", json={"master_duration_hours": 5}, headers=hr_headers)).status_code == 200

    # HR manager CANNOT update outsider (team scope)
    assert (await client.patch(f"/admin/users/{outsider_id}", json={"master_duration_hours": 5}, headers=hr_headers)).status_code == 403

    # HR manager CANNOT change password (no change_user_password permission)
    assert (
        await client.patch(
            f"/admin/users/{sub_id}/password",
            json={"new_password": "NewPassword999!", "send_email": False},
            headers=hr_headers,
        )
    ).status_code == 403

    # Security Resetter (change_user_password: all) CANNOT update details
    assert (await client.patch(f"/admin/users/{sub_id}", json={"full_name": "Nope"}, headers=pw_headers)).status_code == 403

    # Security Resetter CAN reset password without sending email, and active refresh tokens are revoked
    pw_res = await client.patch(
        f"/admin/users/{sub_id}/password",
        json={"new_password": "NewPassword999!", "send_email": False},
        headers=pw_headers,
    )
    assert pw_res.status_code == 200, pw_res.text

    # Verify old password fails & new password works on /auth/login
    bad_login = await client.post(
        "/auth/login",
        json={"email": "sub.rep@testcorp.com", "password": "OldPassword123!", "org_code": org_code},
    )
    assert bad_login.status_code in (401, 403)

    good_login = await client.post(
        "/auth/login",
        json={"email": "sub.rep@testcorp.com", "password": "NewPassword999!", "org_code": org_code},
    )
    assert good_login.status_code == 200, good_login.text

    # Verify the previous refresh token was revoked
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        rt_res = await tenant_session.execute(
            select(RefreshToken).where(RefreshToken.token_hash == "dummy-active-refresh-token-hash")
        )
        rt = rt_res.scalar_one()
        assert rt.revoked_at is not None
