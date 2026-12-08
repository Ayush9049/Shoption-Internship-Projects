import uuid
from datetime import datetime
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.database import TenantBase, tenant_db_manager
from app.core.security import create_access_token
from app.modules.organizations.models import Organization
from app.modules.payment_flow.service import seed_plans_and_pricing, activate_subscription
from app.modules.tenant_users.models import User
from app.modules.whatsapp.models import WhatsAppCampaign, WhatsAppRecipient, WhatsAppSettings
from app.modules.whatsapp import service


@pytest_asyncio.fixture
async def setup_erp_tenant(client: AsyncClient, db_session):
    """Creates tenant and returns auth headers, org, user, and tenant db sessionmaker."""
    await seed_plans_and_pricing(db_session)

    uid = uuid.uuid4().hex[:6]
    email = f"erp_admin_{uid}@testcorp.com"
    org_name = f"ERP Org {uid}"
    digits_part = f"{hash(uid) % 9000 + 1000}"
    gst = f"27BBBBC{digits_part}B1Z5"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "ERP Admin",
        "email": email,
        "phone": "+919876543211"
    })
    req_id = reg_res.json()["id"]

    owner_login = await client.post("/owner/login", json={"email": "owner@leadlens.io", "password": "password123"})
    token_owner = owner_login.json()["access_token"]

    approve_res = await client.post(
        f"/owner/registrations/{req_id}/approve",
        headers={"Authorization": f"Bearer {token_owner}"}
    )
    org_id = approve_res.json()["organization_id"]
    await activate_subscription(db_session, org_id, amount=499.00, gateway="mock")

    res_org = await db_session.execute(select(Organization).where(Organization.id == org_id))
    org = res_org.scalar_one()

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    async with tenant_session:
        await service.ensure_whatsapp_tables_exist(tenant_session)
        res_u = await tenant_session.execute(select(User).where(User.email == email))
        user = res_u.scalar_one()

    token = create_access_token({
        "sub": str(user.id),
        "tenant_id": org.id,
        "org_id": org.id,
        "org_code": org.org_code,
        "role": "super_admin",
        "scope": "full_access"
    })

    return {
        "org_id": org.id,
        "org_code": org.org_code,
        "user_id": user.id,
        "headers": {"Authorization": f"Bearer {token}"},
        "tenant_session": tenant_session,
    }


@pytest.mark.asyncio
async def test_persistent_tenant_erp_settings(client: AsyncClient, setup_erp_tenant):
    """Test saving and retrieving multi-tenant ERP settings via API."""
    data = setup_erp_tenant
    headers = data["headers"]

    # 1. Save custom ERP settings for this organization
    save_payload = {
        "poll_url": "https://test-erp.example.com/api/method/shoption_chatbot.apis.campaign_logs.get_campaign_logs",
        "auth_header_name": "X-API-KEY",
        "api_key": "ORG_TEST_KEY_123",
        "api_secret": "ORG_TEST_SECRET_456",
        "receipt_mode": "external_webhook",
        "enabled": True,
    }
    save_res = await client.post("/api/whatsapp/config/receipt-polling", json=save_payload, headers=headers)
    assert save_res.status_code == 200
    saved_body = save_res.json()
    assert saved_body["receipt_mode"] == "external_webhook"
    assert saved_body["poll_url"] == save_payload["poll_url"]
    assert saved_body["api_key"] == "ORG_TEST_KEY_123"

    # 2. Get settings back and verify persistence
    get_res = await client.get("/api/whatsapp/config/receipt-polling", headers=headers)
    assert get_res.status_code == 200
    get_body = get_res.json()
    assert get_body["receipt_mode"] == "external_webhook"
    assert get_body["poll_url"] == save_payload["poll_url"]
    assert get_body["api_key"] == "ORG_TEST_KEY_123"
    assert get_body["api_secret"] == "ORG_TEST_SECRET_456"

    # 3. Switch to direct Meta Webhook mode
    switch_res = await client.post("/api/whatsapp/config/receipt-polling", json={
        "receipt_mode": "direct_meta_webhook",
        "poll_url": "",
        "enabled": False,
    }, headers=headers)
    assert switch_res.status_code == 200
    assert switch_res.json()["receipt_mode"] == "direct_meta_webhook"


