import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select
from app.core.database import tenant_db_manager
from app.core.security import create_access_token, hash_password
from app.modules.hierarchy.models import Designation, DesignationPermission, PermissionScope
from app.modules.hierarchy.service import (
    assign_reporting_line,
    check_permission,
    create_designation,
    delete_designation,
    get_subtree_user_ids,
    set_designation_permissions,
)
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.shared.exceptions import ConflictError, ForbiddenError, ValidationError


import uuid


@pytest_asyncio.fixture
async def setup_tenant_org(client: AsyncClient, db_session):
    """Helper fixture that registers an org, approves it, and returns (org_id, admin_email)."""
    uid = uuid.uuid4().hex[:6]
    email = f"admin_{uid}@testcorp.com"
    org_name = f"Corp {uid}"
    # Generate unique valid GSTIN (15 chars, PAN 4th letter 'C')
    # State code 27 + AAAAC + 4 digits + 1 char + 1 + Z + 5
    digits_part = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits_part}A1Z5"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Hierarchy Admin",
        "email": email,
        "phone": "+919876543210"
    })
    req_id = reg_res.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = owner_login.json()["access_token"]

    approve_res = await client.post(
        f"/owner/registrations/{req_id}/approve",
        headers={"Authorization": f"Bearer {token}"}
    )
    org_id = approve_res.json()["organization_id"]
    return org_id, email


@pytest.mark.asyncio
async def test_org_approval_creates_super_admin_designation(client: AsyncClient, db_session, setup_tenant_org):
    """
    Verifies that org approval automatically creates the system Super Admin designation
    with full 'all' permissions, assigned to the initial super admin user.
    """
    org_id, admin_email = setup_tenant_org
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        stmt = select(User).where(User.email == admin_email)
        user_res = await tenant_session.execute(stmt)
        user = user_res.scalar_one()

        assert user.designation_id is not None
        assert user.designation.title == "Super Admin"
        assert user.designation.is_system is True

        # Verify permission check returns "all" for system designation
        scope = await check_permission(tenant_session, user, "view_call_logs")
        assert scope == "all"


@pytest.mark.asyncio
async def test_create_and_set_designation_permissions(client: AsyncClient, db_session, setup_tenant_org):
    """Tests creating a custom designation and setting permissions via service and API routes."""
    org_id, _ = setup_tenant_org
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)

    async with tenant_session:
        # Create designation
        desig = await create_designation(tenant_session, title="Team Lead", level=2)
        assert desig.id is not None
        assert desig.title == "Team Lead"
        assert desig.is_system is False

        # Set permissions
        from app.modules.hierarchy.schemas import PermissionWithScope
        perms = [
            PermissionWithScope(permission_key="view_call_logs", scope=PermissionScope.TEAM),
            PermissionWithScope(permission_key="play_recordings", scope=PermissionScope.OWN),
        ]
        updated_desig = await set_designation_permissions(tenant_session, desig.id, perms)
        await tenant_session.commit()
        assert len(updated_desig.permissions) == 2


@pytest.mark.asyncio
async def test_modify_or_delete_system_designation_fails(client: AsyncClient, db_session, setup_tenant_org):
    """Tests that modifying or deleting an is_system designation raises ValidationError."""
    org_id, _ = setup_tenant_org
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)

    async with tenant_session:
        stmt = select(Designation).where(Designation.is_system == True)
        res = await tenant_session.execute(stmt)
        sys_desig = res.scalar_one()

        # Attempt permission set on system designation
        with pytest.raises(ValidationError):
            await set_designation_permissions(tenant_session, sys_desig.id, [])

        # Attempt delete system designation
        with pytest.raises(ValidationError):
            await delete_designation(tenant_session, sys_desig.id)


@pytest.mark.asyncio
async def test_delete_in_use_designation_fails(client: AsyncClient, db_session, setup_tenant_org):
    """Tests that deleting a designation currently assigned to a user raises ConflictError."""
    org_id, _ = setup_tenant_org
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)

    async with tenant_session:
        desig = await create_designation(tenant_session, title="Agent", level=3)
        user = User(
            full_name="Agent Joe",
            email="joe@testcorp.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig.id
        )
        tenant_session.add(user)
        await tenant_session.commit()

        # Deleting in-use designation fails
        with pytest.raises(ConflictError):
            await delete_designation(tenant_session, desig.id)

        # Reassign user, then deletion succeeds
        user.designation_id = None
        await tenant_session.commit()

        await delete_designation(tenant_session, desig.id)
        await tenant_session.commit()


