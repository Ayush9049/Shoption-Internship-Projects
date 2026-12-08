import pytest
import uuid
from httpx import AsyncClient
from app.core.security import create_access_token


@pytest.mark.asyncio
async def test_create_coupon_success_and_modal_response(client: AsyncClient):
    """
    Validates POST /owner/coupons:
    - Creates a coupon successfully.
    - Returns 201 Created.
    - Returns fields matching the 'Coupon Created Successfully!' modal in LeadLens Console:
      coupon_code, discount_label, validity_label, status, share_link, message.
    """
    uid = uuid.uuid4().hex[:6].upper()
    code = f"TEST{uid}"
    
    # Owner login token
    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    payload = {
        "coupon_code": code,
        "coupon_name": "Test Welcome Offer",
        "coupon_description": "Get 10% off on orders above ₹1,000. Maximum discount of ₹500.",
        "is_enabled": True,
        "discount_type": "percentage",
        "discount_value": 10.0,
        "max_discount_amount": 500.0,
        "apply_discount_on": "grand_total",
        "order_conditions": {
            "min_order_amount": 1000.0,
            "min_quantity": 0,
            "max_quantity": 0
        },
        "customer_conditions": {
            "applicable_customer_group": "all",
            "applicable_plans": "all",
            "valid_from": "2026-09-01T00:00:00+05:30",
            "valid_till": "2026-12-01T23:59:59+05:30",
            "max_usage_global": 100,
            "per_user_limit": 1
        }
    }

    res = await client.post("/owner/coupons", json=payload, headers=headers)
    assert res.status_code == 201, res.text
    data = res.json()

    assert data["coupon_code"] == code
    assert data["coupon_name"] == "Test Welcome Offer"
    assert data["discount_label"] == "10% OFF"
    assert "01 Sep" in data["validity_label"]
    assert "01 Dec 2026" in data["validity_label"]
    assert data["status"] in ["Active", "Scheduled", "Expired"]
    assert data["is_enabled"] is True
    assert f"coupon={code}" in data["share_link"]
    assert "created and is ready to be shared" in data["message"]
    assert data["max_usage_global"] == 100
    assert data["usage_count"] == 0
    assert data["per_user_limit"] == 1


@pytest.mark.asyncio
async def test_create_coupon_matches_ui_form_fields(client: AsyncClient):
    """
    Validates form payload directly matching 'Create Custom Coupon' UI form:
    - No coupon_name provided in form -> defaults to coupon_code
    - usage_count field provided (0) -> stored and returned in response
    """
    uid = uuid.uuid4().hex[:6].upper()
    code = f"UIFORM{uid}"
    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    payload = {
        "coupon_code": code,
        # coupon_name is omitted (not on UI form)
        "coupon_description": "Get 10% off on orders above ₹1,000. Maximum discount of ₹500.",
        "is_enabled": True,
        "discount_type": "percentage",
        "discount_value": 10.0,
        "max_discount_amount": 500.0,
        "apply_discount_on": "grand_total",
        "order_conditions": {
            "min_order_amount": 1000.0,
            "min_quantity": 0,
            "max_quantity": 0
        },
        "customer_conditions": {
            "applicable_customer_group": "all",
            "valid_from": "2026-09-01T00:00:00+05:30",
            "valid_till": "2026-12-01T23:59:59+05:30",
            "max_usage_global": 100,
            "usage_count": 0,
            "per_user_limit": 1
        }
    }

    res = await client.post("/owner/coupons", json=payload, headers=headers)
    assert res.status_code == 201, res.text
    data = res.json()

    assert data["coupon_code"] == code
    # Verifies coupon_name defaulted cleanly to coupon_code
    assert data["coupon_name"] == code
    assert data["usage_count"] == 0
    assert data["max_usage_global"] == 100
    assert data["per_user_limit"] == 1


@pytest.mark.asyncio
async def test_create_coupon_duplicate_code_conflict(client: AsyncClient):
    """
    Validates that submitting an existing coupon_code returns 409 Conflict.
    """
    uid = uuid.uuid4().hex[:6].upper()
    code = f"DUP{uid}"
    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    payload = {
        "coupon_code": code,
        "coupon_name": "Original Coupon",
        "discount_type": "amount",
        "discount_value": 200.0,
        "valid_from": "2026-01-01T00:00:00+05:30",
        "valid_till": "2026-12-31T23:59:59+05:30"
    }

    res1 = await client.post("/owner/coupons", json=payload, headers=headers)
    assert res1.status_code == 201

    # Second submission with same code (case-insensitive)
    payload_dup = dict(payload)
    payload_dup["coupon_code"] = code.lower()
    res2 = await client.post("/owner/coupons", json=payload_dup, headers=headers)
    assert res2.status_code == 409
    assert f"Coupon code '{code}' already exists" in res2.json()["detail"]