@pytest.mark.asyncio
async def test_erp_inbound_receipt_sync(client: AsyncClient, setup_erp_tenant, monkeypatch):
    """Test synchronizing receipt status transitions (Delivered, Read) from ERP into LeadLens."""
    data = setup_erp_tenant
    headers = data["headers"]
    tenant_session = data["tenant_session"]

    # 1. Create a campaign and recipient in local tenant DB
    camp_id = f"cmp_test_{uuid.uuid4().hex[:8]}"
    wamid_val = f"wamid.TEST_{uuid.uuid4().hex}"

    async with tenant_session as s:
        c = WhatsAppCampaign(
            campaign_id=camp_id,
            template_name="Test Template",
            language_code="en_US",
            sender_name="tester",
            status="completed",
            total_count=1,
            success_count=1,
            failed_count=0,
            delivered_count=0,
            read_count=0,
        )
        s.add(c)
        r = WhatsAppRecipient(
            campaign_id=camp_id,
            recipient_name="Tester Recipient",
            phone_number="919876543210",
            status="Sent",
            message_id=wamid_val,
        )
        s.add(r)
        await s.commit()

    # 2. Mock urllib.request.urlopen returning ERP data with "Delivered" status
    import io
    import json

    erp_mock_response = {
        "message": {
            "status": True,
            "data": [
                {
                    "campaign_id": camp_id,
                    "template_name": "Test Template",
                    "recipients": [
                        {
                            "recipient_name": "Tester Recipient",
                            "phone_number": "9876543210",
                            "status": "Delivered",
                            "message_id": wamid_val,
                        }
                    ],
                }
            ],
        }
    }

    class MockResp:
        def read(self):
            return json.dumps(erp_mock_response).encode("utf-8")
        def __enter__(self):
            return self
        def __exit__(self, *args):
            pass

    import urllib.request
    monkeypatch.setattr(urllib.request, "urlopen", lambda req, *args, **kwargs: MockResp())

    # Configure tenant to use external ERP polling
    await client.post("/api/whatsapp/config/receipt-polling", json={
        "receipt_mode": "external_webhook",
        "poll_url": "https://test-erp.example.com/api/method/shoption_chatbot.apis.campaign_logs.get_campaign_logs",
        "api_key": "TEST_KEY",
        "api_secret": "TEST_SECRET",
        "enabled": True,
    }, headers=headers)

    # 3. Trigger receipt sync
    sync_res = await client.post("/api/whatsapp/sync-receipts", headers=headers)
    assert sync_res.status_code == 200
    sync_body = sync_res.json()
    assert sync_body["success"] is True

    # 4. Verify recipient status became Delivered in DB
    async with tenant_session as s:
        rec_check = (await s.execute(select(WhatsAppRecipient).where(WhatsAppRecipient.message_id == wamid_val))).scalar_one()
        assert rec_check.status == "Delivered"
        assert rec_check.delivered_at is not None

        camp_check = (await s.execute(select(WhatsAppCampaign).where(WhatsAppCampaign.campaign_id == camp_id))).scalar_one()
        assert camp_check.delivered_count == 1

    # 5. Now simulate ERP status updated to "Read"
    erp_mock_response["message"]["data"][0]["recipients"][0]["status"] = "Read"

    sync_res2 = await client.post("/api/whatsapp/sync-receipts", headers=headers)
    assert sync_res2.status_code == 200

    async with tenant_session as s:
        rec_check2 = (await s.execute(select(WhatsAppRecipient).where(WhatsAppRecipient.message_id == wamid_val))).scalar_one()
        assert rec_check2.status == "Read"
        assert rec_check2.read_at is not None

        camp_check2 = (await s.execute(select(WhatsAppCampaign).where(WhatsAppCampaign.campaign_id == camp_id))).scalar_one()
        assert camp_check2.read_count == 1


