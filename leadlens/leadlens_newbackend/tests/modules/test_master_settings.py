import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select
from app.modules.hierarchy.models import Designation
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.core.security import create_access_token, hash_password
from app.modules.autodialer.models import AutodialerMasterSettings, AutodialerUserPermission


@pytest_asyncio.fixture
async def tenant_setup(db_session):
    """
    Sets up a test organization tenant with a Super Admin, an Admin, a Team Lead, and two Agents.
    """
    from app.core.database import tenant_db_manager
    from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
    from app.core.database import TenantBase
    import app.modules.master_settings.models
    from app.modules.master_settings.repository import MasterSettingsRepository

    tenant_url = "sqlite+aiosqlite:///./test_tenant_master_settings.db"
    engine = create_async_engine(tenant_url, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(TenantBase.metadata.drop_all)
        await conn.run_sync(TenantBase.metadata.create_all)

    from app.modules.payment_flow.service import seed_plans_and_pricing
    await seed_plans_and_pricing(db_session)

    Session = async_sessionmaker(engine, expire_on_commit=False)
    async with Session() as session:
        await MasterSettingsRepository.seed_default_definitions(session)

        # Create designations
        desig_agent = Designation(title="Sales Agent", level=1, is_system=False)
        desig_lead = Designation(title="Team Lead", level=2, is_system=False)
        desig_support = Designation(title="Customer Support", level=1, is_system=False)
        session.add_all([desig_agent, desig_lead, desig_support])
        await session.flush()

        # Create users with plan_ids (Plan 1 = Bronze [no dialer], Plan 2 = Silver [dialer], Plan 3 = Gold [dialer])
        super_admin = User(
            full_name="Global Super Admin",
            email="superadmin@test.com",
            role=UserRole.SUPER_ADMIN,
            status=TenantUserStatus.ACTIVE,
            plan_id=3,  # Gold
            must_change_password=False,
        )
        admin = User(
            full_name="Org Admin",
            email="admin@test.com",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            plan_id=3,  # Gold
            must_change_password=False,
        )
        agent_1 = User(
            full_name="Agent One",
            email="agent1@test.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig_agent.id,
            plan_id=2,  # Silver (has autodialer)
            must_change_password=False,
        )
        agent_2 = User(
            full_name="Agent Two",
            email="agent2@test.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig_agent.id,
            plan_id=2,  # Silver (has autodialer)
            must_change_password=False,
        )
        agent_bronze = User(
            full_name="Agent Bronze",
            email="bronze@test.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig_support.id,
            plan_id=1,  # Bronze (NO autodialer)
            must_change_password=False,
        )
        agent_noplan = User(
            full_name="Agent NoPlan",
            email="noplan@test.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=None,
            plan_id=None,  # No Plan
            must_change_password=False,
        )
        session.add_all([super_admin, admin, agent_1, agent_2, agent_bronze, agent_noplan])
        await session.commit()

        u_sa_id = super_admin.id
        u_ad_id = admin.id
        u_a1_id = agent_1.id
        u_a2_id = agent_2.id
        u_br_id = agent_bronze.id
        u_np_id = agent_noplan.id
        d_agent_id = desig_agent.id
        d_lead_id = desig_lead.id
        d_support_id = desig_support.id

    # Register in tenant db manager cache
    tenant_db_manager._sessionmaker_cache[tenant_url] = Session
    tenant_db_manager._engine_cache[tenant_url] = engine

    # Override get_tenant_db dependency
    from app.modules.hierarchy.dependencies import get_tenant_db
    from app.main import app

    async def _get_test_tenant_db():
        async with Session() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_tenant_db] = _get_test_tenant_db

    yield {
        "super_admin_id": u_sa_id,
        "admin_id": u_ad_id,
        "agent_1_id": u_a1_id,
        "agent_2_id": u_a2_id,
        "bronze_user_id": u_br_id,
        "noplan_user_id": u_np_id,
        "desig_agent_id": d_agent_id,
        "desig_lead_id": d_lead_id,
        "desig_support_id": d_support_id,
        "session_maker": Session,
    }

    await engine.dispose()
    app.dependency_overrides.pop(get_tenant_db, None)
    import os
    if os.path.exists("./test_tenant_master_settings.db"):
        try:
            os.remove("./test_tenant_master_settings.db")
        except OSError:
            pass


