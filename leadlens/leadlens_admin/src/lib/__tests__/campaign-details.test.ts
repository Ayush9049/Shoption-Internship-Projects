import { describe, it, expect, vi, beforeEach } from "vitest";
import { getCampaignDetails } from "../api";
import { CampaignResponse } from "@/types/api";

describe("Single Campaign Details API (GET /api/v1/admin/campaigns/{id})", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    if (typeof window !== "undefined") {
      localStorage.clear();
      sessionStorage.clear();
    }
  });

  it("fetches single campaign details with full metadata and assigned group", async () => {
    const mockCampaignData: CampaignResponse = {
      id: 1,
      name: "Q1 Inbound Real Estate",
      description: "Outbound autodialer campaign for inbound inquiries",
      campaign_type: "autodialer",
      status: "ongoing",
      start_date: "2026-10-01",
      end_date: "2026-12-31",
      calling_hours_start: "09:00:00",
      calling_hours_end: "18:00:00",
      call_gap_seconds: 30,
      assigned_to_all: false,
      group_id: 2,
      group_name: "Alpha Sales Squad",
      assigned_agents_count: 2,
      assigned_user_ids: [3, 4],
      total_leads_count: 100,
      send_whatsapp_templates: false,
      whatsapp_template_name: null,
      whatsapp_language_code: null,
      whatsapp_header_media_url: null,
      whatsapp_meta_account_id: null,
      whatsapp_phone_number_id: null,
      whatsapp_access_token: null,
      whatsapp_waba_id: null,
      whatsapp_api_version: null,
      whatsapp_body_parameters: null,
      created_at: "2026-10-01T10:00:00+05:30",
      updated_at: "2026-10-31T14:30:00+05:30",
    };

    // Mock global fetch
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockCampaignData,
    } as any);

    const result = await getCampaignDetails(1);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const calledUrl = fetchSpy.mock.calls[0][0] as string;
    expect(calledUrl).toContain("/api/v1/admin/campaigns/1");

    expect(result.id).toBe(1);
    expect(result.name).toBe("Q1 Inbound Real Estate");
    expect(result.status).toBe("ongoing");
    expect(result.group_id).toBe(2);
    expect(result.group_name).toBe("Alpha Sales Squad");
    expect(result.assigned_agents_count).toBe(2);
    expect(result.assigned_user_ids).toEqual([3, 4]);
    expect(result.total_leads_count).toBe(100);
  });

  it("handles standard envelope response ({ success: true, data: { ... } })", async () => {
    const mockEnvelope = {
      success: true,
      data: {
        id: 42,
        name: "Enterprise Tech Outreach",
        description: "B2B SaaS calling campaign",
        campaign_type: "autodialer",
        status: "upcoming",
        start_date: "2026-11-01",
        end_date: "2026-11-30",
        calling_hours_start: "10:00:00",
        calling_hours_end: "19:00:00",
        call_gap_seconds: 45,
        assigned_to_all: true,
        group_id: null,
        group_name: null,
        assigned_agents_count: 10,
        assigned_user_ids: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        total_leads_count: 500,
        send_whatsapp_templates: true,
        whatsapp_template_name: "intro_followup_v2",
        whatsapp_language_code: "en",
        whatsapp_header_media_url: "https://example.com/banner.png",
        whatsapp_meta_account_id: "meta_123",
        whatsapp_phone_number_id: "phone_456",
        whatsapp_access_token: "tok_secret",
        whatsapp_waba_id: "waba_789",
        whatsapp_api_version: "v25.0",
        whatsapp_body_parameters: '["John", "LeadLens"]',
        created_at: "2026-10-31T12:00:00+05:30",
        updated_at: "2026-10-31T12:00:00+05:30",
      },
    };

    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockEnvelope,
    } as any);

    const result = await getCampaignDetails(42);

    expect(result.id).toBe(42);
    expect(result.name).toBe("Enterprise Tech Outreach");
    expect(result.assigned_to_all).toBe(true);
    expect(result.send_whatsapp_templates).toBe(true);
    expect(result.whatsapp_template_name).toBe("intro_followup_v2");
    expect(result.whatsapp_language_code).toBe("en");
    expect(result.assigned_agents_count).toBe(10);
  });

  it("throws error with 404 status when campaign is not found", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: "Not Found",
      json: async () => ({
        detail: "Campaign with specified id does not exist",
        code: "CAMPAIGN_NOT_FOUND",
      }),
    } as any);

    await expect(getCampaignDetails(999)).rejects.toThrow();
  });
});

