import pytest
import pytest_asyncio
import os
from datetime import timedelta, datetime, timezone
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from app.core.database import TenantBase, tenant_db_manager
from app.core.security import create_access_token
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.organizations.models import Organization, TenantDatabase, OrganizationStatus, ProvisioningStatus
from app.modules.autodialer.models import (
    AgentGroup,
    Campaign,
    CampaignStatus,
    CampaignAgent,
    Lead,
    LeadStatus,
)
from app.core.datetime_utils import now_ist
from app.main import app


import uuid
import random

@pytest_asyncio.fixture
async def super_admin_campaigns_setup(db_session):
    """
    Sets up two multi-tenant organizations (Org Alpha and Org Beta) in Master DB,
    each with its own SQLite database and campaigns across all 4 statuses:
    - Upcoming
    - Ongoing
    - Completed
    - Deleted (soft-deleted with audit fields)
    """
    uid = uuid.uuid4().hex[:6]
    db_name_a = f"test_tenant_sa_a_{uid}"
    db_name_b = f"test_tenant_sa_b_{uid}"
    db_file_a = f"./{db_name_a}.db"
    db_file_b = f"./{db_name_b}.db"
    tenant_a_url = f"sqlite+aiosqlite:///{db_file_a}"
    tenant_b_url = f"sqlite+aiosqlite:///{db_file_b}"

    engine_a = create_async_engine(tenant_a_url, echo=False)
    engine_b = create_async_engine(tenant_b_url, echo=False)

    async with engine_a.begin() as conn:
        await conn.run_sync(TenantBase.metadata.drop_all)
        await conn.run_sync(TenantBase.metadata.create_all)

    async with engine_b.begin() as conn:
        await conn.run_sync(TenantBase.metadata.drop_all)
        await conn.run_sync(TenantBase.metadata.create_all)

    SessionA = async_sessionmaker(engine_a, expire_on_commit=False)
    SessionB = async_sessionmaker(engine_b, expire_on_commit=False)

    # 1. Register Organizations in Master DB
    reg_id_a = random.randint(100000, 499999)
    reg_id_b = random.randint(500000, 999999)
    org_code_a = f"ALP_{uid}".upper()
    org_code_b = f"BET_{uid}".upper()

    org_a = Organization(
        org_name="Alpha Tech Solutions",
        org_code=org_code_a,
        gst_number=f"27AAA{uid[:4].upper()}1Z1",
        status=OrganizationStatus.ACTIVE,
        registration_request_id=reg_id_a,
    )
    org_b = Organization(
        org_name="Beta Retailers",
        org_code=org_code_b,
        gst_number=f"27BBB{uid[:4].upper()}2Z2",
        status=OrganizationStatus.ACTIVE,
        registration_request_id=reg_id_b,
    )
    db_session.add_all([org_a, org_b])
    await db_session.flush()

    tdb_a = TenantDatabase(
        organization_id=org_a.id,
        db_server=tenant_a_url,
        db_name=db_name_a,
        provisioning_status=ProvisioningStatus.READY,
    )
    tdb_b = TenantDatabase(
        organization_id=org_b.id,
        db_server=tenant_b_url,
        db_name=db_name_b,
        provisioning_status=ProvisioningStatus.READY,
    )
    db_session.add_all([tdb_a, tdb_b])
    await db_session.commit()

    tenant_db_manager._sessionmaker_cache[tenant_a_url] = SessionA
    tenant_db_manager._engine_cache[tenant_a_url] = engine_a
    tenant_db_manager._sessionmaker_cache[tenant_b_url] = SessionB
    tenant_db_manager._engine_cache[tenant_b_url] = engine_b

    now = now_ist()

    # 2. Seed Org A (Super Admin, Admin, Agent + 4 campaigns covering all 4 statuses)
    async with SessionA() as session_a:
        sa_a = User(
            full_name="Alpha Super Admin",
            email="superadmin@alpha.com",
            role=UserRole.SUPER_ADMIN,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
        )
        admin_a = User(
            full_name="Alpha Admin",
            email="admin@alpha.com",
            role=UserRole.ADMIN,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
        )
        agent_a = User(
            full_name="Alpha Agent",
            email="agent@alpha.com",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
        )
        session_a.add_all([sa_a, admin_a, agent_a])
        await session_a.flush()

        # Campaign 1: Upcoming
        camp_upcoming = Campaign(
            name="Alpha Upcoming Campaign",
            description="Campaign scheduled for next month",
            status=CampaignStatus.UPCOMING.value,
            start_date=now.date() + timedelta(days=7),
            end_date=now.date() + timedelta(days=30),
            calling_hours_start="10:00",
            calling_hours_end="18:00",
            assigned_to_all=False,
            created_by=sa_a.id,
            created_at=now - timedelta(days=1),
            updated_at=now - timedelta(days=1),
        )
        # Campaign 2: Ongoing
        camp_ongoing = Campaign(
            name="Alpha Ongoing Active Campaign",
            description="Currently running outbound sales",
            status=CampaignStatus.ONGOING.value,
            start_date=now.date() - timedelta(days=2),
            end_date=now.date() + timedelta(days=10),
            calling_hours_start="09:00",
            calling_hours_end="19:00",
            assigned_to_all=True,
            created_by=sa_a.id,
            created_at=now - timedelta(days=2),
            updated_at=now - timedelta(days=2),
        )
        # Campaign 3: Completed
        camp_completed = Campaign(
            name="Alpha Completed Q3 Campaign",
            description="Finished campaign with execution done",
            status=CampaignStatus.COMPLETED.value,
            start_date=now.date() - timedelta(days=30),
            end_date=now.date() - timedelta(days=5),
            calling_hours_start="09:00",
            calling_hours_end="18:00",
            assigned_to_all=False,
            created_by=sa_a.id,
            created_at=now - timedelta(days=30),
            updated_at=now - timedelta(days=5),
        )
        # Campaign 4: Deleted (Soft-deleted with retention metadata)
        camp_deleted = Campaign(
            name="Alpha Discontinued Deleted Campaign",
            description="Old campaign retained in database for audit",
            status=CampaignStatus.DELETED.value,
            start_date=now.date() - timedelta(days=60),
            end_date=now.date() - timedelta(days=40),
            calling_hours_start="10:00",
            calling_hours_end="17:00",
            assigned_to_all=False,
            created_by=sa_a.id,
            deleted_at=now - timedelta(days=10),
            deleted_by=sa_a.id,
            deletion_reason="Strategy pivoted, retained for records",
            created_at=now - timedelta(days=60),
            updated_at=now - timedelta(days=10),
        )

        session_a.add_all([camp_upcoming, camp_ongoing, camp_completed, camp_deleted])
        await session_a.flush()

        # Add explicit agents and leads to Ongoing campaign
        session_a.add(CampaignAgent(campaign_id=camp_ongoing.id, user_id=agent_a.id, is_active=True))
        lead_pending = Lead(
            campaign_id=camp_ongoing.id,
            assigned_user_id=agent_a.id,
            first_name="Raj",
            last_name="Sharma",
            phone="+919876543201",
            status=LeadStatus.ASSIGNED.value,
        )
        lead_completed = Lead(
            campaign_id=camp_ongoing.id,
            assigned_user_id=agent_a.id,
            first_name="Sneha",
            last_name="Patel",
            phone="+919876543202",
            status=LeadStatus.CONNECTED.value,
        )
        lead_retry = Lead(
            campaign_id=camp_ongoing.id,
            assigned_user_id=agent_a.id,
            first_name="Amit",
            last_name="Verma",
            phone="+919876543203",
            status=LeadStatus.RETRY_PENDING.value,
        )
        session_a.add_all([lead_pending, lead_completed, lead_retry])
        await session_a.commit()

        sa_a_id = sa_a.id
        admin_a_id = admin_a.id
        agent_a_id = agent_a.id

    # 3. Seed Org B (Super Admin + 2 campaigns: 1 ongoing, 1 completed)
    async with SessionB() as session_b:
        sa_b = User(
            full_name="Beta Super Admin",
            email="superadmin@beta.com",
            role=UserRole.SUPER_ADMIN,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
        )
        session_b.add(sa_b)
        await session_b.flush()

        camp_b_ongoing = Campaign(
            name="Beta Active Outbound",
            description="Beta marketing drive",
            status=CampaignStatus.ONGOING.value,
            start_date=now.date(),
            end_date=now.date() + timedelta(days=15),
            assigned_to_all=True,
            created_by=sa_b.id,
            created_at=now,
            updated_at=now,
        )
        camp_b_completed = Campaign(
            name="Beta Completed Winter Sale",
            description="Beta holiday season done",
            status=CampaignStatus.COMPLETED.value,
            start_date=now.date() - timedelta(days=20),
            end_date=now.date() - timedelta(days=1),
            assigned_to_all=False,
            created_by=sa_b.id,
            created_at=now - timedelta(days=20),
            updated_at=now - timedelta(days=1),
        )
        session_b.add_all([camp_b_ongoing, camp_b_completed])
        await session_b.commit()

        sa_b_id = sa_b.id

    yield {
        "org_a": org_a,
        "org_b": org_b,
        "sa_a_id": sa_a_id,
        "admin_a_id": admin_a_id,
        "agent_a_id": agent_a_id,
        "sa_b_id": sa_b_id,
    }

    # Cleanup DB engines and files safely
    await engine_a.dispose()
    await engine_b.dispose()
    for path in [db_file_a, db_file_b]:
        if os.path.exists(path):
            try:
                os.remove(path)
            except Exception:
                pass


