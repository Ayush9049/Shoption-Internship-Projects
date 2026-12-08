import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.core.database import tenant_db_manager
from app.modules.tenant_users.models import User, TenantUserStatus, UserRole
from app.modules.autodialer.models import Campaign, Lead, LeadStage
from app.modules.crm_stages.service import LeadStageService
from tests.modules.test_autodialer_enterprise import setup_autodialer_tenant


@pytest.mark.asyncio
async def test_reassign_campaign_stage_leads_flow(client: AsyncClient, setup_autodialer_tenant):
    """
    Test lead stage reassignment between agents within a campaign:
    - Agent Rajesh (absent) has 10 leads in stage 1 ('New / Ingested') and 5 in stage 2 ('In Progress').
    - Agent Priya has 10 leads in stage 1.
    - Reassign Agent Rajesh's stage 1 leads to Agent Priya -> Priya now has 20 in stage 1.
    - Reassign Agent Rajesh's stage 2 leads to Agent Priya -> Priya now has 5 in stage 2.
    - Verify validation against non-campaign agents and same-user target.
    """
    data = setup_autodialer_tenant
    admin_token = data["admin_token"]
    org_id = data["org_id"]
    agent1_id = data["agent_id"]
    silver_plan_id = data["silver_plan_id"]
    headers = {"Authorization": f"Bearer {admin_token}"}

    # 1. Create a second agent (Agent Priya) and load standard stages
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id)
    async with tenant_session:
        agent2 = User(
            full_name="Agent Priya",
            email=f"priya_{org_id}@testcorp.com",
            phone="+919811122244",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            plan_id=silver_plan_id,
        )
        # Non-campaign third agent
        agent3 = User(
            full_name="Agent Outsider",
            email=f"outsider_{org_id}@testcorp.com",
            phone="+919811122255",
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=False,
            plan_id=silver_plan_id,
        )
        tenant_session.add_all([agent2, agent3])
        await tenant_session.flush()
        agent2_id = agent2.id
        agent3_id = agent3.id

        # Load standard stages
        await LeadStageService.load_standard_set(tenant_session)
        stages_res = await tenant_session.execute(select(LeadStage).order_by(LeadStage.order_index.asc()))
        stages = list(stages_res.scalars().all())
        stage1 = stages[0]  # New / Ingested
        stage2 = stages[1]  # In Progress
        stage1_id = stage1.id
        stage2_id = stage2.id

        await tenant_session.commit()

    # 2. Create campaign "FB Leads" assigning agent1 and agent2 (NOT agent3)
    camp_payload = {
        "name": "FB Leads",
        "description": "Facebook Ad inquiries",
        "start_date": "2026-11-01",
        "end_date": "2026-12-31",
        "calling_hours_start": "09:00:00",
        "calling_hours_end": "18:00:00",
        "call_gap_seconds": 30,
        "assigned_user_ids": [agent1_id, agent2_id],
    }
    camp_res = await client.post("/api/v1/admin/campaigns", headers=headers, json=camp_payload)
    assert camp_res.status_code == 201, camp_res.text
    campaign_id = camp_res.json()["id"]

    # 3. Seed leads:
    # - 10 leads assigned to Agent 1 in stage 1
    # - 10 leads assigned to Agent 2 in stage 1
    # - 5 leads assigned to Agent 1 in stage 2
    async with tenant_session:
        leads_to_add = []
        for i in range(10):
            leads_to_add.append(
                Lead(
                    campaign_id=campaign_id,
                    assigned_user_id=agent1_id,
                    stage_id=stage1_id,
                    first_name=f"LeadA_S1_{i}",
                    phone=f"+9191000000{i:02d}",
                    status="assigned",
                )
            )
        for i in range(10):
            leads_to_add.append(
                Lead(
                    campaign_id=campaign_id,
                    assigned_user_id=agent2_id,
                    stage_id=stage1_id,
                    first_name=f"LeadB_S1_{i}",
                    phone=f"+9192000000{i:02d}",
                    status="assigned",
                )
            )
        for i in range(5):
            leads_to_add.append(
                Lead(
                    campaign_id=campaign_id,
                    assigned_user_id=agent1_id,
                    stage_id=stage2_id,
                    first_name=f"LeadA_S2_{i}",
                    phone=f"+9193000000{i:02d}",
                    status="busy",
                    disposition="busy",
                )
            )
        tenant_session.add_all(leads_to_add)
        await tenant_session.commit()

    # 4. Check stage breakdown before reassignment
    summary_res1 = await client.get(
        f"/api/v1/admin/campaigns/{campaign_id}/lead-stages-summary?user_id={agent1_id}",
        headers=headers,
    )
    assert summary_res1.status_code == 200
    s1_data = {s["stage_id"]: s["count"] for s in summary_res1.json()["stages"]}
    assert s1_data.get(stage1_id) == 10
    assert s1_data.get(stage2_id) == 5

    summary_res2 = await client.get(
        f"/api/v1/admin/campaigns/{campaign_id}/lead-stages-summary?user_id={agent2_id}",
        headers=headers,
    )
    assert summary_res2.status_code == 200
    s2_data = {s["stage_id"]: s["count"] for s in summary_res2.json()["stages"]}
    assert s2_data.get(stage1_id) == 10
    assert s2_data.get(stage2_id) == 0

    # 5. Reassign Agent 1's stage 1 leads to Agent 2
    reassign_payload1 = {
        "from_user_id": agent1_id,
        "to_user_id": agent2_id,
        "stage_id": stage1_id,
    }
    reassign_res1 = await client.post(
        f"/api/v1/admin/campaigns/{campaign_id}/reassign-stage-leads",
        headers=headers,
        json=reassign_payload1,
    )
    assert reassign_res1.status_code == 200, reassign_res1.text
    res1_json = reassign_res1.json()
    assert res1_json["success"] is True
    assert res1_json["reassigned_count"] == 10
    assert res1_json["target_users"][0]["user_id"] == agent2_id
    assert res1_json["target_users"][0]["leads_assigned_count"] == 10

    # 6. Verify Agent 2 now has 20 leads in stage 1, Agent 1 has 0 in stage 1 and still 5 in stage 2
    summary_post_res2 = await client.get(
        f"/api/v1/admin/campaigns/{campaign_id}/lead-stages-summary?user_id={agent2_id}",
        headers=headers,
    )
    s2_post_data = {s["stage_id"]: s["count"] for s in summary_post_res2.json()["stages"]}
    assert s2_post_data.get(stage1_id) == 20
    assert s2_post_data.get(stage2_id) == 0

    summary_post_res1 = await client.get(
        f"/api/v1/admin/campaigns/{campaign_id}/lead-stages-summary?user_id={agent1_id}",
        headers=headers,
    )
    s1_post_data = {s["stage_id"]: s["count"] for s in summary_post_res1.json()["stages"]}
    assert s1_post_data.get(stage1_id) == 0
    assert s1_post_data.get(stage2_id) == 5

    # 7. Reassign Agent 1's stage 2 leads (Busy) to Agent 2
    reassign_payload2 = {
        "from_user_id": agent1_id,
        "to_user_id": agent2_id,
        "stage_id": stage2_id,
    }
    reassign_res2 = await client.post(
        f"/api/v1/admin/campaigns/{campaign_id}/reassign-stage-leads",
        headers=headers,
        json=reassign_payload2,
    )
    assert reassign_res2.status_code == 200, reassign_res2.text
    res2_json = reassign_res2.json()
    assert res2_json["reassigned_count"] == 5
    assert res2_json["target_users"][0]["leads_assigned_count"] == 5

    # Agent 2 now has 5 leads in stage 2
    summary_final_res2 = await client.get(
        f"/api/v1/admin/campaigns/{campaign_id}/lead-stages-summary?user_id={agent2_id}",
        headers=headers,
    )
    s2_final_data = {s["stage_id"]: s["count"] for s in summary_final_res2.json()["stages"]}
    assert s2_final_data.get(stage2_id) == 5

    # 8. Test Validation: Cannot assign to an outsider not in the campaign
    invalid_target_payload = {
        "from_user_id": agent2_id,
        "to_user_id": agent3_id,
        "stage_id": stage1_id,
    }
    invalid_res = await client.post(
        f"/api/v1/admin/campaigns/{campaign_id}/reassign-stage-leads",
        headers=headers,
        json=invalid_target_payload,
    )
    assert invalid_res.status_code == 400
    assert "not assigned to campaign" in invalid_res.text

    # 9. Test Validation: Target cannot be the same as source user
    same_user_payload = {
        "from_user_id": agent2_id,
        "to_user_id": agent2_id,
        "stage_id": stage1_id,
    }
    same_res = await client.post(
        f"/api/v1/admin/campaigns/{campaign_id}/reassign-stage-leads",
        headers=headers,
        json=same_user_payload,
    )
    assert same_res.status_code == 400
    assert "cannot be the same" in same_res.text

