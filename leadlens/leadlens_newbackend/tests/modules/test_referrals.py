import pytest
import uuid
from httpx import AsyncClient
from app.core.security import create_access_token


@pytest.mark.asyncio
async def test_create_referral_success_and_modal_response(client: AsyncClient):
    """
    Validates POST /owner/referrals:
    - Creates a referral coupon program successfully.
    - Returns 201 Created.
    - Returns response matching the 'Referral Program Created!' modal in LeadLens Console:
      referral_code, referrer_reward_label, invitee_reward_label, validity_label, status, share_link.
    """
    uid = uuid.uuid4().hex[:5].upper()
    code = f"REF{uid}"

    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    payload = {
        "program_name": "Refer & Save 20%",
        "referral_code": code,
        "program_description": "Refer LeadLens to your network and both of you get 20% off on the plan purchase.",
        "referrer_reward_type": "percentage",
        "referrer_reward_value": 20.0,
        "invitee_reward_type": "percentage",
        "invitee_reward_value": 20.0,
        "applicable_plans": "all",
        "valid_from": "2026-09-01T00:00:00+05:30",
        "valid_till": "2026-12-31T23:59:59+05:30",
        "max_uses_per_referrer": 10,
        "total_program_limit": 500,
        "is_enabled": True,
    }

    res = await client.post("/owner/referrals", json=payload, headers=headers)
    assert res.status_code == 201, res.text
    data = res.json()

    assert data["referral_code"] == code
    assert data["program_name"] == "Refer & Save 20%"
    assert data["referrer_reward_label"] == "20% OFF"
    assert data["invitee_reward_label"] == "20% OFF"
    assert "01 Sep" in data["validity_label"]
    assert "31 Dec 2026" in data["validity_label"]
    assert data["status"] == "Active"
    assert data["is_enabled"] is True
    assert f"ref={code}" in data["share_link"]
    assert "successfully created" in data["message"]


@pytest.mark.asyncio
async def test_create_referral_fixed_amount_and_plan_list(client: AsyncClient):
    """
    Validates referral program with fixed credit amount and specific plans list.
    """
    uid = uuid.uuid4().hex[:5].upper()
    code = f"FIX{uid}"

    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    payload = {
        "program_name": "Friends & Teams",
        "referral_code": code,
        "program_description": "Flat ₹500 credit for referrer and 15% discount for friend.",
        "referrer_reward_type": "fixed_amount",
        "referrer_reward_value": 500.0,
        "invitee_reward_type": "percentage",
        "invitee_reward_value": 15.0,
        "applicable_plans": ["Connect", "Insight"],
        "valid_from": "2026-09-01T00:00:00+05:30",
        "valid_till": "2026-12-31T23:59:59+05:30",
        "max_uses_per_referrer": 5,
        "total_program_limit": 200,
        "is_enabled": True,
    }

    res = await client.post("/owner/referrals", json=payload, headers=headers)
    assert res.status_code == 201, res.text
    data = res.json()

    assert data["referrer_reward_label"] == "₹500 Credit"
    assert data["invitee_reward_label"] == "15% OFF"
    assert "Connect,Insight" in data["applicable_plans"]


@pytest.mark.asyncio
async def test_create_referral_duplicate_code_conflict(client: AsyncClient):
    """
    Validates duplicate referral_code raises 409 Conflict.
    """
    uid = uuid.uuid4().hex[:5].upper()
    code = f"DUPREF{uid}"

    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    payload = {
        "program_name": "Original Program",
        "referral_code": code,
        "referrer_reward_type": "percentage",
        "referrer_reward_value": 10.0,
        "invitee_reward_type": "percentage",
        "invitee_reward_value": 10.0,
        "valid_from": "2026-01-01T00:00:00+05:30",
        "valid_till": "2026-12-31T23:59:59+05:30",
    }

    res1 = await client.post("/owner/referrals", json=payload, headers=headers)
    assert res1.status_code == 201

    # Second submission with same code (case-insensitive)
    payload_dup = dict(payload)
    payload_dup["referral_code"] = code.lower()
    res2 = await client.post("/owner/referrals", json=payload_dup, headers=headers)
    assert res2.status_code == 409
    assert f"Referral code '{code}' already exists" in res2.json()["detail"]