@pytest.mark.asyncio
async def test_super_admin_retrieves_all_statuses_in_single_call(client: AsyncClient, super_admin_campaigns_setup):
    """
    Requirement: Returns campaigns across all 4 statuses (Upcoming, Ongoing, Completed, Deleted)
    in a single response, including soft-deleted campaigns and status counts badge metadata.
    """
    setup = super_admin_campaigns_setup
    org_a = setup["org_a"]

    token = create_access_token({
        "sub": str(setup["sa_a_id"]),
        "tenant_id": org_a.id,
        "org_id": org_a.id,
        "org_code": org_a.org_code,
        "role": "super_admin",
        "scope": "full_access",
    })

    # Call dedicated Super Admin campaigns endpoint
    res = await client.get(
        "/api/v1/super-admin/campaigns",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 200, res.text
    data = res.json()

    assert data["success"] is True
    # Org A's Super Admin sees all 4 campaigns under Org A (strictly isolated from Org B)
    assert data["total"] == 4
    assert len(data["items"]) == 4

    # Verify status_counts badge dictionary contains all 4 statuses + all
    counts = data["status_counts"]
    assert counts["all"] == 4
    assert counts["upcoming"] == 1
    assert counts["ongoing"] == 1
    assert counts["completed"] == 1
    assert counts["deleted"] == 1

    # Verify statuses present in items
    statuses_in_items = {c["status"] for c in data["items"]}
    assert "upcoming" in statuses_in_items
    assert "ongoing" in statuses_in_items
    assert "completed" in statuses_in_items
    assert "deleted" in statuses_in_items

    # Verify deleted campaign contains retention and audit metadata
    deleted_camps = [c for c in data["items"] if c["status"] == "deleted"]
    assert len(deleted_camps) == 1
    del_c = deleted_camps[0]
    assert del_c["name"] == "Alpha Discontinued Deleted Campaign"
    assert del_c["deleted_at"] is not None
    assert del_c["deleted_by"] == setup["sa_a_id"]
    assert del_c["deletion_reason"] == "Strategy pivoted, retained for records"
    assert del_c["organization"]["org_code"] == org_a.org_code

    # Verify lead metrics aggregation on ongoing campaign
    ongoing_camps = [c for c in data["items"] if c["name"] == "Alpha Ongoing Active Campaign"]
    assert len(ongoing_camps) == 1
    on_c = ongoing_camps[0]
    assert on_c["total_leads_count"] == 3
    assert on_c["completed_leads_count"] == 1
    assert on_c["pending_leads_count"] == 1
    assert on_c["retry_leads_count"] == 1
    assert on_c["assigned_agents_count"] >= 1


@pytest.mark.asyncio
async def test_super_admin_dashboard_status_tabs_filtering(client: AsyncClient, super_admin_campaigns_setup):
    """
    Requirement: Super Admin Dashboard has 4 status-based tabs:
    Upcoming, Ongoing, Completed, Deleted.
    When filtering by tab, items are filtered accordingly, while status_counts retains all badge counts!
    """
    setup = super_admin_campaigns_setup
    org_a = setup["org_a"]

    token = create_access_token({
        "sub": str(setup["sa_a_id"]),
        "tenant_id": org_a.id,
        "org_id": org_a.id,
        "org_code": org_a.org_code,
        "role": "super_admin",
        "scope": "full_access",
    })

    # 1. Upcoming tab
    res_upcoming = await client.get(
        "/api/v1/super-admin/campaigns?status=upcoming",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res_upcoming.status_code == 200
    data_up = res_upcoming.json()
    assert data_up["total"] == 1
    assert all(c["status"] == "upcoming" for c in data_up["items"])
    # Tab badge counts remain intact
    assert data_up["status_counts"]["upcoming"] == 1
    assert data_up["status_counts"]["deleted"] == 1

    # 2. Ongoing tab
    res_ongoing = await client.get(
        "/api/v1/super-admin/campaigns?status=ongoing",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res_ongoing.status_code == 200
    data_on = res_ongoing.json()
    assert data_on["total"] == 1
    assert all(c["status"] == "ongoing" for c in data_on["items"])

    # 3. Completed tab
    res_completed = await client.get(
        "/api/v1/super-admin/campaigns?status=completed",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res_completed.status_code == 200
    data_comp = res_completed.json()
    assert data_comp["total"] == 1
    assert all(c["status"] == "completed" for c in data_comp["items"])

    # 4. Deleted tab
    res_deleted = await client.get(
        "/api/v1/super-admin/campaigns?status=deleted",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res_deleted.status_code == 200
    data_del = res_deleted.json()
    assert data_del["total"] == 1
    assert data_del["items"][0]["status"] == "deleted"
    assert data_del["items"][0]["deletion_reason"] is not None


@pytest.mark.asyncio
async def test_super_admin_cross_organization_and_isolation(client: AsyncClient, super_admin_campaigns_setup):
    """
    Requirement: Retrieves campaigns across all organizations, with optional filtering by organization_id.
    """
    setup = super_admin_campaigns_setup
    org_a = setup["org_a"]
    org_b = setup["org_b"]

    # 1. Org A's Super Admin token
    token_sa_a = create_access_token({
        "sub": str(setup["sa_a_id"]),
        "tenant_id": org_a.id,
        "org_id": org_a.id,
        "role": "super_admin",
        "scope": "full_access",
    })

    # Org A's Super Admin sees all 4 campaigns under Org A
    res_sa_a = await client.get(
        "/api/v1/super-admin/campaigns",
        headers={"Authorization": f"Bearer {token_sa_a}"},
    )
    assert res_sa_a.status_code == 200
    data_sa_a = res_sa_a.json()
    assert data_sa_a["total"] == 4
    assert all(c["organization"]["id"] == org_a.id for c in data_sa_a["items"])

    # 2. Org B's Super Admin token
    token_sa_b = create_access_token({
        "sub": str(setup["sa_b_id"]),
        "tenant_id": org_b.id,
        "org_id": org_b.id,
        "role": "super_admin",
        "scope": "full_access",
    })
    res_sa_b = await client.get(
        "/api/v1/super-admin/campaigns",
        headers={"Authorization": f"Bearer {token_sa_b}"},
    )
    assert res_sa_b.status_code == 200
    data_sa_b = res_sa_b.json()
    assert data_sa_b["total"] == 2
    assert all(c["organization"]["id"] == org_b.id for c in data_sa_b["items"])

    # 3. Platform Owner can inspect across all organizations
    owner_token = create_access_token({
        "sub": "999",
        "role": "owner",
        "scope": "full_access",
    })
    res_all = await client.get(
        "/api/v1/super-admin/campaigns",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert res_all.status_code == 200
    assert res_all.json()["total"] == 6


@pytest.mark.asyncio
async def test_super_admin_search_and_pagination(client: AsyncClient, super_admin_campaigns_setup):
    """
    Requirement: Pagination and search filtering across campaigns.
    """
    setup = super_admin_campaigns_setup
    org_a = setup["org_a"]
    token = create_access_token({
        "sub": str(setup["sa_a_id"]),
        "tenant_id": org_a.id,
        "org_id": org_a.id,
        "role": "super_admin",
        "scope": "full_access",
    })

    # Search for 'Discontinued' in Org A
    res_search = await client.get(
        "/api/v1/super-admin/campaigns?search=Discontinued",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res_search.status_code == 200
    data_s = res_search.json()
    assert data_s["total"] == 1
    assert data_s["items"][0]["name"] == "Alpha Discontinued Deleted Campaign"

    # Pagination: page_size=2
    res_page1 = await client.get(
        "/api/v1/super-admin/campaigns?page=1&page_size=2",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res_page1.status_code == 200
    data_p1 = res_page1.json()
    assert len(data_p1["items"]) == 2
    assert data_p1["total"] == 4
    assert data_p1["total_pages"] == 2
    assert data_p1["page"] == 1


@pytest.mark.asyncio
async def test_super_admin_endpoint_authorization_guards(client: AsyncClient, super_admin_campaigns_setup):
    """
    Requirement: Ensure the endpoint is accessible only to authorized Super Admins.
    Employees and regular Admins are denied with 403 Forbidden.
    Platform Owners and Super Admins are allowed.
    """
    setup = super_admin_campaigns_setup
    org_a = setup["org_a"]

    # 1. Super Admin -> 200 OK
    sa_token = create_access_token({
        "sub": str(setup["sa_a_id"]),
        "tenant_id": org_a.id,
        "role": "super_admin",
        "scope": "full_access",
    })
    res_sa = await client.get(
        "/api/v1/super-admin/campaigns",
        headers={"Authorization": f"Bearer {sa_token}"},
    )
    assert res_sa.status_code == 200

    # 2. Platform Owner -> 200 OK
    owner_token = create_access_token({
        "sub": "999",
        "role": "owner",
        "scope": "full_access",
    })
    res_owner = await client.get(
        "/api/v1/super-admin/campaigns",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert res_owner.status_code == 200

    # 3. Regular Employee -> 403 Forbidden
    emp_token = create_access_token({
        "sub": str(setup["agent_a_id"]),
        "tenant_id": org_a.id,
        "role": "employee",
        "scope": "full_access",
    })
    res_emp = await client.get(
        "/api/v1/super-admin/campaigns",
        headers={"Authorization": f"Bearer {emp_token}"},
    )
    assert res_emp.status_code == 403
    assert "Only Super Administrators" in res_emp.json()["detail"]

    # 4. Tenant Admin (not Super Admin) -> 403 Forbidden
    adm_token = create_access_token({
        "sub": str(setup["admin_a_id"]),
        "tenant_id": org_a.id,
        "role": "admin",
        "scope": "full_access",
    })
    res_adm = await client.get(
        "/api/v1/super-admin/campaigns",
        headers={"Authorization": f"Bearer {adm_token}"},
    )
    assert res_adm.status_code == 403
    assert "Only Super Administrators" in res_adm.json()["detail"]

    # 5. Missing Token -> 401 Unauthorized
    res_anon = await client.get("/api/v1/super-admin/campaigns")
    assert res_anon.status_code in (401, 403)


@pytest.mark.asyncio
async def test_admin_campaigns_alias_endpoint(client: AsyncClient, super_admin_campaigns_setup):
    """
    Requirement: Verify that GET /api/v1/admin/campaigns is available as a supported alias.
    """
    setup = super_admin_campaigns_setup
    org_a = setup["org_a"]

    token = create_access_token({
        "sub": str(setup["sa_a_id"]),
        "tenant_id": org_a.id,
        "role": "super_admin",
        "scope": "full_access",
    })

    res = await client.get(
        "/api/v1/admin/campaigns",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["total"] == 4
    assert data["status_counts"]["all"] == 4


@pytest.mark.asyncio
async def test_admin_campaigns_with_agent_group_assigned(
    client: AsyncClient,
    super_admin_campaigns_setup,
    db_session,
):
    """
    Regression test: Listing campaigns via GET /api/v1/admin/campaigns must NOT fail
    with MissingGreenlet when any campaign has an AgentGroup (group_id) assigned.
    """
    setup = super_admin_campaigns_setup
    org_a = setup["org_a"]

    tdb_res = await db_session.execute(
        select(TenantDatabase).where(TenantDatabase.organization_id == org_a.id)
    )
    tdb = tdb_res.scalar_one()
    SessionA = tenant_db_manager.get_tenant_sessionmaker(tdb.db_server, tdb.db_name)

    now = now_ist()
    async with SessionA() as session_a:
        grp = AgentGroup(
            name="Wadaki Office",
            description="Regression test group",
            is_active=True,
            created_by=setup["sa_a_id"],
        )
        session_a.add(grp)
        await session_a.flush()

        camp = Campaign(
            name="12 Nov 2026 B2C",
            description="Campaign with group assigned",
            status=CampaignStatus.ONGOING.value,
            start_date=now.date(),
            end_date=now.date() + timedelta(days=10),
            calling_hours_start="09:00",
            calling_hours_end="18:00",
            assigned_to_all=False,
            group_id=grp.id,
            created_by=setup["sa_a_id"],
        )
        session_a.add(camp)
        await session_a.commit()
        group_id = grp.id
        created_camp_id = camp.id

    token = create_access_token({
        "sub": str(setup["sa_a_id"]),
        "tenant_id": org_a.id,
        "org_id": org_a.id,
        "org_code": org_a.org_code,
        "role": "super_admin",
        "scope": "full_access",
    })
    headers = {"Authorization": f"Bearer {token}"}

    list_res = await client.get("/api/v1/admin/campaigns", headers=headers)
    assert list_res.status_code == 200, list_res.text
    list_data = list_res.json()
    assert list_data["total"] == 5
    matched = next((c for c in list_data["items"] if c["id"] == created_camp_id), None)
    assert matched is not None
    assert matched["group_id"] == group_id
    assert matched["group_name"] == "Wadaki Office"


@pytest.mark.asyncio
async def test_campaign_status_dynamically_transitions_to_ongoing_when_started(
    client: AsyncClient, super_admin_campaigns_setup, db_session
):
    """
    Regression Test:
    Verifies that a campaign created with status 'upcoming' whose start_date has arrived
    (start_date <= today <= end_date) dynamically resolves to 'ongoing' in:
    1. GET /api/v1/admin/campaigns item status
    2. status_counts.ongoing count
    3. Status tab filtering (?status=ongoing)
    4. Database record auto-sync
    Also verifies creating a campaign with future date sets 'upcoming', while current date sets 'ongoing'.
    """
    setup = super_admin_campaigns_setup
    org_a = setup["org_a"]

    tdb_res = await db_session.execute(
        select(TenantDatabase).where(TenantDatabase.organization_id == org_a.id)
    )
    tdb = tdb_res.scalar_one()
    SessionA = tenant_db_manager.get_tenant_sessionmaker(tdb.db_server, tdb.db_name)

    now = now_ist()
    # Insert a campaign that was saved with status 'upcoming' but timeframe is active (started 2 days ago)
    async with SessionA() as session_a:
        active_camp = Campaign(
            name="Meta Leads Active Drive",
            description="Campaign with timeframe already started",
            status=CampaignStatus.UPCOMING.value,  # Intentionally stale 'upcoming' in DB
            start_date=now.date() - timedelta(days=2),
            end_date=now.date() + timedelta(days=20),
            calling_hours_start="09:00",
            calling_hours_end="19:00",
            assigned_to_all=True,
            created_by=setup["sa_a_id"],
        )
        session_a.add(active_camp)
        await session_a.commit()
        active_camp_id = active_camp.id

    token = create_access_token({
        "sub": str(setup["sa_a_id"]),
        "tenant_id": org_a.id,
        "org_id": org_a.id,
        "org_code": org_a.org_code,
        "role": "admin",
        "scope": "full_access",
    })
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Fetch all campaigns
    res = await client.get("/api/v1/admin/campaigns", headers=headers)
    assert res.status_code == 200, res.text
    data = res.json()

    # Find the inserted campaign
    target = next((c for c in data["items"] if c["id"] == active_camp_id), None)
    assert target is not None
    # Must be 'ongoing', NOT 'upcoming'
    assert target["status"] == "ongoing", f"Expected ongoing, got {target['status']}"

    # 2. Status counts must reflect the campaign in 'ongoing'
    counts = data["status_counts"]
    assert counts["ongoing"] >= 2  # Original 1 ongoing + this 1 newly ongoing

    # 3. Filter by ?status=ongoing must return this campaign
    filter_res = await client.get("/api/v1/admin/campaigns?status=ongoing", headers=headers)
    assert filter_res.status_code == 200
    filter_data = filter_res.json()
    ongoing_ids = [c["id"] for c in filter_data["items"]]
    assert active_camp_id in ongoing_ids

    # 4. Filter by ?status=upcoming must NOT return this campaign
    upcoming_res = await client.get("/api/v1/admin/campaigns?status=upcoming", headers=headers)
    assert upcoming_res.status_code == 200
    upcoming_data = upcoming_res.json()
    upcoming_ids = [c["id"] for c in upcoming_data["items"]]
    assert active_camp_id not in upcoming_ids

    # 5. Database record must be synced
    async with SessionA() as session_a:
        db_camp = await session_a.get(Campaign, active_camp_id)
        assert db_camp.status == "ongoing"


@pytest.mark.asyncio
async def test_campaign_status_time_window_on_start_and_end_day(
    client: AsyncClient, super_admin_campaigns_setup, db_session
):
    """
    Verifies that on start_date, a campaign whose calling_hours_start has not arrived
    remains 'upcoming' (e.g. start at 03:10 / 15:10 while clock is 03:00 / 15:00).
    Once calling_hours_start has passed, it resolves to 'ongoing'.
    And on end_date, if calling_hours_end has passed, it resolves to 'completed'.
    """
    from app.modules.autodialer.models import resolve_campaign_status

    now = now_ist()
    today = now.date()

    # Case 1: Start date is today, but calling window starts 2 hours in future -> UPCOMING
    future_start = (now + timedelta(hours=2)).strftime("%H:%M")
    future_end = (now + timedelta(hours=5)).strftime("%H:%M")
    st_future = resolve_campaign_status(
        status="ongoing",
        start_date=today,
        end_date=today + timedelta(days=2),
        calling_hours_start=future_start,
        calling_hours_end=future_end,
    )
    assert st_future == "upcoming", f"Expected upcoming before start time, got {st_future}"

    # Case 2: Start date is today, and calling window started 1 hour ago -> ONGOING
    past_start = (now - timedelta(hours=1)).strftime("%H:%M")
    past_end = (now + timedelta(hours=3)).strftime("%H:%M")
    st_ongoing = resolve_campaign_status(
        status="upcoming",
        start_date=today,
        end_date=today + timedelta(days=2),
        calling_hours_start=past_start,
        calling_hours_end=past_end,
    )
    assert st_ongoing == "ongoing", f"Expected ongoing after start time, got {st_ongoing}"

    # Case 3: End date is today, and calling window ended 1 hour ago -> COMPLETED
    ended_start = (now - timedelta(hours=3)).strftime("%H:%M")
    ended_end = (now - timedelta(hours=1)).strftime("%H:%M")
    st_completed = resolve_campaign_status(
        status="ongoing",
        start_date=today - timedelta(days=2),
        end_date=today,
        calling_hours_start=ended_start,
        calling_hours_end=ended_end,
    )
    assert st_completed == "completed", f"Expected completed after end time, got {st_completed}"
