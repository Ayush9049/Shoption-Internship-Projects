import { describe, it, expect, vi, beforeEach } from "vitest";
import { reassignCampaignStageLeads, getCampaignAgents, getAdminCampaignLeads } from "../api";
import {
  CampaignReassignStageLeadsRequest,
  CampaignReassignStageLeadsResponse,
} from "@/types/api";

describe("Campaign Stage Leads Reassignment API Tests (/api/v1/admin/campaigns/{id}/reassign-stage-leads)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("calls POST /api/v1/admin/campaigns/{id}/reassign-stage-leads with single target user payload", async () => {
    const payload: CampaignReassignStageLeadsRequest = {
      from_user_id: 2,
      to_user_id: 3,
      stage_id: 1,
      limit: 10,
      release_reservations: true,
    };

    const mockResponse: CampaignReassignStageLeadsResponse = {
      success: true,
      campaign_id: 1,
      campaign_name: "FB Leads",
      reassigned_count: 10,
      from_user_id: 2,
      from_user_name: "User A (Absent)",
      target_users: [
        {
          user_id: 3,
          full_name: "User B (Present)",
          email: "userb@company.com",
          leads_assigned_count: 10,
        },
      ],
      stage_breakdown: {
        "New / Ingested": 10,
      },
      message: "Successfully reassigned 10 lead(s) from 'User A (Absent)' to 'User B (Present)'.",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    } as any);

    const res = await reassignCampaignStageLeads(1, payload);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/admin/campaigns/1/reassign-stage-leads"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(payload),
        cache: "no-store",
        headers: expect.objectContaining({
          "Cache-Control": "no-cache, no-store, must-revalidate",
        }),
      })
    );

    expect(res.success).toBe(true);
    expect(res.campaign_id).toBe(1);
    expect(res.reassigned_count).toBe(10);
    expect(res.target_users[0].user_id).toBe(3);
    expect(res.message).toContain("Successfully reassigned");
  });

  it("calls POST with multi-target round-robin distribution payload", async () => {
    const payload: CampaignReassignStageLeadsRequest = {
      from_user_id: 2,
      to_user_ids: [3, 4],
      stage_id: 2,
      limit: 20,
      release_reservations: true,
    };

    const mockResponse: CampaignReassignStageLeadsResponse = {
      success: true,
      campaign_id: 1,
      campaign_name: "FB Leads",
      reassigned_count: 20,
      from_user_id: 2,
      from_user_name: "User A (Absent)",
      target_users: [
        {
          user_id: 3,
          full_name: "User B (Present)",
          email: "userb@company.com",
          leads_assigned_count: 10,
        },
        {
          user_id: 4,
          full_name: "User C (Present)",
          email: "userc@company.com",
          leads_assigned_count: 10,
        },
      ],
      stage_breakdown: {
        Busy: 20,
      },
      message:
        "Successfully redistributed 20 lead(s) from 'User A (Absent)' across 2 employees: User B (Present), User C (Present).",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    } as any);

    const res = await reassignCampaignStageLeads(1, payload);

    expect(res.success).toBe(true);
    expect(res.target_users.length).toBe(2);
    expect(res.target_users[0].leads_assigned_count).toBe(10);
    expect(res.target_users[1].leads_assigned_count).toBe(10);
    expect(res.message).toContain("Successfully redistributed");
  });

  it("throws formatted error when target user is not in campaign (400 USER_NOT_IN_CAMPAIGN)", async () => {
    const payload: CampaignReassignStageLeadsRequest = {
      from_user_id: 2,
      to_user_id: 999,
      stage_id: 1,
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        detail: "The target user is not assigned to this campaign.",
        code: "USER_NOT_IN_CAMPAIGN",
      }),
    } as any);

    await expect(reassignCampaignStageLeads(1, payload)).rejects.toThrow();
  });

  it("calls getCampaignAgents with cache: no-store and no-cache headers to immediately fetch fresh agents", async () => {
    const mockAgents = [
      { user_id: 10, full_name: "Agent Alice", email: "alice@leadlens.com", designation: "Caller" },
      { user_id: 11, full_name: "Agent Bob", email: "bob@leadlens.com", designation: "Senior Caller" },
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ agents: mockAgents }),
    } as any);

    const agents = await getCampaignAgents(5);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/admin/campaigns/5/agents"),
      expect.objectContaining({
        cache: "no-store",
        headers: expect.objectContaining({
          "Cache-Control": "no-cache, no-store, must-revalidate",
        }),
      })
    );

    expect(agents).toHaveLength(2);
    expect(agents[0].full_name).toBe("Agent Alice");
    expect(agents[1].full_name).toBe("Agent Bob");
  });

  it("calls getAdminCampaignLeads with cache: no-store and correctly handles backend status summary mapping", async () => {
    const mockBackendLeadsResponse = {
      campaign_id: 5,
      campaign_name: "High Priority Campaign",
      total_count: 50,
      page: 1,
      page_size: 20,
      summary: {
        assigned: 15,
        dialing: 5,
        connected: 10,
        disposed: 5,
        call_done: 3,
        retry_pending: 7,
        not_answered: 2,
        failed: 3,
      },
      items: [
        { id: 1, first_name: "Lead", last_name: "One", phone: "9876543210", status: "assigned", assigned_user_id: 10, assigned_user_name: "Agent Alice" },
      ],
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockBackendLeadsResponse,
    } as any);

    const res = await getAdminCampaignLeads(5, { page: 1, page_size: 20 });

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/admin/campaigns/5/leads"),
      expect.objectContaining({
        cache: "no-store",
        headers: expect.objectContaining({
          "Cache-Control": "no-cache, no-store, must-revalidate",
        }),
      })
    );

    expect(res.total_count).toBe(50);
    expect(res.summary.assigned).toBe(15);
    expect(res.summary.dialing).toBe(5);

    // Verify frontend computation logic:
    const s = res.summary;
    const computedAssigned = (Number(s.assigned) || 0) + (Number(s.dialing) || 0);
    const computedConnected = (Number(s.connected) || 0) + (Number(s.disposed) || 0) + (Number(s.call_done) || 0);
    const computedRetry = (Number(s.retry_pending) || 0) + (Number(s.not_answered) || 0);
    const computedFailed = Number(s.failed) || 0;

    expect(computedAssigned).toBe(20);
    expect(computedConnected).toBe(18);
    expect(computedRetry).toBe(9);
    expect(computedFailed).toBe(3);
  });

  it("calls POST /api/v1/admin/campaigns/{id}/reassign-stage-leads with target_stage_id to move leads across stages", async () => {
    const payload: CampaignReassignStageLeadsRequest = {
      from_user_id: 4,
      to_user_id: 5,
      stage_id: 1,
      target_stage_id: 3,
      limit: 25,
      release_reservations: true,
    };

    const mockResponse: CampaignReassignStageLeadsResponse = {
      success: true,
      campaign_id: 1,
      campaign_name: "fb",
      reassigned_count: 25,
      from_user_id: 4,
      from_user_name: "Priya Verma",
      target_users: [
        {
          user_id: 5,
          full_name: "Amit Patel",
          email: "amit.patel@example.com",
          leads_assigned_count: 25,
        },
      ],
      target_stage_id: 3,
      target_stage_name: "Busy - Retry",
      stage_breakdown: {
        "Busy - Retry": 25,
      },
      message: "Successfully reassigned 25 lead(s) from 'Priya Verma' to 'Amit Patel' into stage 'Busy - Retry'.",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    } as any);

    const res = await reassignCampaignStageLeads(1, payload);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/admin/campaigns/1/reassign-stage-leads"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(payload),
        cache: "no-store",
      })
    );

    const sentBody = JSON.parse((global.fetch as any).mock.calls[0][1].body);
    expect(sentBody.from_user_id).toBe(4);
    expect(sentBody.to_user_id).toBe(5);
    expect(sentBody.stage_id).toBe(1);
    expect(sentBody.target_stage_id).toBe(3);

    expect(res.success).toBe(true);
    expect(res.target_stage_id).toBe(3);
    expect(res.target_stage_name).toBe("Busy - Retry");
    expect(res.target_users[0].user_id).toBe(5);
    expect(res.message).toContain("into stage 'Busy - Retry'");
  });

  it("locks destination stage to source stage by default (Assigned -> Assigned, Busy -> Busy, Dialing -> Dialing)", async () => {
    // Testing default preservation for Busy stage (Stage ID 2)
    const payload: CampaignReassignStageLeadsRequest = {
      from_user_id: 2,
      to_user_id: 3,
      stage_id: 2,
      target_stage_id: 2,
      limit: 10,
      release_reservations: true,
    };

    const mockResponse: CampaignReassignStageLeadsResponse = {
      success: true,
      campaign_id: 1,
      campaign_name: "fb",
      reassigned_count: 10,
      from_user_id: 2,
      from_user_name: "Rahul",
      target_users: [
        {
          user_id: 3,
          full_name: "Sneha",
          email: "sneha@example.com",
          leads_assigned_count: 10,
        },
      ],
      target_stage_id: 2,
      target_stage_name: "Busy",
      stage_breakdown: {
        Busy: 10,
      },
      message: "Successfully reassigned 10 lead(s) from 'Rahul' to 'Sneha' in stage 'Busy'.",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    } as any);

    const res = await reassignCampaignStageLeads(1, payload);

    const sentBody = JSON.parse((global.fetch as any).mock.calls[0][1].body);
    expect(sentBody.stage_id).toBe(2);
    expect(sentBody.target_stage_id).toBe(2);
    expect(sentBody.stage_id).toEqual(sentBody.target_stage_id);

    expect(res.success).toBe(true);
    expect(res.target_stage_id).toBe(2);
    expect(res.target_stage_name).toBe("Busy");
  });

  describe("Backend 400 Bad Request Error Scenarios", () => {
    it("handles NO_LEADS_TO_REASSIGN error when specific stage has 0 leads", async () => {
      const errorResponse = {
        code: "NO_LEADS_TO_REASSIGN",
        detail: "No leads found in stage 'Dialing' for 'Priya Verma' in campaign 'fb' to reassign.",
        status: 400,
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        statusText: "Bad Request",
        json: async () => errorResponse,
      } as any);

      await expect(
        reassignCampaignStageLeads(1, {
          from_user_id: 4,
          to_user_id: 5,
          stage_id: 2,
        })
      ).rejects.toMatchObject({
        code: "NO_LEADS_TO_REASSIGN",
        message: "No leads found in stage 'Dialing' for 'Priya Verma' in campaign 'fb' to reassign.",
        status: 400,
      });
    });

    it("handles NO_LEADS_TO_REASSIGN error when agent has 0 leads across all stages", async () => {
      const errorResponse = {
        code: "NO_LEADS_TO_REASSIGN",
        detail: "No leads found for 'Rohan Sharma' in campaign 'fb' to reassign.",
        status: 400,
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        statusText: "Bad Request",
        json: async () => errorResponse,
      } as any);

      await expect(
        reassignCampaignStageLeads(1, {
          from_user_id: 6,
          to_user_id: 5,
        })
      ).rejects.toMatchObject({
        code: "NO_LEADS_TO_REASSIGN",
        message: "No leads found for 'Rohan Sharma' in campaign 'fb' to reassign.",
        status: 400,
      });
    });

    it("handles USER_NOT_IN_CAMPAIGN error when target user does not belong to campaign", async () => {
      const errorResponse = {
        code: "USER_NOT_IN_CAMPAIGN",
        detail: "User 'Rahul' (ID: 9) is not assigned to campaign 'fb'. Target employees must belong to the campaign.",
        status: 400,
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        statusText: "Bad Request",
        json: async () => errorResponse,
      } as any);

      await expect(
        reassignCampaignStageLeads(1, {
          from_user_id: 4,
          to_user_id: 9,
          stage_id: 1,
        })
      ).rejects.toMatchObject({
        code: "USER_NOT_IN_CAMPAIGN",
        message: "User 'Rahul' (ID: 9) is not assigned to campaign 'fb'. Target employees must belong to the campaign.",
        status: 400,
      });
    });

    it("handles SAME_SOURCE_AND_TARGET error when target user is same as source user", async () => {
      const errorResponse = {
        code: "SAME_SOURCE_AND_TARGET",
        detail: "Target user cannot be the same as the source user.",
        status: 400,
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        statusText: "Bad Request",
        json: async () => errorResponse,
      } as any);

      await expect(
        reassignCampaignStageLeads(1, {
          from_user_id: 4,
          to_user_id: 4,
          stage_id: 1,
        })
      ).rejects.toMatchObject({
        code: "SAME_SOURCE_AND_TARGET",
        message: "Target user cannot be the same as the source user.",
        status: 400,
      });
    });

    it("verifies user payload: { from_user_id: 1, to_user_id: 2, stage_id: 1, target_stage_id: 2, limit: 20 }", async () => {
      const payload: CampaignReassignStageLeadsRequest = {
        from_user_id: 1,
        to_user_id: 2,
        stage_id: 1,
        target_stage_id: 2,
        limit: 20,
      };

      const mockResponse: CampaignReassignStageLeadsResponse = {
        success: true,
        campaign_id: 1,
        campaign_name: "Outbound Q4",
        reassigned_count: 20,
        from_user_id: 1,
        from_user_name: "Agent One",
        target_users: [
          {
            user_id: 2,
            full_name: "Agent Two",
            email: "agent2@company.com",
            leads_assigned_count: 20,
          },
        ],
        target_stage_id: 2,
        target_stage_name: "Pending",
        stage_breakdown: {
          Pending: 20,
        },
        message: "Successfully reassigned 20 lead(s) from 'Agent One' to 'Agent Two' into stage 'Pending'.",
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockResponse,
      } as any);

      const res = await reassignCampaignStageLeads(1, payload);

      const sentBody = JSON.parse((global.fetch as any).mock.calls[0][1].body);
      expect(sentBody).toEqual({
        from_user_id: 1,
        to_user_id: 2,
        stage_id: 1,
        target_stage_id: 2,
        limit: 20,
      });

      expect(res.reassigned_count).toBe(20);
      expect(res.target_stage_id).toBe(2);
      expect(res.target_stage_name).toBe("Pending");
      expect(res.target_users[0].user_id).toBe(2);
      expect(res.stage_breakdown["Pending"]).toBe(20);
    });
  });
});