@pytest.mark.asyncio
async def test_erp_outbound_push_on_broadcast(client: AsyncClient, setup_erp_tenant, monkeypatch):
    """Test that when a broadcast log is recorded, it is automatically pushed to ERP create_campaign_log."""
    data = setup_erp_tenant
    headers = data["headers"]

    # 1. Configure external ERP mode
    await client.post("/api/whatsapp/config/receipt-polling", json={
        "receipt_mode": "external_webhook",
        "poll_url": "https://test-erp.example.com/api/method/shoption_chatbot.apis.campaign_logs.get_campaign_logs",
        "api_key": "TEST_KEY_ABC",
        "api_secret": "TEST_SEC_XYZ",
        "enabled": True,
    }, headers=headers)

    # 2. Intercept httpx.AsyncClient.post to verify outbound ERP payload
    pushed_requests = []
    import httpx

    original_post = httpx.AsyncClient.post

    async def mock_httpx_post(self, url, *args, **kwargs):
        if "create_campaign_log" in str(url):
            pushed_requests.append({
                "url": str(url),
                "json": kwargs.get("json"),
                "headers": kwargs.get("headers"),
            })
            # Return mock 200 response
            return httpx.Response(200, json={"status": True, "message": "Campaign logged in ERP"}, request=httpx.Request("POST", url))
        return await original_post(self, url, *args, **kwargs)

    monkeypatch.setattr(httpx.AsyncClient, "post", mock_httpx_post)

    # 3. Post a broadcast log (as the frontend does immediately upon send)
    broadcast_payload = {
        "campaign_id": f"cmp_outbound_{uuid.uuid4().hex[:6]}",
        "template_name": "Farmer Welcome Msg",
        "language_code": "en_US",
        "sender_name": "Tester Outbound",
        "status": "completed",
        "total_count": 1,
        "success_count": 1,
        "failed_count": 0,
        "recipients": [
            {
                "recipient_name": "Ramesh",
                "phone_number": "919988776655",
                "status": "Sent",
                "message_id": "wamid.OUTBOUND_TEST_123",
            }
        ]
    }

    log_res = await client.post("/api/whatsapp/logs", json=broadcast_payload, headers=headers)
    assert log_res.status_code == 201

    # 4. Verify that push to ERP was dispatched
    assert len(pushed_requests) == 1
    erp_req = pushed_requests[0]
    assert "create_campaign_log" in erp_req["url"]
    assert erp_req["headers"]["X-API-KEY"] == "TEST_KEY_ABC"
    assert erp_req["headers"]["X-API-SECRET"] == "TEST_SEC_XYZ"

    body = erp_req["json"]
    assert body["campaign_id"] == broadcast_payload["campaign_id"]
    assert body["template_name"] == "Farmer Welcome Msg"
    assert len(body["recipients"]) == 1
    assert body["recipients"][0]["phone_number"] == "9988776655" # clean 10 digits
    assert body["recipients"][0]["message_id"] == "wamid.OUTBOUND_TEST_123"


@pytest.mark.asyncio
async def test_custom_push_url_support(client: AsyncClient, setup_erp_tenant, monkeypatch):
    """Test that setting a dedicated push_url dispatches directly to that exact push endpoint."""
    data = setup_erp_tenant
    headers = data["headers"]

    # Configure tenant with separate poll_url and push_url
    await client.post("/api/whatsapp/config/receipt-polling", json={
        "receipt_mode": "external_webhook",
        "poll_url": "https://custom-erp.company.com/v1/receipts/poll",
        "push_url": "https://custom-erp.company.com/v1/campaigns/outbound-dispatch",
        "api_key": "CUSTOM_KEY",
        "api_secret": "CUSTOM_SEC",
        "enabled": True,
    }, headers=headers)

    pushed_requests = []
    import httpx
    original_post = httpx.AsyncClient.post

    async def mock_httpx_post(self, url, *args, **kwargs):
        if "outbound-dispatch" in str(url):
            pushed_requests.append({"url": str(url), "json": kwargs.get("json")})
            return httpx.Response(200, json={"status": True}, request=httpx.Request("POST", url))
        return await original_post(self, url, *args, **kwargs)

    monkeypatch.setattr(httpx.AsyncClient, "post", mock_httpx_post)

    broadcast_payload = {
        "campaign_id": f"cmp_custom_push_{uuid.uuid4().hex[:6]}",
        "template_name": "Custom Push Test",
        "language_code": "en_US",
        "sender_name": "Tester",
        "status": "completed",
        "total_count": 1,
        "success_count": 1,
        "failed_count": 0,
        "recipients": [{"recipient_name": "A", "phone_number": "919123456789", "status": "Sent", "message_id": "wamid.123"}]
    }

    await client.post("/api/whatsapp/logs", json=broadcast_payload, headers=headers)
    assert len(pushed_requests) == 1
    assert pushed_requests[0]["url"] == "https://custom-erp.company.com/v1/campaigns/outbound-dispatch"