@pytest.mark.asyncio
async def test_create_coupon_invalid_discount_and_dates(client: AsyncClient):
    """
    Validates validation rules:
    - Percentage discount > 100 fails with 400.
    - Valid from after Valid till fails with 400.
    """
    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    # 1. Percentage > 100
    res_pct = await client.post(
        "/owner/coupons",
        json={
            "coupon_code": f"INV{uuid.uuid4().hex[:4]}",
            "discount_type": "percentage",
            "discount_value": 150.0,
        },
        headers=headers,
    )
    assert res_pct.status_code == 400
    assert "Percentage discount cannot exceed 100%" in res_pct.json()["detail"]

    # 2. Date from > date till
    res_date = await client.post(
        "/owner/coupons",
        json={
            "coupon_code": f"INV{uuid.uuid4().hex[:4]}",
            "discount_type": "percentage",
            "discount_value": 10.0,
            "valid_from": "2026-12-01T00:00:00+05:30",
            "valid_till": "2026-09-01T00:00:00+05:30",
        },
        headers=headers,
    )
    assert res_date.status_code == 400
    assert "Valid From date cannot be after Valid Till date" in res_date.json()["detail"]


@pytest.mark.asyncio
async def test_create_coupon_requires_auth(client: AsyncClient):
    """
    Validates unauthenticated requests are rejected with 401 Unauthorized.
    """
    res = await client.post(
        "/owner/coupons",
        json={
            "coupon_code": "NOAUTH10",
            "discount_type": "percentage",
            "discount_value": 10.0,
        },
    )
    assert res.status_code == 401


@pytest.mark.asyncio
async def test_get_coupons_list_powers_table_metrics_and_tabs(client: AsyncClient):
    """
    Validates GET /owner/coupons:
    - Returns 4 metric card counts (total_coupons, active, scheduled, expired)
    - Returns status tab counts
    - Returns paginated table rows with code, name, discount, applicable_on, validity, usage, status
    - Supports /owner/coupon alias
    - Supports search & status filters
    """
    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    uid = uuid.uuid4().hex[:5].upper()
    code1 = f"ACT{uid}"
    code2 = f"SCH{uid}"

    # 1. Create an active coupon
    await client.post(
        "/owner/coupons",
        json={
            "coupon_code": code1,
            "coupon_name": "Active Welcome Offer",
            "discount_type": "percentage",
            "discount_value": 15.0,
            "applicable_plans": "all",
            "valid_from": "2026-01-01T00:00:00+05:30",
            "valid_till": "2026-12-31T23:59:59+05:30",
            "max_usage_global": 100,
            "usage_count": 5,
        },
        headers=headers,
    )

    # 2. Create a scheduled coupon (future date)
    await client.post(
        "/owner/coupons",
        json={
            "coupon_code": code2,
            "coupon_name": "Future Special Offer",
            "discount_type": "amount",
            "discount_value": 500.0,
            "applicable_plans": "Connect Plan",
            "valid_from": "2027-01-01T00:00:00+05:30",
            "valid_till": "2027-02-01T23:59:59+05:30",
            "max_usage_global": 200,
            "usage_count": 0,
        },
        headers=headers,
    )

    # 3. Test GET /owner/coupons
    res = await client.get("/owner/coupons", headers=headers)
    assert res.status_code == 200
    data = res.json()

    # Verify metrics
    metrics = data["metrics"]
    assert "total_coupons" in metrics
    assert "active" in metrics
    assert "scheduled" in metrics
    assert "expired" in metrics
    assert metrics["total_coupons"] >= 2
    assert metrics["active"] >= 1
    assert metrics["scheduled"] >= 1

    # Verify pagination
    pagination = data["pagination"]
    assert pagination["page"] == 1
    assert pagination["per_page"] == 10
    assert pagination["total"] >= 2

    # Verify table row structure matches UI table
    items = data["items"]
    assert len(items) > 0
    found1 = next((item for item in items if item["coupon_code"] == code1), None)
    assert found1 is not None
    assert found1["coupon_name"] == "Active Welcome Offer"
    assert found1["discount"] == "15% Off"
    assert found1["applicable_on"] == "All Plans"
    assert "01 Jan" in found1["validity"]
    assert found1["usage"] == "5/100"
    assert found1["status"] == "Active"
    assert "leadlens.in/checkout" in found1["share_link"]

    # 4. Test GET /owner/coupon alias
    res_singular = await client.get("/owner/coupon", headers=headers)
    assert res_singular.status_code == 200
    assert res_singular.json()["metrics"]["total_coupons"] == metrics["total_coupons"]

    # 5. Test search filter
    res_search = await client.get(f"/owner/coupons?search={code1}", headers=headers)
    assert res_search.status_code == 200
    search_data = res_search.json()
    assert search_data["pagination"]["total"] == 1
    assert search_data["items"][0]["coupon_code"] == code1
    # Metrics still show total counts across all coupons
    assert search_data["metrics"]["total_coupons"] == metrics["total_coupons"]

    # 6. Test status tab filter (?status=scheduled)
    res_status = await client.get("/owner/coupons?status=scheduled", headers=headers)
    assert res_status.status_code == 200
    status_data = res_status.json()
    for item in status_data["items"]:
        assert item["status"] == "Scheduled"


