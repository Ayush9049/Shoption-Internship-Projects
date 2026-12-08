import { describe, it, expect, vi, beforeEach } from "vitest";
import { createAgentGroup, getAgentGroups, getAgentGroupDetails, updateAgentGroup, deleteAgentGroup, assignCampaignGroup } from "../api";
import { CreateAgentGroupRequest, CreateAgentGroupResponse, UpdateAgentGroupRequest, UpdateAgentGroupResponse, AssignCampaignGroupRequest, AssignCampaignGroupResponse } from "@/types/api";

describe("Agent Group APIs (/api/v1/admin/agent-groups)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    if (typeof window !== "undefined") {
      localStorage.clear();
      sessionStorage.clear();
    }
  });

  it("calls POST /api/v1/admin/agent-groups with payload and returns created group", async () => {
    const mockPayload: CreateAgentGroupRequest = {
      name: "Alpha Sales Squad",
      description: "Primary calling team for inbound leads",
      user_ids: [101, 102, 105],
    };

    const mockResponse: CreateAgentGroupResponse = {
      success: true,
      data: {
        id: 1,
        name: "Alpha Sales Squad",
        description: "Primary calling team for inbound leads",
        is_active: true,
        member_count: 3,
        members: [
          {
            user_id: 101,
            full_name: "Rahul Sharma",
            email: "rahul@company.com",
            phone: "+919876543210",
            designation: "Sales Executive",
            is_active: true,
            added_at: "2026-10-30T15:20:00+05:30",
          },
          {
            user_id: 102,
            full_name: "Pooja Verma",
            email: "pooja@company.com",
            phone: "+919876543211",
            designation: "Senior Sales Executive",
            is_active: true,
            added_at: "2026-10-30T15:20:00+05:30",
          },
          {
            user_id: 105,
            full_name: "Amit Patel",
            email: "amit@company.com",
            phone: "+919876543212",
            designation: "Sales Executive",
            is_active: true,
            added_at: "2026-10-30T15:20:00+05:30",
          },
        ],
        created_by: 5,
        creator_name: "Manager John",
        created_at: "2026-10-30T15:20:00+05:30",
        updated_at: "2026-10-30T15:20:00+05:30",
      },
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    } as any);

    const result = await createAgentGroup(mockPayload);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/admin/agent-groups"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(mockPayload),
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
      })
    );
    expect(result.success).toBe(true);
    expect(result.data.name).toBe("Alpha Sales Squad");
    expect(result.data.members).toHaveLength(3);
  });

  it("handles 400 Bad Request for ineligible agents", async () => {
    const errorBody = {
      code: "INELIGIBLE_AGENTS",
      detail: "Ineligible agents: User 102 plan lacks auto_dialer",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      statusText: "Bad Request",
      json: async () => errorBody,
    } as any);

    await expect(
      createAgentGroup({
        name: "Squad",
        user_ids: [102],
      })
    ).rejects.toThrow();
  });

  it("handles 403 Forbidden when manager attempts adding agents outside subtree", async () => {
    const errorBody = {
      code: "FORBIDDEN",
      detail: "Manager attempted to add agents outside their reporting subtree",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      statusText: "Forbidden",
      json: async () => errorBody,
    } as any);

    await expect(
      createAgentGroup({
        name: "Squad",
        user_ids: [999],
      })
    ).rejects.toThrow();
  });

  it("fetches active agent groups via GET /api/v1/admin/agent-groups?is_active=true", async () => {
    const mockListResponse = {
      success: true,
      total: 1,
      data: [
        {
          id: 1,
          name: "Alpha Sales Squad",
          description: "Primary calling team",
          is_active: true,
          member_count: 3,
          created_by: 5,
          created_at: "2026-10-30T15:20:00+05:30",
          updated_at: "2026-10-30T15:20:00+05:30",
        },
      ],
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockListResponse,
    } as any);

    const result = await getAgentGroups(true);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/admin/agent-groups?is_active=true"),
      expect.any(Object)
    );
    expect(result.data).toHaveLength(1);
    expect(result.data[0].name).toBe("Alpha Sales Squad");
  });

  it("fetches group details via GET /api/v1/admin/agent-groups/:id", async () => {
    const mockDetail = {
      success: true,
      data: {
        id: 1,
        name: "Alpha Sales Squad",
        is_active: true,
        member_count: 1,
        members: [
          {
            user_id: 101,
            full_name: "Rahul Sharma",
            email: "rahul@company.com",
            is_active: true,
            added_at: "2026-10-30T15:20:00+05:30",
          },
        ],
        created_by: 5,
        created_at: "2026-10-30T15:20:00+05:30",
        updated_at: "2026-10-30T15:20:00+05:30",
      },
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockDetail,
    } as any);

    const result = await getAgentGroupDetails(1);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/admin/agent-groups/1"),
      expect.any(Object)
    );
    expect(result.data.id).toBe(1);
    expect(result.data.members[0].user_id).toBe(101);
  });

  it("handles 404 Not Found when agent group with given ID does not exist", async () => {
    const errorBody = {
      code: "NOT_FOUND",
      detail: "Agent group with given ID does not exist",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
      json: async () => errorBody,
    } as any);

    await expect(getAgentGroupDetails(999)).rejects.toMatchObject({
      code: "NOT_FOUND",
      status: 404,
    });
  });
  it("calls PUT /api/v1/admin/agent-groups/:id to update group info and replace members", async () => {
    const updatePayload: UpdateAgentGroupRequest = {
      name: "Alpha Elite Squad",
      description: "Updated team description",
      is_active: true,
      user_ids: [101, 102, 105, 108],
    };

    const mockUpdateResponse: UpdateAgentGroupResponse = {
      success: true,
      data: {
        id: 1,
        name: "Alpha Elite Squad",
        description: "Updated team description",
        is_active: true,
        member_count: 4,
        members: [
          {
            user_id: 101,
            full_name: "Rahul Sharma",
            email: "rahul@company.com",
            phone: "+919876543210",
            designation: "Sales Executive",
            is_active: true,
            added_at: "2026-10-30T15:20:00+05:30",
          },
          {
            user_id: 102,
            full_name: "Pooja Verma",
            email: "pooja@company.com",
            phone: "+919876543211",
            designation: "Senior Sales Executive",
            is_active: true,
            added_at: "2026-10-30T15:20:00+05:30",
          },
          {
            user_id: 105,
            full_name: "Amit Patel",
            email: "amit@company.com",
            phone: "+919876543212",
            designation: "Sales Executive",
            is_active: true,
            added_at: "2026-10-30T15:20:00+05:30",
          },
          {
            user_id: 108,
            full_name: "Sneha Roy",
            email: "sneha@company.com",
            phone: "+919876543213",
            designation: "Sales Executive",
            is_active: true,
            added_at: "2026-10-30T15:25:00+05:30",
          },
        ],
        created_by: 5,
        creator_name: "Manager John",
        created_at: "2026-10-30T15:20:00+05:30",
        updated_at: "2026-10-30T15:25:00+05:30",
      },
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockUpdateResponse,
    } as any);

    const result = await updateAgentGroup(1, updatePayload);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/admin/agent-groups/1"),
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify(updatePayload),
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
      })
    );

    expect(result.success).toBe(true);
    expect(result.data.name).toBe("Alpha Elite Squad");
    expect(result.data.member_count).toBe(4);
    expect(result.data.members).toHaveLength(4);
    expect(result.data.members.map((m) => m.user_id)).toEqual([101, 102, 105, 108]);
  });

  it("handles 400 Bad Request when updating agent group with ineligible agents", async () => {
    const errorBody = {
      code: "INELIGIBLE_AGENTS",
      detail: "Ineligible agents: User 108 autodialing disabled",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      statusText: "Bad Request",
      json: async () => errorBody,
    } as any);

    await expect(
      updateAgentGroup(1, {
        user_ids: [108],
      })
    ).rejects.toMatchObject({
      code: "INELIGIBLE_AGENTS",
      status: 400,
    });
  });

  it("handles 404 Not Found when updating non-existent agent group", async () => {
    const errorBody = {
      code: "NOT_FOUND",
      detail: "Agent group with given ID does not exist",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
      json: async () => errorBody,
    } as any);

    await expect(
      updateAgentGroup(999, {
        name: "Non-existent",
      })
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
      status: 404,
    });
  });
  it("calls DELETE /api/v1/admin/agent-groups/:id to delete an agent group", async () => {
    const mockDeleteResponse = {
      success: true,
      message: "Agent group 1 deleted successfully",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockDeleteResponse,
    } as any);

    const result = await deleteAgentGroup(1);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/admin/agent-groups/1"),
      expect.objectContaining({
        method: "DELETE",
      })
    );
    expect(result.success).toBe(true);
    expect(result.message).toBe("Agent group 1 deleted successfully");
  });

  it("handles 404 Not Found when deleting non-existent agent group", async () => {
    const errorBody = {
      code: "NOT_FOUND",
      detail: "Agent group with given ID does not exist",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
      json: async () => errorBody,
    } as any);

    await expect(deleteAgentGroup(999)).rejects.toMatchObject({
      code: "NOT_FOUND",
      status: 404,
    });
  });
  it("calls POST /api/v1/admin/campaigns/:id/assign-group to assign or switch squad on campaign", async () => {
    const payload: AssignCampaignGroupRequest = {
      group_id: 1,
      reassign_existing_leads: true,
    };

    const mockResponse: AssignCampaignGroupResponse = {
      success: true,
      campaign_id: 42,
      group_id: 1,
      group_name: "Alpha Elite Squad",
      assigned_agents_count: 4,
      assigned_user_ids: [101, 102, 105, 108],
      leads_reassigned_count: 120,
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    } as any);

    const result = await assignCampaignGroup(42, payload);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/admin/campaigns/42/assign-group"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(payload),
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
      })
    );

    expect(result.success).toBe(true);
    expect(result.campaign_id).toBe(42);
    expect(result.group_name).toBe("Alpha Elite Squad");
    expect(result.assigned_agents_count).toBe(4);
    expect(result.leads_reassigned_count).toBe(120);
  });

  it("handles 404 Not Found when assigning squad to non-existent campaign", async () => {
    const errorBody = {
      code: "NOT_FOUND",
      detail: "Campaign with given ID does not exist",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
      json: async () => errorBody,
    } as any);

    await expect(
      assignCampaignGroup(999, {
        group_id: 1,
        reassign_existing_leads: false,
      })
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
      status: 404,
    });
  });
});