@pytest.mark.asyncio
async def test_whatsapp_analytics_summary_endpoint(client: AsyncClient, setup_erp_tenant):
    """Test aggregated delivery intelligence summary for dashboard."""
    data = setup_erp_tenant
    headers = data["headers"]

    # 1. Post two broadcasts
    c1 = {
        "campaign_id": f"cmp_summ_{uuid.uuid4().hex[:6]}",
        "template_name": "welcome_offer",
        "language_code": "en_US",
        "sender_name": "Sales",
        "status": "completed",
        "total_count": 2,
        "success_count": 2,
        "delivered_count": 2,
        "read_count": 2,
        "failed_count": 0,
        "recipients": [
            {"recipient_name": "P1", "phone_number": "919876543210", "status": "Read", "message_id": "wamid.s1"},
            {"recipient_name": "P2", "phone_number": "919876543211", "status": "Read", "message_id": "wamid.s2"},
        ]
    }
    await client.post("/api/whatsapp/logs", json=c1, headers=headers)

    # 2. Fetch analytics summary
    res = await client.get("/api/whatsapp/analytics/summary", headers=headers)
    assert res.status_code == 200
    body = res.json()

    assert "global_metrics" in body
    assert body["global_metrics"]["broadcasted"] >= 2
    assert body["global_metrics"]["read"] >= 2
    assert "templates" in body
    assert any(t["template_name"] == "welcome_offer" for t in body["templates"])
    assert "top_campaigns" in body
    assert "recent_activity" in body


@pytest.mark.asyncio
async def test_whatsapp_pricing_analytics_endpoint(client: AsyncClient, setup_erp_tenant):
    """Test pricing and billing analytics calculation endpoint."""
    data = setup_erp_tenant
    headers = data["headers"]

    # 1. Post a sample marketing campaign
    cid = f"cmp_pricing_{uuid.uuid4().hex[:6]}"
    c_payload = {
        "campaign_id": cid,
        "template_name": "b2c_ganesh_offers",
        "language_code": "en_US",
        "sender_name": "Marketing Team",
        "status": "completed",
        "total_count": 10,
        "success_count": 10,
        "delivered_count": 8,
        "read_count": 6,
        "failed_count": 0,
        "recipients": [
            {"recipient_name": f"User{i}", "phone_number": f"9198765432{i:02d}", "status": "Read" if i < 6 else "Delivered", "message_id": f"wamid.pr_{i}"}
            for i in range(10)
        ]
    }
    await client.post("/api/whatsapp/logs", json=c_payload, headers=headers)

    # 2. Fetch pricing analytics
    res = await client.get("/api/whatsapp/analytics/pricing?marketing_rate=0.8634&markup_fee=0.10&gst_rate=18.0", headers=headers)
    assert res.status_code == 200
    body = res.json()

    assert "rate_card" in body
    assert body["rate_card"]["marketing_rate"] == 0.8634
    assert body["rate_card"]["markup_fee"] == 0.10

    assert "summary" in body
    assert body["summary"]["total_broadcasted"] >= 10
    assert body["summary"]["total_sent"] >= 10
    assert body["summary"]["net_billed_total"] > 0
    assert body["summary"]["gross_subtotal"] > 0

    assert "categories" in body
    assert "MARKETING" in body["categories"]
    assert body["categories"]["MARKETING"]["volume"] >= 10

    assert "templates" in body
    assert any(t["template_name"] == "b2c_ganesh_offers" for t in body["templates"])

    assert "campaign_ledger" in body
    assert any(item["campaign_id"] == cid for item in body["campaign_ledger"])