@pytest.mark.asyncio
async def test_reporting_line_cycle_check(client: AsyncClient, db_session, setup_tenant_org):
    """Tests that assign_reporting_line rejects circular reporting lines (A -> B, B -> A)."""
    org_id, admin_email = setup_tenant_org
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)

    async with tenant_session:
        # Create User A, User B, Super Admin acting_user
        stmt = select(User).where(User.email == admin_email)
        acting_user = (await tenant_session.execute(stmt)).scalar_one()

        user_a = User(full_name="User A", email="usera@testcorp.com", role=UserRole.EMPLOYEE, status=TenantUserStatus.ACTIVE)
        user_b = User(full_name="User B", email="userb@testcorp.com", role=UserRole.EMPLOYEE, status=TenantUserStatus.ACTIVE)
        tenant_session.add_all([user_a, user_b])
        await tenant_session.commit()

        # Set A reports to B
        await assign_reporting_line(tenant_session, user_id=user_a.id, new_manager_id=user_b.id, acting_user=acting_user)
        await tenant_session.commit()

        # Attempt to set B reports to A -> should fail cycle check
        with pytest.raises(ValidationError):
            await assign_reporting_line(tenant_session, user_id=user_b.id, new_manager_id=user_a.id, acting_user=acting_user)


@pytest.mark.asyncio
async def test_reporting_line_team_scope_check(client: AsyncClient, db_session, setup_tenant_org):
    """
    Tests team-scoped acting user:
    - Succeeds when new_manager_id is in acting_user's subtree
    - Fails (403 Forbidden) when new_manager_id is outside acting_user's subtree
    """
    org_id, _ = setup_tenant_org
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)

    async with tenant_session:
        # 1. Create a Team Lead designation with manage_users scope="team"
        from app.modules.hierarchy.schemas import PermissionWithScope
        desig = await create_designation(tenant_session, title="Team Lead", level=2)
        await set_designation_permissions(tenant_session, desig.id, [
            PermissionWithScope(permission_key="manage_users", scope=PermissionScope.TEAM)
        ])

        # 2. Users: Manager M1 (acting), Subordinate S1 (under M1), Outside O1
        m1 = User(full_name="Manager 1", email="m1@testcorp.com", role=UserRole.ADMIN, status=TenantUserStatus.ACTIVE, designation_id=desig.id)
        s1 = User(full_name="Subordinate 1", email="s1@testcorp.com", role=UserRole.EMPLOYEE, status=TenantUserStatus.ACTIVE)
        o1 = User(full_name="Outside 1", email="o1@testcorp.com", role=UserRole.EMPLOYEE, status=TenantUserStatus.ACTIVE)
        tenant_session.add_all([m1, s1, o1])
        await tenant_session.commit()

        # Put S1 in M1's subtree
        s1.reports_to_user_id = m1.id
        await tenant_session.commit()

        # M1 reassigning S1 to report to M1 itself (in subtree) -> SUCCEEDS
        await assign_reporting_line(tenant_session, user_id=s1.id, new_manager_id=m1.id, acting_user=m1)

        # M1 reassigning S1 to report to O1 (outside M1's subtree) -> FAILS 403 Forbidden
        with pytest.raises(ForbiddenError):
            await assign_reporting_line(tenant_session, user_id=s1.id, new_manager_id=o1.id, acting_user=m1)


@pytest.mark.asyncio
async def test_get_subtree_user_ids_multi_level(client: AsyncClient, db_session, setup_tenant_org):
    r"""
    Tests get_subtree_user_ids with a 3-level, 2-branch hierarchy fixture:
               R (Root)
              /   \
            B1     B2
           /  \     |
         C11  C12  C21
    """
    org_id, _ = setup_tenant_org
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)

    async with tenant_session:
        root = User(full_name="Root", email="root@tree.com", role=UserRole.ADMIN, status=TenantUserStatus.ACTIVE)
        tenant_session.add(root)
        await tenant_session.commit()

        b1 = User(full_name="Branch 1", email="b1@tree.com", role=UserRole.ADMIN, status=TenantUserStatus.ACTIVE, reports_to_user_id=root.id)
        b2 = User(full_name="Branch 2", email="b2@tree.com", role=UserRole.ADMIN, status=TenantUserStatus.ACTIVE, reports_to_user_id=root.id)
        tenant_session.add_all([b1, b2])
        await tenant_session.commit()

        c11 = User(full_name="Child 11", email="c11@tree.com", role=UserRole.EMPLOYEE, status=TenantUserStatus.ACTIVE, reports_to_user_id=b1.id)
        c12 = User(full_name="Child 12", email="c12@tree.com", role=UserRole.EMPLOYEE, status=TenantUserStatus.ACTIVE, reports_to_user_id=b1.id)
        c21 = User(full_name="Child 21", email="c21@tree.com", role=UserRole.EMPLOYEE, status=TenantUserStatus.ACTIVE, reports_to_user_id=b2.id)
        tenant_session.add_all([c11, c12, c21])
        await tenant_session.commit()

        # Test Root subtree (all 6 nodes)
        root_subtree = await get_subtree_user_ids(tenant_session, root.id)
        assert set(root_subtree) == {root.id, b1.id, b2.id, c11.id, c12.id, c21.id}

        # Test Branch 1 subtree (b1, c11, c12)
        b1_subtree = await get_subtree_user_ids(tenant_session, b1.id)
        assert set(b1_subtree) == {b1.id, c11.id, c12.id}

        # Test Branch 2 subtree (b2, c21)
        b2_subtree = await get_subtree_user_ids(tenant_session, b2.id)
        assert set(b2_subtree) == {b2.id, c21.id}

        # Test Leaf node subtree (c11 only)
        c11_subtree = await get_subtree_user_ids(tenant_session, c11.id)
        assert set(c11_subtree) == {c11.id}