def _get_headers(user_id: int, role: str) -> dict:
    token = create_access_token({
        "sub": str(user_id),
        "org_id": 1,
        "role": role.lower(),
        "scope": "full_access",
    })
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


@pytest.mark.asyncio
async def test_definitions_catalog(client: AsyncClient, tenant_setup):
    headers = _get_headers(tenant_setup["admin_id"], "ADMIN")
    res = await client.get("/api/v1/admin/master-settings/definitions", headers=headers)
    assert res.status_code == 200
    defs = res.json()
    assert len(defs) >= 5
    keys = [d["key"] for d in defs]
    assert "autodialing" in keys
    assert "max_call_gap_seconds" in keys
    assert "max_retries" in keys


@pytest.mark.asyncio
async def test_global_settings_and_autodialer_sync(client: AsyncClient, tenant_setup):
    sa_headers = _get_headers(tenant_setup["super_admin_id"], "SUPER_ADMIN")
    admin_headers = _get_headers(tenant_setup["admin_id"], "ADMIN")

    # 1. Non-super-admin is rejected
    res = await client.put(
        "/api/v1/admin/master-settings/global",
        headers=admin_headers,
        json={"settings": {"max_call_gap_seconds": 45}},
    )
    assert res.status_code == 403

    # 2. Super admin updates global
    res = await client.put(
        "/api/v1/admin/master-settings/global",
        headers=sa_headers,
        json={"settings": {"max_call_gap_seconds": 45, "max_retries": 5}},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["max_call_gap_seconds"] == 45
    assert data["max_retries"] == 5

    # 3. Verify underlying AutodialerMasterSettings was synced
    async with tenant_setup["session_maker"]() as session:
        stmt = select(AutodialerMasterSettings).limit(1)
        res_sync = await session.execute(stmt)
        auto_cfg = res_sync.scalar_one_or_none()
        assert auto_cfg is not None
        assert auto_cfg.call_gap_seconds == 45
        assert auto_cfg.max_retries == 5


@pytest.mark.asyncio
async def test_three_tier_precedence_resolution(client: AsyncClient, tenant_setup):
    sa_headers = _get_headers(tenant_setup["super_admin_id"], "SUPER_ADMIN")
    admin_headers = _get_headers(tenant_setup["admin_id"], "ADMIN")

    # 1. Global: autodialing = true, max_call_gap_seconds = 30
    await client.put(
        "/api/v1/admin/master-settings/global",
        headers=sa_headers,
        json={"settings": {"autodialing": True, "max_call_gap_seconds": 30}},
    )

    # 2. Group (Sales Agent designation): max_call_gap_seconds = 60
    d_id = tenant_setup["desig_agent_id"]
    res_g = await client.put(
        f"/api/v1/admin/master-settings/groups/{d_id}",
        headers=admin_headers,
        json={"settings": {"max_call_gap_seconds": 60}},
    )
    assert res_g.status_code == 200

    # 3. User 1: override autodialing = false
    u1_id = tenant_setup["agent_1_id"]
    res_u = await client.put(
        f"/api/v1/admin/master-settings/users/{u1_id}",
        headers=admin_headers,
        json={"settings": {"autodialing": False}},
    )
    assert res_u.status_code == 200

    # 4. Check Effective Settings for User 1:
    # - autodialing should be FALSE (source: 'user', is_overridden: true, inherited_value: true)
    # - max_call_gap_seconds should be 60 (source: 'group', is_overridden: true, inherited_value: 30)
    # - max_retries should be 3 (source: 'global' or 'system_default', is_overridden: false)
    res_eff = await client.get(
        f"/api/v1/admin/master-settings/users/{u1_id}/effective", headers=admin_headers
    )
    assert res_eff.status_code == 200
    eff = res_eff.json()["settings"]

    assert eff["autodialing"]["value"] is False
    assert eff["autodialing"]["source"] == "user"
    assert eff["autodialing"]["is_overridden"] is True
    assert eff["autodialing"]["inherited_value"] is True

    assert eff["max_call_gap_seconds"]["value"] == 60
    assert eff["max_call_gap_seconds"]["source"] == "group"
    assert eff["max_call_gap_seconds"]["is_overridden"] is True
    assert eff["max_call_gap_seconds"]["inherited_value"] == 30

    assert eff["max_retries"]["value"] == 3
    assert eff["max_retries"]["is_overridden"] is False

    # 5. Check User 2 (same designation, no user override):
    # - autodialing should be TRUE (source: 'global', is_overridden: false)
    # - max_call_gap_seconds should be 60 (source: 'group', is_overridden: true)
    u2_id = tenant_setup["agent_2_id"]
    res_eff2 = await client.get(
        f"/api/v1/admin/master-settings/users/{u2_id}/effective", headers=admin_headers
    )
    eff2 = res_eff2.json()["settings"]
    assert eff2["autodialing"]["value"] is True
    assert eff2["autodialing"]["is_overridden"] is False
    assert eff2["max_call_gap_seconds"]["value"] == 60
    assert eff2["max_call_gap_seconds"]["source"] == "group"


@pytest.mark.asyncio
async def test_bulk_user_settings_and_audit_logs(client: AsyncClient, tenant_setup):
    admin_headers = _get_headers(tenant_setup["admin_id"], "ADMIN")
    u1_id = tenant_setup["agent_1_id"]
    u2_id = tenant_setup["agent_2_id"]

    # Bulk update agents 1 and 2
    res = await client.post(
        "/api/v1/admin/master-settings/bulk-users",
        headers=admin_headers,
        json={"user_ids": [u1_id, u2_id], "settings": {"max_call_gap_seconds": 15}},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["applied_user_count"] == 2

    # Verify both have effective 15
    for uid in [u1_id, u2_id]:
        r = await client.get(
            f"/api/v1/admin/master-settings/users/{uid}/effective", headers=admin_headers
        )
        assert r.json()["settings"]["max_call_gap_seconds"]["value"] == 15
        assert r.json()["settings"]["max_call_gap_seconds"]["source"] == "user"

    # Verify audit logs captured the events
    res_audit = await client.get("/api/v1/admin/master-settings/audit-logs", headers=admin_headers)
    assert res_audit.status_code == 200
    logs = res_audit.json()["items"]
    assert len(logs) >= 2
    keys_logged = [l["setting_key"] for l in logs]
    assert "max_call_gap_seconds" in keys_logged


@pytest.mark.asyncio
async def test_reset_overrides_to_default(client: AsyncClient, tenant_setup):
    admin_headers = _get_headers(tenant_setup["admin_id"], "ADMIN")
    u1_id = tenant_setup["agent_1_id"]

    # Set user override
    await client.put(
        f"/api/v1/admin/master-settings/users/{u1_id}",
        headers=admin_headers,
        json={"settings": {"max_call_gap_seconds": 99}},
    )

    # Verify override is 99
    r_before = await client.get(
        f"/api/v1/admin/master-settings/users/{u1_id}/effective", headers=admin_headers
    )
    assert r_before.json()["settings"]["max_call_gap_seconds"]["value"] == 99

    # Reset max_call_gap_seconds override
    res_reset = await client.request(
        "DELETE",
        "/api/v1/admin/master-settings/overrides",
        headers=admin_headers,
        json={"scope_type": "user", "scope_id": u1_id, "keys": ["max_call_gap_seconds"]},
    )
    assert res_reset.status_code == 200
    assert "max_call_gap_seconds" in res_reset.json()["keys_reset"]

    # Verify fell back to group/global default (not 99)
    r_after = await client.get(
        f"/api/v1/admin/master-settings/users/{u1_id}/effective", headers=admin_headers
    )
    assert r_after.json()["settings"]["max_call_gap_seconds"]["value"] != 99
    assert r_after.json()["settings"]["max_call_gap_seconds"]["source"] in ["group", "global", "system_default"]


@pytest.mark.asyncio
async def test_validation_constraints(client: AsyncClient, tenant_setup):
    sa_headers = _get_headers(tenant_setup["super_admin_id"], "SUPER_ADMIN")

    # 1. Invalid boolean type
    res1 = await client.put(
        "/api/v1/admin/master-settings/global",
        headers=sa_headers,
        json={"settings": {"autodialing": "not_a_boolean"}},
    )
    assert res1.status_code in [400, 422]

    # 2. Integer exceeds max rule (max is 3600)
    res2 = await client.put(
        "/api/v1/admin/master-settings/global",
        headers=sa_headers,
        json={"settings": {"max_call_gap_seconds": 999999}},
    )
    assert res2.status_code in [400, 422]

    # 3. Unknown setting key
    res3 = await client.put(
        "/api/v1/admin/master-settings/global",
        headers=sa_headers,
        json={"settings": {"non_existent_key_123": True}},
    )
    assert res3.status_code in [400, 422]


# ========================================================
# NEW TESTS: SUBSCRIPTION PLAN ELIGIBILITY & VALIDATION
# ========================================================

@pytest.mark.asyncio
async def test_eligible_users_retrieval_and_filtering(client: AsyncClient, tenant_setup):
    admin_headers = _get_headers(tenant_setup["admin_id"], "ADMIN")

    # 1. Base call: should return all users on Silver or Gold (plans with auto_dialer)
    res = await client.get("/api/v1/admin/master-settings/eligible-users", headers=admin_headers)
    assert res.status_code == 200
    users = res.json()
    user_ids = {u["id"] for u in users}

    # Silver / Gold users must be present
    assert tenant_setup["super_admin_id"] in user_ids
    assert tenant_setup["admin_id"] in user_ids
    assert tenant_setup["agent_1_id"] in user_ids
    assert tenant_setup["agent_2_id"] in user_ids

    # Bronze user and No-plan user must be EXCLUDED
    assert tenant_setup["bronze_user_id"] not in user_ids
    assert tenant_setup["noplan_user_id"] not in user_ids

    # Check response structure
    u1 = next(u for u in users if u["id"] == tenant_setup["agent_1_id"])
    assert u1["full_name"] == "Agent One"
    assert u1["plan_name"] == "Silver"
    assert "auto_dialer" in u1["features"]
    assert "is_autodialing_enabled" in u1

    # 2. Search filtering
    res_search = await client.get(
        "/api/v1/admin/master-settings/eligible-users?search=agent1", headers=admin_headers
    )
    assert res_search.status_code == 200
    s_users = res_search.json()
    assert len(s_users) == 1
    assert s_users[0]["id"] == tenant_setup["agent_1_id"]

    # 3. Designation filtering
    d_agent = tenant_setup["desig_agent_id"]
    res_desig = await client.get(
        f"/api/v1/admin/master-settings/eligible-users?designation_id={d_agent}", headers=admin_headers
    )
    assert res_desig.status_code == 200
    d_users = res_desig.json()
    d_ids = {u["id"] for u in d_users}
    assert d_ids == {tenant_setup["agent_1_id"], tenant_setup["agent_2_id"]}

    # 4. Alias route: /users/eligible
    res_alias = await client.get("/api/v1/admin/master-settings/users/eligible", headers=admin_headers)
    assert res_alias.status_code == 200
    assert len(res_alias.json()) == len(users)


@pytest.mark.asyncio
async def test_plan_based_validation_rejects_ineligible_user(client: AsyncClient, tenant_setup):
    admin_headers = _get_headers(tenant_setup["admin_id"], "ADMIN")
    bronze_id = tenant_setup["bronze_user_id"]
    noplan_id = tenant_setup["noplan_user_id"]
    agent1_id = tenant_setup["agent_1_id"]

    # 1. Update Bronze user with autodialing -> rejected 400
    res_br = await client.put(
        f"/api/v1/admin/master-settings/users/{bronze_id}",
        headers=admin_headers,
        json={"settings": {"autodialing": True}},
    )
    assert res_br.status_code == 400
    assert "Bronze" in res_br.json().get("detail", "")
    assert "auto_dialer" in res_br.json().get("detail", "")

    # 2. Update No-plan user with autodialing -> rejected 400
    res_np = await client.put(
        f"/api/v1/admin/master-settings/users/{noplan_id}",
        headers=admin_headers,
        json={"settings": {"autodialing": True}},
    )
    assert res_np.status_code == 400
    assert "no subscription plan" in res_np.json().get("detail", "").lower()

    # 3. Update Silver user (has auto_dialer) -> succeeds 200
    res_ok = await client.put(
        f"/api/v1/admin/master-settings/users/{agent1_id}",
        headers=admin_headers,
        json={"settings": {"autodialing": True, "max_call_gap_seconds": 45}},
    )
    assert res_ok.status_code == 200
    assert res_ok.json()["settings"]["autodialing"]["value"] is True


@pytest.mark.asyncio
async def test_plan_based_validation_bulk_atomic_and_partial(client: AsyncClient, tenant_setup):
    admin_headers = _get_headers(tenant_setup["admin_id"], "ADMIN")
    agent1_id = tenant_setup["agent_1_id"]
    bronze_id = tenant_setup["bronze_user_id"]

    # 1. Atomic bulk update (default atomic=True): Silver user + Bronze user
    res_atomic = await client.post(
        "/api/v1/admin/master-settings/bulk-users",
        headers=admin_headers,
        json={
            "user_ids": [agent1_id, bronze_id],
            "settings": {"autodialing": True, "max_retries": 5},
            "atomic": True,
        },
    )
    assert res_atomic.status_code == 400
    assert "Bulk update rejected" in res_atomic.json().get("detail", "")
    assert "Agent Bronze" in res_atomic.json().get("detail", "")

    # 2. Non-atomic bulk update (atomic=False): applies to Silver, reports rejected Bronze
    res_partial = await client.post(
        "/api/v1/admin/master-settings/bulk-users",
        headers=admin_headers,
        json={
            "user_ids": [agent1_id, bronze_id],
            "settings": {"autodialing": True, "max_retries": 5},
            "atomic": False,
        },
    )
    assert res_partial.status_code == 200
    body = res_partial.json()
    assert body["applied_user_count"] == 1
    assert body["user_ids"] == [agent1_id]
    assert body["rejected_users"] is not None
    assert len(body["rejected_users"]) == 1
    assert body["rejected_users"][0]["user_id"] == bronze_id
    assert body["rejected_users"][0]["plan_name"] == "Bronze"


@pytest.mark.asyncio
async def test_plan_based_validation_group_rejection(client: AsyncClient, tenant_setup):
    admin_headers = _get_headers(tenant_setup["admin_id"], "ADMIN")
    support_desig_id = tenant_setup["desig_support_id"]

    # Support designation has Agent Bronze (plan lacks auto_dialer)
    res_grp = await client.put(
        f"/api/v1/admin/master-settings/groups/{support_desig_id}",
        headers=admin_headers,
        json={"settings": {"autodialing": True}},
    )
    assert res_grp.status_code == 400
    assert "Cannot update group settings" in res_grp.json().get("detail", "")
    assert "Customer Support" in res_grp.json().get("detail", "")


@pytest.mark.asyncio
async def test_employee_with_manage_autodialer_settings_permission(client: AsyncClient, tenant_setup):
    from app.modules.hierarchy.models import DesignationPermission, PermissionScope

    desig_agent_id = tenant_setup["desig_agent_id"]
    agent1_id = tenant_setup["agent_1_id"]

    # 1. Employee WITHOUT manage_autodialer_settings is rejected with 403
    unauth_headers = _get_headers(agent1_id, "EMPLOYEE")
    assert (await client.get("/api/v1/admin/master-settings/definitions", headers=unauth_headers)).status_code == 403
    assert (await client.get("/api/v1/admin/master-settings/global", headers=unauth_headers)).status_code == 403
    assert (
        await client.put(
            "/api/v1/admin/master-settings/global",
            headers=unauth_headers,
            json={"settings": {"max_call_gap_seconds": 40}},
        )
    ).status_code == 403
    assert (
        await client.get(f"/api/v1/admin/master-settings/groups/{desig_agent_id}", headers=unauth_headers)
    ).status_code == 403
    assert (
        await client.put(
            f"/api/v1/admin/master-settings/groups/{desig_agent_id}",
            headers=unauth_headers,
            json={"settings": {"max_call_gap_seconds": 40}},
        )
    ).status_code == 403
    assert (await client.get("/api/v1/admin/master-settings/eligible-users", headers=unauth_headers)).status_code == 403
    assert (await client.get("/api/v1/admin/master-settings/audit-logs", headers=unauth_headers)).status_code == 403

    # 2. Create a designation with explicit manage_autodialer_settings (ALL) and an EMPLOYEE assigned to it
    async with tenant_setup["session_maker"]() as session:
        desig_mgr = Designation(title="AI Implementation Specialist", level=3, is_system=False)
        session.add(desig_mgr)
        await session.flush()

        dp = DesignationPermission(
            designation_id=desig_mgr.id,
            permission_key="manage_autodialer_settings",
            scope=PermissionScope.ALL,
        )
        session.add(dp)

        emp_perm = User(
            full_name="Permitted Employee",
            email="perm_emp@test.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            designation_id=desig_mgr.id,
            plan_id=3,
            must_change_password=False,
        )
        session.add(emp_perm)
        await session.commit()
        emp_perm_id = emp_perm.id

    perm_headers = _get_headers(emp_perm_id, "EMPLOYEE")

    # All master settings & designation-based settings endpoints succeed for this employee
    assert (await client.get("/api/v1/admin/master-settings/definitions", headers=perm_headers)).status_code == 200
    assert (await client.get("/api/v1/admin/master-settings/global", headers=perm_headers)).status_code == 200
    assert (
        await client.put(
            "/api/v1/admin/master-settings/global",
            headers=perm_headers,
            json={"settings": {"max_call_gap_seconds": 42}},
        )
    ).status_code == 200
    assert (
        await client.get(f"/api/v1/admin/master-settings/groups/{desig_agent_id}", headers=perm_headers)
    ).status_code == 200
    assert (
        await client.put(
            f"/api/v1/admin/master-settings/groups/{desig_agent_id}",
            headers=perm_headers,
            json={"settings": {"max_call_gap_seconds": 38}},
        )
    ).status_code == 200
    assert (await client.get("/api/v1/admin/master-settings/eligible-users", headers=perm_headers)).status_code == 200
    assert (
        await client.post(
            "/api/v1/admin/master-settings/bulk-users",
            headers=perm_headers,
            json={"user_ids": [agent1_id], "settings": {"max_call_gap_seconds": 36}, "atomic": True},
        )
    ).status_code == 200
    assert (
        await client.request(
            "DELETE",
            "/api/v1/admin/master-settings/overrides",
            headers=perm_headers,
            json={"scope_type": "user", "scope_id": agent1_id, "keys": ["max_call_gap_seconds"]},
        )
    ).status_code == 200
    assert (await client.get("/api/v1/admin/master-settings/audit-logs", headers=perm_headers)).status_code == 200
