import pytest
from httpx import AsyncClient
from sqlalchemy import select
from app.modules.setup.models import SetupInvite
from app.modules.organizations.models import Organization, OrganizationStatus


@pytest.mark.asyncio
async def test_end_to_end_setup_flow(client: AsyncClient, db_session):
    # 1. Submit registration
    reg_res = await client.post("/register", json={
        "org_name": "Full Setup Tech",
        "gst_number": "44AAACD4444A1Z4",
        "contact_name": "Setup Admin",
        "email": "admin@fullsetup.com",
        "phone": "+916666666666"
    })
    req_id = reg_res.json()["id"]

    # 2. Owner approves registration
    login_res = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    approve_res = await client.post(f"/owner/registrations/{req_id}/approve", headers=headers)
    assert approve_res.status_code == 200
    org_id = approve_res.json()["organization_id"]

    # 3. Generate a setup invite token manually to test setup routes (left intact for future reuse)
    from app.modules.setup.service import create_setup_invite
    raw_token, new_invite = await create_setup_invite(db_session, org_id, "admin@fullsetup.com")
    await db_session.commit()

    # 4. GET /setup/{token} info check
    info_res = await client.get(f"/setup/{raw_token}")
    assert info_res.status_code == 200
    info_data = info_res.json()
    assert info_data["org_name"] == "Full Setup Tech"
    assert info_data["email"] == "admin@fullsetup.com"

    # 5. POST /setup/{token}/complete
    complete_res = await client.post(
        f"/setup/{raw_token}/complete",
        json={"password": "secureadminpassword123"}
    )
    assert complete_res.status_code == 200
    assert "completed successfully" in complete_res.json()["message"]

    # Verify Organization is now ACTIVE in DB
    stmt_org = select(Organization).where(Organization.id == org_id)
    res_org = await db_session.execute(stmt_org)
    org = res_org.scalar_one()
    assert org.status == OrganizationStatus.ACTIVE

    # 6. Attempting to reuse the token -> 400 Bad Request
    reuse_res = await client.post(
        f"/setup/{raw_token}/complete",
        json={"password": "anotherpassword123"}
    )
    assert reuse_res.status_code == 400
    assert "already been used" in reuse_res.json()["message"]