@pytest.mark.asyncio
async def test_check_permission_scopes(client: AsyncClient, db_session, setup_tenant_org):
    """
    Tests check_permission:
    - returns scope for granted permission
    - returns None for ungranted permission
    - returns 'all' automatically for system designation
    """
    org_id, admin_email = setup_tenant_org
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)

    async with tenant_session:
        # System user
        sys_user = (await tenant_session.execute(select(User).where(User.email == admin_email))).scalar_one()
        assert await check_permission(tenant_session, sys_user, "export_reports") == "all"

        # Custom designation with limited permissions
        from app.modules.hierarchy.schemas import PermissionWithScope
        desig = await create_designation(tenant_session, title="Analyst", level=3)
        await set_designation_permissions(tenant_session, desig.id, [
            PermissionWithScope(permission_key="view_call_logs", scope=PermissionScope.OWN)
        ])

        normal_user = User(full_name="Analyst User", email="analyst@testcorp.com", role=UserRole.EMPLOYEE, status=TenantUserStatus.ACTIVE, designation_id=desig.id)
        tenant_session.add(normal_user)
        await tenant_session.commit()

        # Granted permission -> "own"
        assert await check_permission(tenant_session, normal_user, "view_call_logs") == "own"

        # Ungranted permission -> None
        assert await check_permission(tenant_session, normal_user, "manage_users") is None


