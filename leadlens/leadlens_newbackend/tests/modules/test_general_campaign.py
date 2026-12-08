import io
import pytest
from httpx import AsyncClient
from tests.modules.test_autodialer_enterprise import setup_autodialer_tenant

@pytest.mark.asyncio
async def test_general_campaign_flow(client: AsyncClient, setup_autodialer_tenant):
    data = setup_autodialer_tenant
    admin_token = data["admin_token"]
    agent_token = data["agent_token"]
    agent_id = data["agent_id"]

    # 1. Create a General Campaign via /api/v1/admin/campaigns
    create_payload = {
        "name": "General Inbound / Manual Campaign",
        "description": "Campaign for on-demand manual calling",
        "campaign_type": "general",
        "start_date": "2026-10-01",
        "end_date": "2026-10-31",
        "assigned_user_ids": [agent_id],
    }

    res = await client.post(
        "/api/v1/admin/campaigns",
        headers={"Authorization": f"Bearer {admin_token}"},
        json=create_payload,
    )
    assert res.status_code == 201, res.text
    campaign = res.json()
    assert campaign["campaign_type"] == "general"
    assert campaign["call_gap_seconds"] == 0
    assert campaign["calling_hours_start"] == "00:00"
    assert campaign["calling_hours_end"] == "23:59"
    campaign_id = campaign["id"]

    # 1b. Upload a lead so agent has an assigned lead in this campaign
    csv_content = "Customer Name,Phone\nDeepak Joshi,9988776655\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(
        f"/api/v1/admin/campaigns/{campaign_id}/leads/detect-columns",
        headers={"Authorization": f"Bearer {admin_token}"},
        files=files,
    )
    assert det.status_code == 200, det.text
    await client.post(
        f"/api/v1/admin/campaigns/{campaign_id}/leads/confirm-upload",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "upload_token": det.json()["upload_token"],
            "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
        },
    )

    # 2. Check /schedule for Extension (ScheduleManager)
    # General campaigns MUST be excluded so the automated extension dialer does not alarm
    sched_res = await client.get(
        "/api/v1/autodialer/schedule",
        headers={"Authorization": f"Bearer {agent_token}"},
    )
    assert sched_res.status_code == 200
    sched_windows = sched_res.json()["windows"]
    sched_ids = [w["campaign_id"] for w in sched_windows]
    assert campaign_id not in sched_ids, "General campaign should NOT be returned in extension /schedule"

    # 3. Check /api/v1/autodialer/campaigns for Mobile App
    # General campaign SHOULD be present, with is_open_now=True, opens_in_seconds=0, campaign_type="general"
    agent_camp_res = await client.get(
        "/api/v1/autodialer/campaigns",
        headers={"Authorization": f"Bearer {agent_token}"},
    )
    assert agent_camp_res.status_code == 200
    agent_camps = agent_camp_res.json().get("campaigns", [])
    gen_camp = next((c for c in agent_camps if c["id"] == campaign_id), None)
    assert gen_camp is not None
    assert gen_camp["campaign_type"] == "general"
    assert gen_camp["calling_window"]["is_open_now"] is True
    assert gen_camp["calling_window"]["opens_in_seconds"] == 0

    # 4. Attempt to start an automated dialer session on General Campaign
    # Should be rejected with 400 Bad Request and GENERAL_CAMPAIGN_MANUAL_ONLY
    session_res = await client.post(
        "/api/v1/autodialer/sessions",
        headers={"Authorization": f"Bearer {agent_token}"},
        json={"campaign_id": campaign_id},
    )
    assert session_res.status_code == 400
    res_json = session_res.json()
    assert res_json.get("code") == "GENERAL_CAMPAIGN_MANUAL_ONLY" or "GENERAL_CAMPAIGN_MANUAL_ONLY" in str(res_json)


