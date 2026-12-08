import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_public_plans_and_features(client: AsyncClient, db_session):
    """
    Validates public plan endpoints for leadlens.in:
    1. GET /public/features lists all system modules/features.
    2. GET /public/plans returns only published plans with rich pricing details.
    """
    from app.modules.payment_flow.service import seed_plans_and_pricing
    await seed_plans_and_pricing(db_session)

    # 1. Test GET /public/features
    res_feat = await client.get("/public/features")
    assert res_feat.status_code == 200
    features = res_feat.json()
    assert isinstance(features, list)
    assert len(features) >= 9
    feature_keys = [f["key"] for f in features]
    assert "auto_manual_dialer" in feature_keys
    assert "inbound_outbound_calling" in feature_keys
    assert "call_recording_playback" in feature_keys

    # 2. Test GET /public/plans
    res_plans = await client.get("/public/plans")
    assert res_plans.status_code == 200
    plans = res_plans.json()
    assert isinstance(plans, list)
    assert len(plans) >= 1

    # Check structure of first plan
    first_plan = plans[0]
    assert "id" in first_plan
    assert "name" in first_plan
    assert "pricing" in first_plan
    assert "features" in first_plan
    assert "feature_details" in first_plan
    assert first_plan["status"] == "published"


@pytest.mark.asyncio
async def test_owner_plan_builder_lifecycle(client: AsyncClient, db_session):
    """
    Validates the end-to-end plan creation and management lifecycle from Owner Portal:
    1. Create plan as 'draft' -> Verify it does NOT appear on /public/plans
    2. Verify it DOES appear on GET /owner/plans?status=draft
    3. Update plan to 'published' with updated prices -> Verify it appears on /public/plans
    4. Verify yearly savings percent calculation (e.g. 499 monthly & 4990 yearly -> 17% savings)
    5. Archive plan -> Verify it disappears from /public/plans
    6. Hard delete plan -> Verify permanent deletion
    """
    from app.modules.payment_flow.service import seed_plans_and_pricing
    await seed_plans_and_pricing(db_session)

    # 1. Login as owner
    login_res = await client.post("/owner/login", json={
        "email": "owner@leadlens.io",
        "password": "password123"
    })
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {token}"}

    # 2. Create plan as DRAFT (Matching UI screenshot: Connect plan)
    create_payload = {
        "name": "Connect Test",
        "tag": "Most Popular",
        "short_description": "Outbound & inbound calling with a powerful dialer.",
        "icon": "phone",
        "status": "draft",
        "display_order": 5,
        "currency": "INR",
        "monthly_price": 499.0,
        "yearly_price": 4990.0,
        "features": [
            "auto_manual_dialer",
            "inbound_outbound_calling",
            "call_recording_playback",
            "call_disposition_notes"
        ]
    }
    create_res = await client.post("/owner/plans", json=create_payload, headers=owner_headers)
    assert create_res.status_code == 201
    plan_data = create_res.json()
    plan_id = plan_data["id"]
    assert plan_data["name"] == "Connect Test"
    assert plan_data["tag"] == "Most Popular"
    assert plan_data["status"] == "draft"
    assert plan_data["yearly_savings_percent"] == 17
    assert len(plan_data["features"]) == 4

    # 3. Verify draft plan does NOT show on /public/plans
    pub_res = await client.get("/public/plans")
    pub_plan_names = [p["name"] for p in pub_res.json()]
    assert "Connect Test" not in pub_plan_names

    # 4. Verify draft plan DOES show on /owner/plans?status=draft
    owner_plans_res = await client.get("/owner/plans", params={"status": "draft"}, headers=owner_headers)
    assert owner_plans_res.status_code == 200
    draft_names = [p["name"] for p in owner_plans_res.json()]
    assert "Connect Test" in draft_names

    # 5. Get plan detail
    get_res = await client.get(f"/owner/plans/{plan_id}", headers=owner_headers)
    assert get_res.status_code == 200
    assert get_res.json()["name"] == "Connect Test"

    # 6. Publish the plan via PUT /owner/plans/{id}
    update_payload = {
        "status": "published",
        "tag": "Best Value"
    }
    put_res = await client.put(f"/owner/plans/{plan_id}", json=update_payload, headers=owner_headers)
    assert put_res.status_code == 200
    assert put_res.json()["status"] == "published"
    assert put_res.json()["tag"] == "Best Value"

    # 7. Now it MUST appear on /public/plans
    pub_res2 = await client.get("/public/plans")
    pub_names2 = [p["name"] for p in pub_res2.json()]
    assert "Connect Test" in pub_names2

    # 8. Archive the plan
    archive_res = await client.delete(f"/owner/plans/{plan_id}", headers=owner_headers)
    assert archive_res.status_code == 200
    assert "archived" in archive_res.json()["message"]

    # Verify archived plan is hidden from /public/plans
    pub_res3 = await client.get("/public/plans")
    pub_names3 = [p["name"] for p in pub_res3.json()]
    assert "Connect Test" not in pub_names3

    # 9. Hard delete
    del_res = await client.delete(f"/owner/plans/{plan_id}", params={"hard_delete": True}, headers=owner_headers)
    assert del_res.status_code == 200
    assert "permanently deleted" in del_res.json()["message"]

    # Verify 404 when getting deleted plan
    get_res2 = await client.get(f"/owner/plans/{plan_id}", headers=owner_headers)
    assert get_res2.status_code == 404