@pytest.mark.asyncio
async def test_hierarchy_api_routes(client: AsyncClient, db_session, setup_tenant_org):
    """Tests the HTTP API routes under /admin/ (permissions, designations, hierarchy tree)."""
    org_id, admin_email = setup_tenant_org

    # Create JWT for Super Admin user
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        sys_user = (await tenant_session.execute(select(User).where(User.email == admin_email))).scalar_one()
        user_id = sys_user.id

    token = create_access_token({
        "sub": str(user_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "super_admin"
    })
    headers = {"Authorization": f"Bearer {token}"}

    # 1. GET /admin/permissions
    perm_res = await client.get("/admin/permissions", headers=headers)
    assert perm_res.status_code == 200
    assert len(perm_res.json()) >= 6

    # 2. POST /admin/designations
    create_desig_res = await client.post("/admin/designations", json={"title": "Zonal Manager", "level": 2}, headers=headers)
    assert create_desig_res.status_code == 201
    desig_data = create_desig_res.json()
    desig_id = desig_data["id"]

    # 3. PATCH /admin/designations/{id}/permissions
    perm_set_res = await client.patch(
        f"/admin/designations/{desig_id}/permissions",
        json={"permissions": [{"permission_key": "view_call_logs", "scope": "team"}]},
        headers=headers
    )
    assert perm_set_res.status_code == 200

    # 4. GET /admin/hierarchy/tree
    tree_res = await client.get("/admin/hierarchy/tree", headers=headers)
    assert tree_res.status_code == 200
    tree_data = tree_res.json()
    assert isinstance(tree_data, list)


@pytest.mark.asyncio
async def test_designation_permissions_watch_users_and_analytics_scope(client: AsyncClient, db_session):
    """
    Validates PATCH /admin/designations/{id}/permissions with watch_users:
    1. Successfully saves permissions + watch_users (can_view_call_sync, can_view_autodialer).
    2. Response includes populated watch_users list with user details.
    3. resolve_scope_user_ids automatically includes watched users for users of this designation.
    4. Call Sync includes both users; Auto Dialer only includes user with can_view_autodialer=True.
    """
    from app.modules.payment_flow.service import activate_subscription, seed_plans_and_pricing
    from app.modules.hierarchy.service import seed_permissions, resolve_scope_user_ids
    from app.core.security import hash_password

    await seed_plans_and_pricing(db_session)
    uid = uuid.uuid4().hex[:6]
    admin_email = f"watch_admin_{uid}@org.com"
    org_name = f"Watch Corp {uid}"
    digits = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits}A1Z9"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "Admin",
        "email": admin_email,
        "phone": "+919876543210",
    })
    req_id = reg_res.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token_owner = owner_login.json()["access_token"]
    approve_res = await client.post(
        f"/owner/registrations/{req_id}/approve",
        headers={"Authorization": f"Bearer {token_owner}"}
    )
    org_id = approve_res.json()["organization_id"]
    await activate_subscription(db_session, org_id, amount=1999.00, gateway="mock")

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        from app.core.database import TenantBase
        engine = tenant_session.bind
        async with engine.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)
        await seed_permissions(tenant_session)

        admin = (await tenant_session.execute(select(User).where(User.email == admin_email))).scalar_one()

        # Create 2 target users (can be outside team / anywhere)
        target1 = User(
            email=f"target1_{uid}@org.com",
            password_hash=hash_password("Pass@123"),
            full_name="Target User 1",
            phone="9876500001",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
        )
        target2 = User(
            email=f"target2_{uid}@org.com",
            password_hash=hash_password("Pass@123"),
            full_name="Target User 2",
            phone="9876500002",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
        )
        tenant_session.add_all([target1, target2])
        await tenant_session.commit()

        admin_id = admin.id
        target1_id = target1.id
        target2_id = target2.id

    token = create_access_token({
        "sub": str(admin_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "super_admin"
    })
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Create a custom designation
    create_desig_res = await client.post("/admin/designations", json={"title": "QA Auditor", "level": 2}, headers=headers)
    assert create_desig_res.status_code == 201
    desig_id = create_desig_res.json()["id"]

    # 2. PATCH /admin/designations/{id}/permissions with watch_users
    patch_res = await client.patch(
        f"/admin/designations/{desig_id}/permissions",
        json={
            "permissions": [
                {"permission_key": "view_call_logs", "scope": "own"}
            ],
            "watch_users": [
                {
                    "user_id": target1_id,
                    "can_view_call_sync": True,
                    "can_view_autodialer": True,
                },
                {
                    "user_id": target2_id,
                    "can_view_call_sync": True,
                    "can_view_autodialer": False,
                }
            ]
        },
        headers=headers,
    )
    assert patch_res.status_code == 200, patch_res.text
    desig_data = patch_res.json()

    assert "watch_users" in desig_data
    assert len(desig_data["watch_users"]) == 2
    watch_map = {w["user_id"]: w for w in desig_data["watch_users"]}
    assert target1_id in watch_map
    assert target2_id in watch_map
    assert watch_map[target1_id]["can_view_call_sync"] is True
    assert watch_map[target1_id]["can_view_autodialer"] is True
    assert watch_map[target1_id]["user_name"] == "Target User 1"
    assert watch_map[target2_id]["can_view_call_sync"] is True
    assert watch_map[target2_id]["can_view_autodialer"] is False
    assert watch_map[target2_id]["user_name"] == "Target User 2"

    # 3. Create an employee with this QA Auditor designation
    async with tenant_session:
        auditor = User(
            email=f"auditor_{uid}@org.com",
            password_hash=hash_password("Pass@123"),
            full_name="Auditor Person",
            phone="9876500003",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
            designation_id=desig_id,
        )
        tenant_session.add(auditor)
        await tenant_session.commit()
        auditor_id = auditor.id

        # 4. Test resolve_scope_user_ids for this auditor
        # Call Sync analytics: should include auditor + target1 + target2
        call_sync_uids = await resolve_scope_user_ids(
            tenant_session, auditor, scope="own", analytics_type="call_sync"
        )
        assert set(call_sync_uids) == {auditor_id, target1_id, target2_id}

        # Auto Dialer analytics: should include auditor + target1 ONLY (target2 has autodialer=False)
        autodialer_uids = await resolve_scope_user_ids(
            tenant_session, auditor, scope="own", analytics_type="autodialer"
        )
        assert set(autodialer_uids) == {auditor_id, target1_id}
        assert target2_id not in autodialer_uids

    # 5. GET /admin/designations/{desig_id}/permissions
    get_perm_res = await client.get(f"/admin/designations/{desig_id}/permissions", headers=headers)
    assert get_perm_res.status_code == 200
    get_perm_data = get_perm_res.json()
    assert get_perm_data["id"] == desig_id
    assert "watch_users" in get_perm_data
    assert len(get_perm_data["watch_users"]) == 2

    # 6. GET /admin/designations/{desig_id}
    get_desig_res = await client.get(f"/admin/designations/{desig_id}", headers=headers)
    assert get_desig_res.status_code == 200
    assert get_desig_res.json()["title"] == "QA Auditor"
    assert len(get_desig_res.json()["watch_users"]) == 2

    # 7. GET /admin/users/{auditor_id}/permissions
    user_perm_res = await client.get(f"/admin/users/{auditor_id}/permissions", headers=headers)
    assert user_perm_res.status_code == 200
    u_perm_data = user_perm_res.json()
    assert u_perm_data["user_id"] == auditor_id
    assert u_perm_data["designation_title"] == "QA Auditor"
    assert len(u_perm_data["watch_users"]) == 2

    # 8. GET /admin/users/me/permissions as auditor
    auditor_token = create_access_token({
        "sub": str(auditor_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "employee",
    })
    me_perm_res = await client.get("/admin/users/me/permissions", headers={"Authorization": f"Bearer {auditor_token}"})
    assert me_perm_res.status_code == 200
    me_data = me_perm_res.json()
    assert me_data["user_id"] == auditor_id
    assert len(me_data["watch_users"]) == 2

    # 9. GET /admin/permissions catalog check
    catalog_res = await client.get("/admin/permissions", headers=headers)
    assert catalog_res.status_code == 200
    catalog_keys = [p["key"] for p in catalog_res.json()]
    assert "watch_analytics" in catalog_keys


@pytest.mark.asyncio
async def test_bulk_designations_template_and_upload(client: AsyncClient, db_session, setup_tenant_org):
    """Verifies downloading the bulk template and uploading designations in bulk via CSV and Excel."""
    org_id, admin_email = setup_tenant_org

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        user_res = await tenant_session.execute(select(User).where(User.email == admin_email))
        admin = user_res.scalar_one()
        admin_id = admin.id

    token = create_access_token({
        "sub": str(admin_id),
        "tenant_id": org_id,
        "scope": "full_access",
        "role": "super_admin",
    })
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Download template
    tpl_res = await client.get("/admin/designations/bulk-template", headers=headers)
    assert tpl_res.status_code == 200
    assert "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" in tpl_res.headers.get("content-type", "")
    assert len(tpl_res.content) > 100

    # 2. Upload CSV with 3 designations (including 1 duplicate to verify skipping)
    csv_content = (
        "title,level\n"
        "Bulk Sales Rep,1\n"
        "Bulk Team Manager,2\n"
        "Bulk Sales Rep,1\n"  # duplicate in file
    ).encode("utf-8")

    files = {"file": ("designations.csv", csv_content, "text/csv")}
    upload_res = await client.post("/admin/designations/bulk-upload", headers=headers, files=files)
    assert upload_res.status_code == 201
    data = upload_res.json()
    assert data["total_rows"] == 3
    assert data["created_count"] == 2
    assert data["skipped_count"] == 1
    assert len(data["created_designations"]) == 2
    created_titles = [d["title"] for d in data["created_designations"]]
    assert "Bulk Sales Rep" in created_titles
    assert "Bulk Team Manager" in created_titles


@pytest.mark.asyncio
async def test_tree_and_designations_permission_scoping(client: AsyncClient, db_session, setup_tenant_org):
    """
    Validates permission-based scoping for tree-view and designations:
    1. Unauthorized user (no manage_users) cannot access /admin/hierarchy/tree (403).
    2. Team-scoped manager sees only their reporting subtree rooted at themselves.
    3. Unauthorized user (no manage_designations) cannot access /admin/designations (403).
    4. Team-scoped user sees only designations belonging to their team.
    5. Team-scoped user cannot fetch designation outside their team via /admin/designations/{id} (403).
    """
    from app.modules.hierarchy.schemas import PermissionWithScope

    org_id, admin_email = setup_tenant_org
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)

    uid = uuid.uuid4().hex[:6]

    async with tenant_session:
        # 1. Create designations:
        # - desig_lead (holds manage_users: team, manage_designations: team)
        # - desig_rep (sales rep, under lead)
        # - desig_other (other department, not under lead)
        lead_desig = await create_designation(tenant_session, title=f"Lead {uid}", level=2)
        rep_desig = await create_designation(tenant_session, title=f"Rep {uid}", level=3)
        other_desig = await create_designation(tenant_session, title=f"Other {uid}", level=3)

        # Set permissions on lead_desig: manage_users (team), manage_designations (team)
        await set_designation_permissions(
            tenant_session,
            lead_desig.id,
            [
                PermissionWithScope(permission_key="manage_users", scope=PermissionScope.TEAM),
                PermissionWithScope(permission_key="manage_designations", scope=PermissionScope.TEAM),
            ],
        )

        # 2. Create users:
        # - team_lead: reports to None (or admin)
        # - team_rep: reports to team_lead
        # - outside_user: reports to None, has desig_other
        # - unauth_user: no permissions, reports to None
        team_lead = User(
            email=f"lead_{uid}@org.com",
            password_hash=hash_password("Pass@123"),
            full_name=f"Lead {uid}",
            phone="9876500010",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
            designation_id=lead_desig.id,
        )
        tenant_session.add(team_lead)
        await tenant_session.flush()

        team_rep = User(
            email=f"rep_{uid}@org.com",
            password_hash=hash_password("Pass@123"),
            full_name=f"Rep {uid}",
            phone="9876500011",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
            designation_id=rep_desig.id,
            reports_to_user_id=team_lead.id,
        )
        tenant_session.add(team_rep)

        outside_user = User(
            email=f"outside_{uid}@org.com",
            password_hash=hash_password("Pass@123"),
            full_name=f"Outside {uid}",
            phone="9876500012",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
            designation_id=other_desig.id,
        )
        tenant_session.add(outside_user)

        unauth_user = User(
            email=f"unauth_{uid}@org.com",
            password_hash=hash_password("Pass@123"),
            full_name=f"Unauth {uid}",
            phone="9876500013",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
        )
        tenant_session.add(unauth_user)
        await tenant_session.commit()

        lead_id = team_lead.id
        rep_id = team_rep.id
        outside_id = outside_user.id
        unauth_id = unauth_user.id
        lead_desig_id = lead_desig.id
        rep_desig_id = rep_desig.id
        other_desig_id = other_desig.id

    unauth_token = create_access_token({"sub": str(unauth_id), "tenant_id": org_id, "scope": "full_access", "role": "employee"})
    lead_token = create_access_token({"sub": str(lead_id), "tenant_id": org_id, "scope": "full_access", "role": "employee"})

    unauth_headers = {"Authorization": f"Bearer {unauth_token}"}
    lead_headers = {"Authorization": f"Bearer {lead_token}"}

    # 1. Unauthenticated user denied tree view
    unauth_tree = await client.get("/admin/hierarchy/tree", headers=unauth_headers)
    assert unauth_tree.status_code == 403

    # 2. Team lead gets only their subtree rooted at themselves
    lead_tree = await client.get("/admin/hierarchy/tree", headers=lead_headers)
    assert lead_tree.status_code == 200
    tree_nodes = lead_tree.json()
    # The root must be team lead
    lead_nodes = [n for n in tree_nodes if n["id"] == lead_id]
    assert len(lead_nodes) == 1
    assert lead_nodes[0]["full_name"] == f"Lead {uid}"
    # Children must contain team_rep
    child_ids = [c["id"] for c in lead_nodes[0]["children"]]
    assert rep_id in child_ids
    # outside_user must NOT be in the tree
    all_returned_ids = {n["id"] for n in tree_nodes} | {c["id"] for n in tree_nodes for c in n["children"]}
    assert outside_id not in all_returned_ids

    # 3. Unauthenticated user denied designations list
    unauth_desig = await client.get("/admin/designations", headers=unauth_headers)
    assert unauth_desig.status_code == 403

    # 4. Team lead only sees their team's designations (Lead and Rep), not Other
    lead_desig_res = await client.get("/admin/designations", headers=lead_headers)
    assert lead_desig_res.status_code == 200
    returned_desig_ids = {d["id"] for d in lead_desig_res.json()}
    assert lead_desig_id in returned_desig_ids
    assert rep_desig_id in returned_desig_ids
    assert other_desig_id not in returned_desig_ids

    # 5. Team lead cannot access other_desig by ID
    single_other_res = await client.get(f"/admin/designations/{other_desig_id}", headers=lead_headers)
    assert single_other_res.status_code == 403

    # Team lead can access their own team's designation by ID
    single_rep_res = await client.get(f"/admin/designations/{rep_desig_id}", headers=lead_headers)
    assert single_rep_res.status_code == 200
    assert single_rep_res.json()["id"] == rep_desig_id


@pytest.mark.asyncio
async def test_user_based_permissions_and_watch_users_override(client: AsyncClient, db_session, setup_tenant_org):
    """
    Validates hybrid Role + User-Based permissions (Option A auto-diff) and per-user watch_users:
    1. Two users with the same designation can have completely different effective permissions.
    2. PATCH /admin/users/{id}/permissions upgrades/adds permissions and revokes omitted role permissions.
    3. check_permission, GET /admin/users/{id}/permissions, GET /admin/users/me/permissions,
       and GET /admin/session all reflect the per-user overrides.
    4. Per-user watch_users override designation watch_users (including explicit empty list []).
    5. Team-scoped manager cannot self-edit, edit outside subtree, or escalate scopes.
    6. DELETE /admin/users/{id}/permissions resets both permissions and watch_users to role defaults.
    """
    from app.modules.hierarchy.schemas import PermissionWithScope, DesignationWatchUserItem
    from app.modules.hierarchy.service import resolve_scope_user_ids, set_user_permissions

    org_id, admin_email = setup_tenant_org
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    uid = uuid.uuid4().hex[:6]

    async with tenant_session:
        admin_user = (await tenant_session.execute(select(User).where(User.email == admin_email))).scalar_one()
        admin_id = admin_user.id

        role_desig = await create_designation(tenant_session, title=f"Sales Lead {uid}", level=2)
        u1 = User(
            email=f"u1_{uid}@org.com",
            password_hash=hash_password("Pass@123"),
            full_name="Lead One",
            phone="9876510001",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
            must_change_password=False,
            designation_id=role_desig.id,
        )
        u2 = User(
            email=f"u2_{uid}@org.com",
            password_hash=hash_password("Pass@123"),
            full_name="Lead Two",
            phone="9876510002",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
            must_change_password=False,
            designation_id=role_desig.id,
        )
        target_a = User(
            email=f"ta_{uid}@org.com",
            password_hash=hash_password("Pass@123"),
            full_name="Target A",
            phone="9876510003",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
        )
        target_b = User(
            email=f"tb_{uid}@org.com",
            password_hash=hash_password("Pass@123"),
            full_name="Target B",
            phone="9876510004",
            role=UserRole.EMPLOYEE.value,
            status=TenantUserStatus.ACTIVE.value,
        )
        tenant_session.add_all([u1, u2, target_a, target_b])
        await tenant_session.flush()

        await set_designation_permissions(
            tenant_session,
            role_desig.id,
            permissions=[
                PermissionWithScope(permission_key="view_call_logs", scope=PermissionScope.TEAM),
                PermissionWithScope(permission_key="manage_users", scope=PermissionScope.TEAM),
                PermissionWithScope(permission_key="manage_campaigns", scope=PermissionScope.TEAM),
            ],
            watch_users=[
                DesignationWatchUserItem(user_id=target_a.id, can_view_call_sync=True, can_view_autodialer=True),
            ],
        )
        await tenant_session.commit()

        u1_id, u2_id = u1.id, u2.id
        target_a_id, target_b_id = target_a.id, target_b.id
        desig_id = role_desig.id

    admin_token = create_access_token({"sub": str(admin_id), "tenant_id": org_id, "scope": "full_access", "role": "super_admin"})
    u1_token = create_access_token({"sub": str(u1_id), "tenant_id": org_id, "scope": "full_access", "role": "employee"})
    u2_token = create_access_token({"sub": str(u2_id), "tenant_id": org_id, "scope": "full_access", "role": "employee"})

    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    u1_headers = {"Authorization": f"Bearer {u1_token}"}
    u2_headers = {"Authorization": f"Bearer {u2_token}"}

    # 1. Customize User 1 only:
    #    - upgrade view_call_logs: team -> all
    #    - add export_reports: team
    #    - omit manage_users and manage_campaigns -> revoked for User 1!
    #    - override watch_users to [target_b] (call_sync=True, autodialer=False)
    patch_res = await client.patch(
        f"/admin/users/{u1_id}/permissions",
        headers=admin_headers,
        json={
            "permissions": [
                {"permission_key": "view_call_logs", "scope": "all"},
                {"permission_key": "export_reports", "scope": "team"},
            ],
            "watch_users": [
                {"user_id": target_b_id, "can_view_call_sync": True, "can_view_autodialer": False}
            ],
        },
    )
    assert patch_res.status_code == 200
    u1_data = patch_res.json()
    assert u1_data["has_custom_permissions"] is True
    assert u1_data["has_custom_watch_users"] is True
    u1_perm_map = {p["permission_key"]: p["scope"] for p in u1_data["permissions"]}
    assert u1_perm_map == {"view_call_logs": "all", "export_reports": "team"}
    assert [w["user_id"] for w in u1_data["watch_users"]] == [target_b_id]

    # 2. User 2 (same designation) keeps original role permissions & watch_users
    u2_perm_res = await client.get("/admin/users/me/permissions", headers=u2_headers)
    assert u2_perm_res.status_code == 200
    u2_data = u2_perm_res.json()
    assert u2_data["has_custom_permissions"] is False
    assert u2_data["has_custom_watch_users"] is False
    u2_perm_map = {p["permission_key"]: p["scope"] for p in u2_data["permissions"]}
    assert u2_perm_map == {
        "view_call_logs": "team",
        "manage_users": "team",
        "manage_campaigns": "team",
    }
    assert [w["user_id"] for w in u2_data["watch_users"]] == [target_a_id]

    # 3. Verify GET /admin/users/me/permissions and GET /admin/session match overrides
    u1_me_res = await client.get("/admin/users/me/permissions", headers=u1_headers)
    assert u1_me_res.status_code == 200
    assert {p["permission_key"]: p["scope"] for p in u1_me_res.json()["permissions"]} == u1_perm_map

    u1_session_res = await client.get("/admin/session", headers=u1_headers)
    assert u1_session_res.status_code == 200
    assert u1_session_res.json()["permissions"] == u1_perm_map

    # 4. Verify runtime check_permission & resolve_scope_user_ids for User 1 vs User 2
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        u1_obj = (await tenant_session.execute(select(User).where(User.id == u1_id))).scalar_one()
        u2_obj = (await tenant_session.execute(select(User).where(User.id == u2_id))).scalar_one()

        assert await check_permission(tenant_session, u1_obj, "view_call_logs") == "all"
        assert await check_permission(tenant_session, u1_obj, "export_reports") == "team"
        assert await check_permission(tenant_session, u1_obj, "manage_users") is None
        # Revoking manage_campaigns also removes implied view_leads for u1, while u2 retains it
        assert await check_permission(tenant_session, u1_obj, "view_leads") is None
        assert await check_permission(tenant_session, u2_obj, "view_leads") == "all"
        assert await check_permission(tenant_session, u2_obj, "view_call_logs") == "team"

        u1_sync_ids = await resolve_scope_user_ids(tenant_session, u1_obj, scope="own", analytics_type="call_sync")
        u1_dialer_ids = await resolve_scope_user_ids(tenant_session, u1_obj, scope="own", analytics_type="autodialer")
        u2_sync_ids = await resolve_scope_user_ids(tenant_session, u2_obj, scope="own", analytics_type="call_sync")

        assert set(u1_sync_ids) == {u1_id, target_b_id}
        assert target_a_id not in u1_sync_ids
        assert set(u1_dialer_ids) == {u1_id}
        assert set(u2_sync_ids) == {u2_id, target_a_id}

    # 5. Explicitly clearing watch_users on User 1 with [] must NOT fall back to designation's target_a
    empty_watch_res = await client.patch(
        f"/admin/users/{u1_id}/permissions",
        headers=admin_headers,
        json={
            "permissions": [{"permission_key": "view_call_logs", "scope": "all"}],
            "watch_users": [],
        },
    )
    assert empty_watch_res.status_code == 200
    assert empty_watch_res.json()["has_custom_watch_users"] is True
    assert empty_watch_res.json()["watch_users"] == []

    # 6. Guardrails: team-scoped manager cannot self-edit, edit outside subtree, or escalate scopes
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        await set_user_permissions(
            tenant_session,
            user_id=u2_id,
            permissions=[
                PermissionWithScope(permission_key="manage_designations", scope=PermissionScope.TEAM),
                PermissionWithScope(permission_key="view_call_logs", scope=PermissionScope.TEAM),
            ],
        )
        # Put target_a under u2's reporting subtree; target_b stays outside
        ta_obj = (await tenant_session.execute(select(User).where(User.id == target_a_id))).scalar_one()
        ta_obj.reports_to_user_id = u2_id
        await tenant_session.commit()

    # Self-edit blocked
    self_edit = await client.patch(
        f"/admin/users/{u2_id}/permissions",
        headers=u2_headers,
        json={"permissions": [{"permission_key": "view_call_logs", "scope": "all"}]},
    )
    assert self_edit.status_code == 403

    # Outside subtree blocked
    outside_edit = await client.patch(
        f"/admin/users/{target_b_id}/permissions",
        headers=u2_headers,
        json={"permissions": [{"permission_key": "view_call_logs", "scope": "team"}]},
    )
    assert outside_edit.status_code == 403

    # Scope escalation inside subtree blocked
    escalate_edit = await client.patch(
        f"/admin/users/{target_a_id}/permissions",
        headers=u2_headers,
        json={"permissions": [{"permission_key": "view_call_logs", "scope": "all"}]},
    )
    assert escalate_edit.status_code == 403

    # Valid subordinate grant within own scope succeeds
    valid_sub_edit = await client.patch(
        f"/admin/users/{target_a_id}/permissions",
        headers=u2_headers,
        json={"permissions": [{"permission_key": "view_call_logs", "scope": "own"}]},
    )
    assert valid_sub_edit.status_code == 200

    # Super admin edit rejected
    super_edit = await client.patch(
        f"/admin/users/{admin_id}/permissions",
        headers=admin_headers,
        json={"permissions": []},
    )
    assert super_edit.status_code in (400, 422)

    # 7. DELETE /admin/users/{u1_id}/permissions resets User 1 back to designation defaults
    reset_res = await client.delete(f"/admin/users/{u1_id}/permissions", headers=admin_headers)
    assert reset_res.status_code == 200
    reset_data = reset_res.json()
    assert reset_data["has_custom_permissions"] is False
    assert reset_data["has_custom_watch_users"] is False
    assert {p["permission_key"]: p["scope"] for p in reset_data["permissions"]} == {
        "view_call_logs": "team",
        "manage_users": "team",
        "manage_campaigns": "team",
    }
    assert [w["user_id"] for w in reset_data["watch_users"]] == [target_a_id]