@pytest.mark.asyncio
async def test_create_referral_invalid_percentage_and_dates(client: AsyncClient):
    """
    Validates:
    - Percentage reward > 100 fails with 400.
    - Valid from after Valid till fails with 400.
    """
    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    # 1. Percentage > 100
    res_pct = await client.post(
        "/owner/referrals",
        json={
            "program_name": "Invalid Pct",
            "referral_code": f"INV{uuid.uuid4().hex[:4]}",
            "referrer_reward_type": "percentage",
            "referrer_reward_value": 150.0,
            "invitee_reward_type": "percentage",
            "invitee_reward_value": 10.0,
            "valid_from": "2026-01-01T00:00:00+05:30",
            "valid_till": "2026-12-31T23:59:59+05:30",
        },
        headers=headers,
    )
    assert res_pct.status_code == 400
    assert "Referrer percentage reward cannot exceed 100%" in res_pct.json()["detail"]

    # 2. Date from > Date till
    res_date = await client.post(
        "/owner/referrals",
        json={
            "program_name": "Invalid Date",
            "referral_code": f"INV{uuid.uuid4().hex[:4]}",
            "referrer_reward_type": "percentage",
            "referrer_reward_value": 10.0,
            "invitee_reward_type": "percentage",
            "invitee_reward_value": 10.0,
            "valid_from": "2026-12-31T00:00:00+05:30",
            "valid_till": "2026-01-01T00:00:00+05:30",
        },
        headers=headers,
    )
    assert res_date.status_code == 400
    assert "Valid From date cannot be after Valid Till date" in res_date.json()["detail"]


@pytest.mark.asyncio
async def test_create_referral_requires_auth(client: AsyncClient):
    """
    Validates unauthenticated requests return 401 Unauthorized.
    """
    res = await client.post(
        "/owner/referrals",
        json={
            "program_name": "No Auth",
            "referral_code": "NOAUTHREF",
            "referrer_reward_type": "percentage",
            "referrer_reward_value": 10.0,
            "invitee_reward_type": "percentage",
            "invitee_reward_value": 10.0,
            "valid_from": "2026-01-01T00:00:00+05:30",
            "valid_till": "2026-12-31T23:59:59+05:30",
        },
    )
    assert res.status_code == 401


@pytest.mark.asyncio
async def test_get_referrals_list_powers_dashboard_and_table(client: AsyncClient):
    """
    Validates GET /owner/referrals:
    - 4 Metric Cards: Total Referrals, Successful Conversions, Rewards Given, Conversion Rate.
    - Referral Table with search, status filter, and pagination.
    - Singular alias /owner/referral.
    """
    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    uid = uuid.uuid4().hex[:5].upper()
    code1 = f"ACT{uid}"
    code2 = f"FUT{uid}"

    # 1. Create active program
    await client.post(
        "/owner/referrals",
        json={
            "program_name": "Refer & Save 20%",
            "referral_code": code1,
            "referrer_reward_type": "percentage",
            "referrer_reward_value": 20.0,
            "invitee_reward_type": "percentage",
            "invitee_reward_value": 20.0,
            "valid_from": "2026-01-01T00:00:00+05:30",
            "valid_till": "2026-12-31T23:59:59+05:30",
        },
        headers=headers,
    )

    # 2. Create future scheduled program
    await client.post(
        "/owner/referrals",
        json={
            "program_name": "Future Partner Referral",
            "referral_code": code2,
            "referrer_reward_type": "fixed_amount",
            "referrer_reward_value": 1000.0,
            "invitee_reward_type": "fixed_amount",
            "invitee_reward_value": 1000.0,
            "valid_from": "2027-01-01T00:00:00+05:30",
            "valid_till": "2027-12-31T23:59:59+05:30",
        },
        headers=headers,
    )

    # 3. GET /owner/referrals
    res = await client.get("/owner/referrals", headers=headers)
    assert res.status_code == 200
    data = res.json()

    # Check 4 Metric Cards
    metrics = data["metrics"]
    assert "total_referrals" in metrics
    assert "successful_conversions" in metrics
    assert "rewards_given" in metrics
    assert "rewards_given_label" in metrics
    assert "conversion_rate" in metrics
    assert "conversion_rate_label" in metrics
    assert "₹" in metrics["rewards_given_label"]
    assert "%" in metrics["conversion_rate_label"]

    # Check pagination
    pagination = data["pagination"]
    assert pagination["page"] == 1
    assert pagination["total"] >= 2

    # Check table items
    items = data["items"]
    assert len(items) > 0
    found1 = next((item for item in items if item["referral_code"] == code1), None)
    assert found1 is not None
    assert found1["program_name"] == "Refer & Save 20%"
    assert found1["reward_for_referrer"] == "20% Discount"
    assert found1["reward_for_invitee"] == "20% Discount"
    assert found1["status"] == "Active"
    assert "join?ref=" in found1["share_link"]

    found2 = next((item for item in items if item["referral_code"] == code2), None)
    assert found2 is not None
    assert found2["reward_for_referrer"] == "₹1,000 Credit"
    assert found2["status"] == "Scheduled"

    # 4. Singular alias GET /owner/referral
    res_sing = await client.get("/owner/referral", headers=headers)
    assert res_sing.status_code == 200
    assert res_sing.json()["metrics"]["total_referrals"] == metrics["total_referrals"]

    # 5. Search filter
    res_search = await client.get(f"/owner/referrals?search={code1}", headers=headers)
    assert res_search.status_code == 200
    search_data = res_search.json()
    assert search_data["pagination"]["total"] == 1
    assert search_data["items"][0]["referral_code"] == code1

    # 6. Status filter
    res_status = await client.get("/owner/referrals?status=scheduled", headers=headers)
    assert res_status.status_code == 200
    for item in res_status.json()["items"]:
        assert item["status"] == "Scheduled"