@pytest.mark.asyncio
async def test_agent_leads_all_general_campaigns_and_filters(client: AsyncClient, setup_autodialer_tenant):
    """
    Verifies unified Leads view support:
    - GET /api/v1/autodialer/leads without campaign_id + campaign_type=general returns leads across all general campaigns (excluding autodialer).
    - Filtering by a specific campaign_id scopes leads and stage counts to that campaign.
    - GET /api/v1/autodialer/lead-stage-counts?campaign_type=general aggregates only general campaign leads.
    """
    data = setup_autodialer_tenant
    admin_token = data["admin_token"]
    agent_token = data["agent_token"]
    agent_id = data["agent_id"]

    async def _create_and_upload(name: str, ctype: str, csv_rows: str) -> int:
        c_res = await client.post(
            "/api/v1/admin/campaigns",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={
                "name": name,
                "campaign_type": ctype,
                "start_date": "2026-10-01",
                "end_date": "2026-10-31",
                "assigned_user_ids": [agent_id],
            },
        )
        assert c_res.status_code == 201, c_res.text
        cid = c_res.json()["id"]

        files = {"file": ("leads.csv", io.BytesIO(csv_rows.encode("utf-8")), "text/csv")}
        det = await client.post(
            f"/api/v1/admin/campaigns/{cid}/leads/detect-columns",
            headers={"Authorization": f"Bearer {admin_token}"},
            files=files,
        )
        assert det.status_code == 200, det.text
        conf = await client.post(
            f"/api/v1/admin/campaigns/{cid}/leads/confirm-upload",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={
                "upload_token": det.json()["upload_token"],
                "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
            },
        )
        assert conf.status_code == 201, conf.text
        return cid

    gen1_id = await _create_and_upload(
        "General Camp Alpha",
        "general",
        "Customer Name,Phone\nAsha Verma,9111111111\n",
    )
    gen2_id = await _create_and_upload(
        "General Camp Beta",
        "general",
        "Customer Name,Phone\nVikram Rao,9222222222\nMeera Nair,9333333333\n",
    )
    await _create_and_upload(
        "Autodialer Camp Only",
        "autodialer",
        "Customer Name,Phone\nAuto Dial Lead,9444444444\n",
    )

    # 1. All General Campaigns leads (campaign_id omitted)
    all_gen_res = await client.get(
        "/api/v1/autodialer/leads?campaign_type=general",
        headers={"Authorization": f"Bearer {agent_token}"},
    )
    assert all_gen_res.status_code == 200, all_gen_res.text
    all_gen_data = all_gen_res.json()
    assert all_gen_data["campaign_id"] is None
    assert all_gen_data["total_count"] == 3
    names = {item["first_name"] for item in all_gen_data["items"]}
    assert "Auto" not in names
    camp_names = {item["campaign_name"] for item in all_gen_data["items"]}
    assert camp_names == {"General Camp Alpha", "General Camp Beta"}

    # 2. Filtered to specific General Campaign
    gen1_res = await client.get(
        f"/api/v1/autodialer/leads?campaign_id={gen1_id}&campaign_type=general",
        headers={"Authorization": f"Bearer {agent_token}"},
    )
    assert gen1_res.status_code == 200, gen1_res.text
    gen1_data = gen1_res.json()
    assert gen1_data["total_count"] == 1
    assert gen1_data["items"][0]["campaign_id"] == gen1_id
    assert gen1_data["items"][0]["campaign_name"] == "General Camp Alpha"

    # 3. Stage counts scoped to campaign_type=general vs specific campaign
    counts_all_res = await client.get(
        "/api/v1/autodialer/lead-stage-counts?campaign_type=general",
        headers={"Authorization": f"Bearer {agent_token}"},
    )
    assert counts_all_res.status_code == 200, counts_all_res.text
    assert counts_all_res.json()["total"] == 3

    counts_gen2_res = await client.get(
        f"/api/v1/autodialer/lead-stage-counts?campaign_id={gen2_id}&campaign_type=general",
        headers={"Authorization": f"Bearer {agent_token}"},
    )
    assert counts_gen2_res.status_code == 200, counts_gen2_res.text
    assert counts_gen2_res.json()["total"] == 2
