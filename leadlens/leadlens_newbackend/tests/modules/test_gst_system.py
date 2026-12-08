import pytest
from httpx import AsyncClient
from sqlalchemy import select
from app.modules.payment_flow.models import Plan, GSTRate
from app.modules.payment_flow.service import seed_public_plans_if_needed, seed_fixed_gst_rates


@pytest.mark.asyncio
async def test_list_fixed_gst_rates(client: AsyncClient, db_session):
    """
    Validates GET /owner/gst-rates and GET /public/gst-rates:
    - Returns all 7 platform fixed GST rates
    - Verifies title, gst_treatment, company (LeadLens), and numeric percentage value
    """
    await seed_fixed_gst_rates(db_session)

    # 1. Public route: GET /public/gst-rates
    res_pub = await client.get("/public/gst-rates")
    assert res_pub.status_code == 200
    rates_pub = res_pub.json()
    assert len(rates_pub) == 7

    # Verify rates structure
    titles = [r["title"] for r in rates_pub]
    assert "Non-GST" in titles
    assert "Exempted" in titles
    assert "Nil-Rated" in titles
    assert "GST 5%" in titles
    assert "GST 12%" in titles
    assert "GST 18%" in titles
    assert "GST 28%" in titles

    for r in rates_pub:
        assert r["company"] == "LeadLens"
        assert r["is_enabled"] is True
        assert isinstance(r["value"], (int, float))

    # 2. Owner route: GET /owner/gst-rates
    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    assert owner_login.status_code == 200
    token = owner_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    res_owner = await client.get("/owner/gst-rates", headers=headers)
    assert res_owner.status_code == 200
    rates_owner = res_owner.json()
    assert len(rates_owner) == 7


@pytest.mark.asyncio
async def test_create_and_update_plan_with_gst_rate(client: AsyncClient, db_session):
    """
    Validates Plan creation and update with GST selection in Owner Portal:
    - POST /owner/plans with selected gst_rate_id
    - Response includes populated gst_rate
    - PUT /owner/plans/{id} updates gst_rate_id
    - Invalid gst_rate_id returns 404
    """
    await seed_fixed_gst_rates(db_session)
    gst_12 = (await db_session.execute(select(GSTRate).where(GSTRate.title == "GST 12%"))).scalar_one()
    gst_non = (await db_session.execute(select(GSTRate).where(GSTRate.title == "Non-GST"))).scalar_one()

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = owner_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Create plan with GST 12%
    res_create = await client.post(
        "/owner/plans",
        headers=headers,
        json={
            "name": "Special Calling Plan",
            "tag": "12% Tax",
            "short_description": "Plan with 12% GST rate",
            "monthly_price": 1000.0,
            "yearly_price": 10000.0,
            "gst_rate_id": gst_12.id,
            "features": ["call_sync", "admin_dashboard"],
        },
    )
    assert res_create.status_code == 201
    plan_data = res_create.json()
    plan_id = plan_data["id"]
    assert plan_data["gst_rate_id"] == gst_12.id
    assert plan_data["gst_rate"]["title"] == "GST 12%"
    assert plan_data["gst_rate"]["value"] == 12.0
    assert plan_data["gst_rate"]["company"] == "LeadLens"

    # 2. Update plan to Non-GST (0%)
    res_update = await client.put(
        f"/owner/plans/{plan_id}",
        headers=headers,
        json={"gst_rate_id": gst_non.id},
    )
    assert res_update.status_code == 200
    up_data = res_update.json()
    assert up_data["gst_rate_id"] == gst_non.id
    assert up_data["gst_rate"]["title"] == "Non-GST"
    assert up_data["gst_rate"]["value"] == 0.0

    # 3. Create plan without specifying gst_rate_id -> defaults to GST 18%
    res_default = await client.post(
        "/owner/plans",
        headers=headers,
        json={
            "name": "Default Tax Plan",
            "monthly_price": 500.0,
            "yearly_price": 5000.0,
            "features": ["call_sync"],
        },
    )
    assert res_default.status_code == 201
    def_data = res_default.json()
    assert def_data["gst_rate"]["title"] == "GST 18%"
    assert def_data["gst_rate"]["value"] == 18.0

    # 4. Attempt with non-existent gst_rate_id -> 404
    res_invalid = await client.post(
        "/owner/plans",
        headers=headers,
        json={
            "name": "Invalid Tax Plan",
            "monthly_price": 500.0,
            "yearly_price": 5000.0,
            "gst_rate_id": 99999,
        },
    )
    assert res_invalid.status_code == 404


@pytest.mark.asyncio
async def test_cart_tax_calculation_with_custom_gst_rates(client: AsyncClient, db_session):
    """
    Validates cart tax calculation when plans have distinct GST rates:
    - Plan A: ₹1,000 with Non-GST (0% tax) -> Tax = ₹0
    - Plan B: ₹1,000 with GST 12% (12% tax) -> Tax = ₹120
    - Total Subtotal: ₹2,000
    - Total Taxes: ₹120
    - Grand Total: ₹2,120
    """
    await seed_fixed_gst_rates(db_session)
    gst_non = (await db_session.execute(select(GSTRate).where(GSTRate.title == "Non-GST"))).scalar_one()
    gst_12 = (await db_session.execute(select(GSTRate).where(GSTRate.title == "GST 12%"))).scalar_one()

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token = owner_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    res_p1 = await client.post("/owner/plans", headers=headers, json={
        "name": "Tax Free Plan",
        "monthly_price": 1000.0,
        "yearly_price": 10000.0,
        "gst_rate_id": gst_non.id,
    })
    p1_id = res_p1.json()["id"]

    res_p2 = await client.post("/owner/plans", headers=headers, json={
        "name": "Low Tax Plan",
        "monthly_price": 1000.0,
        "yearly_price": 10000.0,
        "gst_rate_id": gst_12.id,
    })
    p2_id = res_p2.json()["id"]

    res_calc = await client.post("/public/cart/calculate", json={
        "billing_cycle": "monthly",
        "items": [
            {"plan_id": p1_id, "quantity": 1},
            {"plan_id": p2_id, "quantity": 1},
        ],
    })
    assert res_calc.status_code == 200
    data = res_calc.json()

    assert data["plan_subtotal"] == 2000.0
    assert data["net_taxable_amount"] == 2000.0
    assert data["taxes_gst"] == 120.0
    assert data["taxes_gst_18"] == 120.0
    assert data["total_amount"] == 2120.0

    # Line item taxes
    item1 = next(it for it in data["items"] if it["plan_id"] == p1_id)
    assert item1["gst_rate"] == 0.0
    assert item1["gst_amount"] == 0.0

    item2 = next(it for it in data["items"] if it["plan_id"] == p2_id)
    assert item2["gst_rate"] == 12.0
    assert item2["gst_amount"] == 120.0