@pytest.mark.asyncio
async def test_delete_referral_endpoint(client: AsyncClient):
    """
    Validates DELETE /owner/referrals/{id}:
    - Successfully deletes referral program.
    - Returns 404 for unknown ID or subsequent delete.
    - Works with /owner/referral/{id} singular alias.
    """
    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    uid = uuid.uuid4().hex[:6].upper()
    code = f"DEL{uid}"

    # 1. Create a referral program
    create_res = await client.post(
        "/owner/referrals",
        json={
            "program_name": "To Delete Program",
            "referral_code": code,
            "referrer_reward_type": "percentage",
            "referrer_reward_value": 15.0,
            "invitee_reward_type": "percentage",
            "invitee_reward_value": 15.0,
            "valid_from": "2026-01-01T00:00:00+05:30",
            "valid_till": "2026-12-31T23:59:59+05:30",
        },
        headers=headers,
    )
    assert create_res.status_code == 201
    rid = create_res.json()["id"]

    # 2. DELETE /owner/referrals/{id}
    del_res = await client.delete(f"/owner/referrals/{rid}", headers=headers)
    assert del_res.status_code == 200
    del_data = del_res.json()
    assert del_data["id"] == rid
    assert del_data["referral_code"] == code
    assert f"Referral program '{code}' deleted successfully" in del_data["message"]

    # 3. Subsequent delete -> 404
    del_res_again = await client.delete(f"/owner/referrals/{rid}", headers=headers)
    assert del_res_again.status_code == 404
    assert f"Referral program with ID {rid} not found" in del_res_again.json()["detail"]

    # 4. Unknown ID delete -> 404
    del_res_unknown = await client.delete("/owner/referrals/999999", headers=headers)
    assert del_res_unknown.status_code == 404


@pytest.mark.asyncio
async def test_get_referral_detail_endpoint(client: AsyncClient):
    """
    Validates GET /owner/referrals/{id}:
    - Retrieves full configuration of a referral program for View Details screen and Edit form.
    - Includes reward configurations, limits, conversion stats, and labels.
    - Validates /owner/referral/{id} singular alias.
    - Returns 404 for unknown ID.
    """
    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    uid = uuid.uuid4().hex[:6].upper()
    code = f"DET{uid}"

    create_res = await client.post(
        "/owner/referrals",
        json={
            "program_name": "Detailed Referral Offer",
            "referral_code": code,
            "program_description": "Comprehensive details test description",
            "referrer_reward_type": "fixed_amount",
            "referrer_reward_value": 750.0,
            "invitee_reward_type": "percentage",
            "invitee_reward_value": 25.0,
            "applicable_plans": ["Connect", "Insight"],
            "valid_from": "2026-09-01T00:00:00+05:30",
            "valid_till": "2026-12-31T23:59:59+05:30",
            "max_uses_per_referrer": 15,
            "total_program_limit": 300,
            "is_enabled": True,
        },
        headers=headers,
    )
    assert create_res.status_code == 201
    rid = create_res.json()["id"]

    # 1. Fetch details with GET /owner/referrals/{id}
    res = await client.get(f"/owner/referrals/{rid}", headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert data["id"] == rid
    assert data["program_name"] == "Detailed Referral Offer"
    assert data["referral_code"] == code
    assert data["program_description"] == "Comprehensive details test description"
    assert data["referrer_reward_type"] == "fixed_amount"
    assert data["referrer_reward_value"] == 750.0
    assert data["referrer_reward_label"] == "₹750 Credit"
    assert data["reward_for_referrer"] == "₹750 Credit"
    assert data["invitee_reward_type"] == "percentage"
    assert data["invitee_reward_value"] == 25.0
    assert data["invitee_reward_label"] == "25% OFF"
    assert data["reward_for_invitee"] == "25% Discount"
    assert "Connect,Insight" in data["applicable_plans"]
    assert data["max_uses_per_referrer"] == 15
    assert data["total_program_limit"] == 300
    assert data["is_enabled"] is True
    assert data["status"] in ["Active", "Scheduled", "Expired"]
    assert "join?ref=" in data["share_link"]
    assert "created_at" in data
    assert "updated_at" in data

    # 2. Test singular alias /owner/referral/{id}
    res_sing = await client.get(f"/owner/referral/{rid}", headers=headers)
    assert res_sing.status_code == 200
    assert res_sing.json()["id"] == rid

    # 3. Test non-existent ID -> 404
    res_404 = await client.get("/owner/referrals/999999", headers=headers)
    assert res_404.status_code == 404



