import uuid
from datetime import datetime, timezone
import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.database import TenantBase, tenant_db_manager
from app.core.security import create_access_token
from app.modules.organizations.models import Organization
from app.modules.payment_flow.service import seed_plans_and_pricing, activate_subscription
from app.modules.tenant_users.models import User
from app.modules.whatsapp.models import WhatsAppCampaign, WhatsAppRecipient, WhatsAppAccount
from app.modules.whatsapp import service


@pytest_asyncio.fixture
async def setup_whatsapp_tenant(client: AsyncClient, db_session):
    """
    Creates an active organization and returns org, super_admin user, headers, and org_code.
    """
    await seed_plans_and_pricing(db_session)

    uid = uuid.uuid4().hex[:6]
    email = f"wa_admin_{uid}@testcorp.com"
    org_name = f"WA Corp {uid}"
    digits_part = f"{hash(uid) % 9000 + 1000}"
    gst = f"27AAAAC{digits_part}B1Z5"

    reg_res = await client.post("/register", json={
        "org_name": org_name,
        "gst_number": gst,
        "contact_name": "WA Admin",
        "email": email,
        "phone": "+919876543210"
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

    # Get super_admin user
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
        "token": token,
    }


@pytest.mark.asyncio
async def test_webhook_config_info_endpoint(client: AsyncClient, setup_whatsapp_tenant):
    data = setup_whatsapp_tenant
    headers = data["headers"]
    org_code = data["org_code"]

    res = await client.get("/api/whatsapp/config/webhook-info", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["org_code"] == org_code
    assert f"/api/whatsapp/webhook/{org_code}" in body["callback_url"]
    assert body["verify_token"] == f"leadlens_wa_{org_code.lower()}"
    assert "total_receipts_delivered" in body
    assert "total_receipts_read" in body


@pytest.mark.asyncio
async def test_meta_webhook_verification_handshake(client: AsyncClient, setup_whatsapp_tenant):
    data = setup_whatsapp_tenant
    org_code = data["org_code"]
    expected_token = f"leadlens_wa_{org_code.lower()}"

    # Valid challenge handshake
    url = f"/api/whatsapp/webhook/{org_code}?hub.mode=subscribe&hub.challenge=test_challenge_12345&hub.verify_token={expected_token}"
    res = await client.get(url)
    assert res.status_code == 200
    assert res.text == "test_challenge_12345"

    # Invalid token handshake -> 403 Forbidden
    bad_url = f"/api/whatsapp/webhook/{org_code}?hub.mode=subscribe&hub.challenge=test_challenge_12345&hub.verify_token=wrong_token"
    res_bad = await client.get(bad_url)
    assert res_bad.status_code == 403


@pytest.mark.asyncio
async def test_meta_webhook_receipts_ingestion(client: AsyncClient, setup_whatsapp_tenant, db_session):
    data = setup_whatsapp_tenant
    org_id = data["org_id"]
    org_code = data["org_code"]

    # Pre-populate a test campaign and recipient with message_id in the tenant database
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, db_session)
    c_id = f"test_camp_{uuid.uuid4().hex[:6]}"
    test_wamid = f"wamid.HBgL{uuid.uuid4().hex[:16]}"

    async with tenant_session:
        camp = WhatsAppCampaign(
            campaign_id=c_id,
            template_name="welcome_promo",
            language_code="en_US",
            total_count=1,
            success_count=1,
            delivered_count=0,
            read_count=0,
            failed_count=0,
            status="completed",
        )
        tenant_session.add(camp)

        rec = WhatsAppRecipient(
            campaign_id=c_id,
            recipient_name="John Doe",
            phone_number="+919876543210",
            status="Sent",
            message_id=test_wamid,
        )
        tenant_session.add(rec)
        await tenant_session.commit()

    # 1. Post Meta webhook with status="delivered"
    delivered_payload = {
        "object": "whatsapp_business_account",
        "entry": [
            {
                "id": "waba_123",
                "changes": [
                    {
                        "field": "messages",
                        "value": {
                            "messaging_product": "whatsapp",
                            "metadata": {"display_phone_number": "16505551111", "phone_number_id": "phone_123"},
                            "statuses": [
                                {
                                    "id": test_wamid,
                                    "status": "delivered",
                                    "timestamp": "1730000000",
                                    "recipient_id": "919876543210"
                                }
                            ]
                        }
                    }
                ]
            }
        ]
    }

    res_del = await client.post(f"/api/whatsapp/webhook/{org_code}", json=delivered_payload)
    assert res_del.status_code == 200

    # Verify recipient status updated to "Delivered" and campaign delivered_count = 1
    async with tenant_session:
        r1 = (await tenant_session.execute(select(WhatsAppRecipient).where(WhatsAppRecipient.message_id == test_wamid))).scalar_one()
        assert r1.status == "Delivered"
        assert r1.delivered_at is not None

        c1 = (await tenant_session.execute(select(WhatsAppCampaign).where(WhatsAppCampaign.campaign_id == c_id))).scalar_one()
        assert c1.delivered_count == 1

    # 2. Post Meta webhook with status="read"
    read_payload = {
        "object": "whatsapp_business_account",
        "entry": [
            {
                "id": "waba_123",
                "changes": [
                    {
                        "field": "messages",
                        "value": {
                            "messaging_product": "whatsapp",
                            "metadata": {"display_phone_number": "16505551111", "phone_number_id": "phone_123"},
                            "statuses": [
                                {
                                    "id": test_wamid,
                                    "status": "read",
                                    "timestamp": "1730000100",
                                    "recipient_id": "919876543210"
                                }
                            ]
                        }
                    }
                ]
            }
        ]
    }

    res_read = await client.post(f"/api/whatsapp/webhook/{org_code}", json=read_payload)
    assert res_read.status_code == 200

    # Verify recipient status updated to "Read" and read_at timestamp set
    async with tenant_session:
        r2 = (await tenant_session.execute(select(WhatsAppRecipient).where(WhatsAppRecipient.message_id == test_wamid))).scalar_one()
        assert r2.status == "Read"
        assert r2.read_at is not None

        c2 = (await tenant_session.execute(select(WhatsAppCampaign).where(WhatsAppCampaign.campaign_id == c_id))).scalar_one()
        assert c2.read_count == 1