@pytest.mark.asyncio
async def test_duplicate_plan_name_rejected(client: AsyncClient, db_session):
    """Validates that creating a plan with an existing name returns 409 Conflict."""
    login_res = await client.post("/owner/login", json={
        "email": "owner@leadlens.io",
        "password": "password123"
    })
    token = login_res.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {token}"}

    payload = {
        "name": "Unique Test Plan",
        "monthly_price": 100.0,
        "yearly_price": 1000.0,
        "features": []
    }
    res1 = await client.post("/owner/plans", json=payload, headers=owner_headers)
    assert res1.status_code == 201

    # Attempt duplicate
    res2 = await client.post("/owner/plans", json=payload, headers=owner_headers)
    assert res2.status_code == 409
    assert "already exists" in res2.json()["message"]


@pytest.mark.asyncio
async def test_reviewer_role_forbidden_from_creating_or_deleting_plan(client: AsyncClient):
    """Validates that a reviewer role cannot mutate plans."""
    login_res = await client.post("/owner/login", json={
        "email": "reviewer@leadlens.io",
        "password": "password123"
    })
    token = login_res.json()["access_token"]
    reviewer_headers = {"Authorization": f"Bearer {token}"}

    payload = {
        "name": "Unauthorized Plan",
        "monthly_price": 100.0,
        "yearly_price": 1000.0,
    }
    res = await client.post("/owner/plans", json=payload, headers=reviewer_headers)
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_icon_library_endpoints(client: AsyncClient):
    """Validates icon library endpoints for owner portal and public site."""
    # 1. Public endpoint
    res_pub = await client.get("/public/plans/icon-library")
    assert res_pub.status_code == 200
    icons_pub = res_pub.json()
    assert len(icons_pub) >= 10
    keys_pub = [i["key"] for i in icons_pub]
    assert "phone" in keys_pub
    assert "chart-bar" in keys_pub
    assert "shield" in keys_pub

    # 2. Owner endpoint
    login_res = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = login_res.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {token}"}

    res_owner = await client.get("/owner/plans/icon-library", headers=owner_headers)
    assert res_owner.status_code == 200
    assert len(res_owner.json()) == len(icons_pub)


@pytest.mark.asyncio
async def test_upload_plan_icon_flow(client: AsyncClient, db_session):
    """
    Validates the plan icon upload endpoint:
    1. Valid PNG upload returns icon_url and 201.
    2. Invalid file type rejected with 400.
    3. File over 2MB rejected with 400.
    4. Plan created with uploaded icon URL renders correctly on /public/plans.
    """
    login_res = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = login_res.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {token}"}

    # 1. Valid PNG upload
    dummy_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4"
    files = {"file": ("my_icon.png", dummy_png, "image/png")}
    res_upload = await client.post("/owner/plans/upload-icon", files=files, headers=owner_headers)
    assert res_upload.status_code == 201
    upload_data = res_upload.json()
    assert "icon_url" in upload_data
    assert "my_icon.png" in upload_data["filename"]
    icon_url = upload_data["icon_url"]

    # 2. Invalid file format rejected
    bad_files = {"file": ("malicious.exe", b"not-an-image", "application/octet-stream")}
    res_bad = await client.post("/owner/plans/upload-icon", files=bad_files, headers=owner_headers)
    assert res_bad.status_code == 400
    assert "Invalid file format" in res_bad.json()["message"]

    # 3. Oversized file (>2MB) rejected
    huge_data = b"X" * (2 * 1024 * 1024 + 100)
    huge_files = {"file": ("huge.png", huge_data, "image/png")}
    res_huge = await client.post("/owner/plans/upload-icon", files=huge_files, headers=owner_headers)
    assert res_huge.status_code == 400
    assert "File size exceeds" in res_huge.json()["message"]

    # 4. Create plan using the uploaded icon_url
    plan_payload = {
        "name": "Custom Icon Plan",
        "tag": "Featured",
        "short_description": "Plan with custom uploaded icon",
        "icon": icon_url,
        "status": "published",
        "monthly_price": 799.0,
        "yearly_price": 7990.0,
        "features": ["auto_manual_dialer"]
    }
    create_res = await client.post("/owner/plans", json=plan_payload, headers=owner_headers)
    assert create_res.status_code == 201
    assert create_res.json()["icon"] == icon_url

    # 5. Check public listing contains the uploaded icon URL
    pub_res = await client.get("/public/plans")
    assert pub_res.status_code == 200
    found = next((p for p in pub_res.json() if p["name"] == "Custom Icon Plan"), None)
    assert found is not None
    assert found["icon"] == icon_url