@pytest.mark.asyncio
async def test_toggle_coupon_status_and_delete(client: AsyncClient):
    """
    Validates:
    1. PATCH /owner/coupons/{id}/status:
       - Toggles active/inactive state.
       - Supports explicit is_enabled boolean.
       - Returns 404 for unknown coupon ID.
    2. DELETE /owner/coupons/{id}:
       - Successfully deletes coupon from master DB.
       - Returns 404 if deleted again.
    """
    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    uid = uuid.uuid4().hex[:6].upper()
    code = f"TOGGLE{uid}"

    # 1. Create a coupon
    create_res = await client.post(
        "/owner/coupons",
        json={
            "coupon_code": code,
            "discount_type": "percentage",
            "discount_value": 20.0,
            "is_enabled": True,
        },
        headers=headers,
    )
    assert create_res.status_code == 201
    cid = create_res.json()["id"]

    # 2. PATCH to toggle (active -> expired/disabled) without payload
    toggle_res1 = await client.patch(f"/owner/coupons/{cid}/status", headers=headers)
    assert toggle_res1.status_code == 200
    t_data1 = toggle_res1.json()
    assert t_data1["is_enabled"] is False
    assert t_data1["status"] == "Expired"
    assert "updated to Expired" in t_data1["message"]

    # 3. PATCH with explicit {"is_enabled": true} (expired -> active)
    toggle_res2 = await client.patch(f"/owner/coupons/{cid}/status", json={"is_enabled": True}, headers=headers)
    assert toggle_res2.status_code == 200
    t_data2 = toggle_res2.json()
    assert t_data2["is_enabled"] is True
    assert t_data2["status"] == "Active"
    assert "updated to Active" in t_data2["message"]

    # 4. PATCH for non-existent ID -> 404
    toggle_404 = await client.patch("/owner/coupons/999999/status", headers=headers)
    assert toggle_404.status_code == 404

    # 5. DELETE /owner/coupons/{id}
    del_res = await client.delete(f"/owner/coupons/{cid}", headers=headers)
    assert del_res.status_code == 200
    del_data = del_res.json()
    assert del_data["id"] == cid
    assert f"Coupon '{code}' deleted successfully" in del_data["message"]

    # 6. Subsequent DELETE for same ID -> 404
    del_res2 = await client.delete(f"/owner/coupons/{cid}", headers=headers)
    assert del_res2.status_code == 404


@pytest.mark.asyncio
async def test_get_coupon_detail_endpoint(client: AsyncClient):
    """
    Validates GET /owner/coupons/{id}:
    - Retrieves full configuration of a coupon.
    - Includes order_conditions and customer_conditions.
    - Returns 404 for unknown ID.
    """
    owner_token = create_access_token({"sub": "1", "scope": "full_access", "role": "owner"})
    headers = {"Authorization": f"Bearer {owner_token}"}

    uid = uuid.uuid4().hex[:6].upper()
    code = f"DETAIL{uid}"

    create_res = await client.post(
        "/owner/coupons",
        json={
            "coupon_code": code,
            "coupon_name": "Detail Test Coupon",
            "coupon_description": "Detailed description test",
            "discount_type": "percentage",
            "discount_value": 25.0,
            "max_discount_amount": 750.0,
            "order_conditions": {
                "min_order_amount": 1500.0,
                "min_quantity": 2,
                "max_quantity": 10,
            },
            "customer_conditions": {
                "applicable_customer_group": "new_customers",
                "valid_from": "2026-09-01T00:00:00+05:30",
                "valid_till": "2026-12-01T23:59:59+05:30",
                "max_usage_global": 50,
                "usage_count": 0,
                "per_user_limit": 2,
            },
        },
        headers=headers,
    )
    assert create_res.status_code == 201
    cid = create_res.json()["id"]

    # 1. Fetch details with GET /owner/coupons/{id}
    res = await client.get(f"/owner/coupons/{cid}", headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert data["id"] == cid
    assert data["coupon_code"] == code
    assert data["coupon_name"] == "Detail Test Coupon"
    assert data["discount_value"] == 25.0
    assert data["max_discount_amount"] == 750.0
    assert data["order_conditions"]["min_order_amount"] == 1500.0
    assert data["order_conditions"]["min_quantity"] == 2
    assert data["customer_conditions"]["applicable_customer_group"] == "new_customers"
    assert data["customer_conditions"]["max_usage_global"] == 50
    assert data["customer_conditions"]["per_user_limit"] == 2
    assert "leadlens.in/checkout" in data["share_link"]

    # 2. Test singular alias /owner/coupon/{id}
    res_sing = await client.get(f"/owner/coupon/{cid}", headers=headers)
    assert res_sing.status_code == 200
    assert res_sing.json()["id"] == cid

    # 3. Test non-existent ID -> 404
    res_404 = await client.get("/owner/coupons/999999", headers=headers)
    assert res_404.status_code == 404



