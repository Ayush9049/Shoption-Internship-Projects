import io
import pytest
from httpx import AsyncClient
from tests.modules.test_autodialer_enterprise import setup_autodialer_tenant


@pytest.mark.asyncio
async def test_agent_groups_crud_and_campaign_assignment_flow(client: AsyncClient, setup_autodialer_tenant):
    """
    Comprehensive test of the Agent Groups feature:
    1. Create a reusable Agent Group with member agent IDs.
    2. List Agent Groups and retrieve single group with member details.
    3. Update group metadata and members.
    4. Create a new campaign specifying 'group_id' instead of selecting individual user IDs.
    5. Verify leads uploaded to the campaign are automatically assigned across the group's members.
    6. Assign/switch group on an existing campaign with lead redistribution.
    7. Delete agent group.
    """
    data = setup_autodialer_tenant
    admin_token = data["admin_token"]
    agent_token = data["agent_token"]
    agent_id = data["agent_id"]
    headers = {"Authorization": f"Bearer {admin_token}"}

    # -------------------------------------------------------------
    # 1. CREATE AGENT GROUP
    # -------------------------------------------------------------
    create_group_payload = {
        "name": "Alpha Sales Squad",
        "description": "Primary outbound sales callers",
        "user_ids": [agent_id],
    }
    create_res = await client.post(
        "/api/v1/admin/agent-groups",
        headers=headers,
        json=create_group_payload,
    )
    assert create_res.status_code == 201, create_res.text
    group_data = create_res.json()["data"]
    assert group_data["name"] == "Alpha Sales Squad"
    assert group_data["member_count"] == 1
    assert group_data["members"][0]["user_id"] == agent_id
    group_id = group_data["id"]

    # -------------------------------------------------------------
    # 2. LIST AGENT GROUPS
    # -------------------------------------------------------------
    list_res = await client.get("/api/v1/admin/agent-groups", headers=headers)
    assert list_res.status_code == 200, list_res.text
    groups_list = list_res.json()
    assert groups_list["success"] is True
    assert any(g["id"] == group_id for g in groups_list["data"])

    # -------------------------------------------------------------
    # 3. GET SINGLE AGENT GROUP
    # -------------------------------------------------------------
    get_res = await client.get(f"/api/v1/admin/agent-groups/{group_id}", headers=headers)
    assert get_res.status_code == 200, get_res.text
    fetched_group = get_res.json()["data"]
    assert fetched_group["id"] == group_id
    assert fetched_group["name"] == "Alpha Sales Squad"
    assert len(fetched_group["members"]) == 1

    # -------------------------------------------------------------
    # 4. UPDATE AGENT GROUP
    # -------------------------------------------------------------
    update_res = await client.put(
        f"/api/v1/admin/agent-groups/{group_id}",
        headers=headers,
        json={"name": "Alpha Elite Squad", "description": "Updated description"},
    )
    assert update_res.status_code == 200, update_res.text
    assert update_res.json()["data"]["name"] == "Alpha Elite Squad"

    # -------------------------------------------------------------
    # 5. CREATE CAMPAIGN SELECTING THE GROUP (One-time group selection)
    # -------------------------------------------------------------
    camp_payload = {
        "name": "Group-Targeted Q4 Campaign",
        "description": "Leads assigned to Alpha Elite Squad",
        "campaign_type": "autodialer",
        "start_date": "2026-11-01",
        "end_date": "2026-11-30",
        "calling_hours_start": "09:00",
        "calling_hours_end": "18:00",
        "call_gap_seconds": 10,
        "group_id": group_id,  # Admin selects group once!
    }
    camp_res = await client.post("/api/v1/admin/campaigns", headers=headers, json=camp_payload)
    assert camp_res.status_code == 201, camp_res.text
    campaign = camp_res.json()
    assert campaign["group_id"] == group_id
    assert campaign["group_name"] == "Alpha Elite Squad"
    assert campaign["assigned_agents_count"] == 1
    assert campaign["assigned_user_ids"] == [agent_id]
    campaign_id = campaign["id"]

    # -------------------------------------------------------------
    # 6. UPLOAD LEADS -> AUTO-ASSIGNED TO GROUP MEMBERS
    # -------------------------------------------------------------
    csv_content = "Customer Name,Phone\nJohn Doe,9876543210\nJane Smith,9876543211\n"
    files = {"file": ("leads.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    det = await client.post(
        f"/api/v1/admin/campaigns/{campaign_id}/leads/detect-columns",
        headers=headers,
        files=files,
    )
    assert det.status_code == 200, det.text

    conf_res = await client.post(
        f"/api/v1/admin/campaigns/{campaign_id}/leads/confirm-upload",
        headers=headers,
        json={
            "upload_token": det.json()["upload_token"],
            "confirmed_mapping": {"name": "Customer Name", "phone": "Phone"},
        },
    )
    assert conf_res.status_code == 201, conf_res.text
    upload_summary = conf_res.json()
    assert upload_summary["imported_count"] == 2
    # Check agent breakdown: leads were assigned to group's member (agent_id)
    assert len(upload_summary["agents_breakdown"]) >= 1
    assert upload_summary["agents_breakdown"][0]["agent_id"] == agent_id
    assert upload_summary["agents_breakdown"][0]["leads_assigned"] == 2

    # -------------------------------------------------------------
    # 7. ASSIGN GROUP TO CAMPAIGN ENDPOINT (Direct assign / swap)
    # -------------------------------------------------------------
    assign_res = await client.post(
        f"/api/v1/admin/campaigns/{campaign_id}/assign-group",
        headers=headers,
        json={"group_id": group_id, "reassign_existing_leads": True},
    )
    assert assign_res.status_code == 200, assign_res.text
    assign_data = assign_res.json()
    assert assign_data["group_id"] == group_id
    assert assign_data["assigned_agents_count"] == 1

    # -------------------------------------------------------------
    # 8. DELETE AGENT GROUP
    # -------------------------------------------------------------
    del_res = await client.delete(f"/api/v1/admin/agent-groups/{group_id}", headers=headers)
    assert del_res.status_code == 200, del_res.text

