import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_owner_login_success(client: AsyncClient):
    login_payload = {
        "email": "owner@leadlens.io",
        "password": "password123"
    }
    response = await client.post("/owner/login", json=login_payload)
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "owner@leadlens.io"
    assert data["user"]["role"] == "owner"


@pytest.mark.asyncio
async def test_owner_login_invalid_credentials(client: AsyncClient):
    login_payload = {
        "email": "owner@leadlens.io",
        "password": "wrongpassword"
    }
    response = await client.post("/owner/login", json=login_payload)
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_owner_list_registrations(client: AsyncClient):
    # Log in as owner
    login_res = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = login_res.json()["access_token"]

    headers = {"Authorization": f"Bearer {token}"}
    response = await client.get("/owner/registrations", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert "total" in data


@pytest.mark.asyncio
async def test_reject_registration_flow(client: AsyncClient):
    # Submit registration
    reg_res = await client.post("/register", json={
        "org_name": "Reject Me Inc",
        "gst_number": "11AAACR1111A1Z1",
        "contact_name": "Reject User",
        "email": "reject@test.com",
        "phone": "+919999999999"
    })
    req_id = reg_res.json()["id"]

    # Log in as owner
    login_res = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Reject request
    reject_res = await client.post(
        f"/owner/registrations/{req_id}/reject",
        json={"reason": "Incomplete GST details"},
        headers=headers
    )
    assert reject_res.status_code == 200
    data = reject_res.json()
    assert data["status"] == "rejected"
    assert data["rejection_reason"] == "Incomplete GST details"

    # Attempt second rejection -> 409 Conflict
    second_reject = await client.post(
        f"/owner/registrations/{req_id}/reject",
        json={"reason": "Another reason"},
        headers=headers
    )
    assert second_reject.status_code == 409


@pytest.mark.asyncio
async def test_reviewer_role_cannot_approve(client: AsyncClient):
    # Submit registration
    reg_res = await client.post("/register", json={
        "org_name": "Reviewer Test Org",
        "gst_number": "22AAACB2222A1Z2",
        "contact_name": "Reviewer User",
        "email": "reviewer_test@test.com",
        "phone": "+918888888888"
    })
    req_id = reg_res.json()["id"]

    # Log in as reviewer
    login_res = await client.post("/owner/login", json={"email": "reviewer@leadlens.io", "password": "password123"})
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Attempt approval with reviewer role -> 403 Forbidden
    approve_res = await client.post(f"/owner/registrations/{req_id}/approve", headers=headers)
    assert approve_res.status_code == 403


@pytest.mark.asyncio
async def test_approve_registration_flow_success(client: AsyncClient):
    # Submit registration
    reg_res = await client.post("/register", json={
        "org_name": "Approve Me Corp",
        "gst_number": "33AAACC3333A1Z3",
        "contact_name": "Approve User",
        "email": "approve_user@test.com",
        "phone": "+917777777777"
    })
    req_id = reg_res.json()["id"]

    # Log in as owner
    login_res = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Approve registration
    approve_res = await client.post(f"/owner/registrations/{req_id}/approve", headers=headers)
    assert approve_res.status_code == 200
    data = approve_res.json()
    assert "organization_id" in data
    assert "org_code" in data
    assert data["setup_link_sent_to"] == "approve_user@test.com"
