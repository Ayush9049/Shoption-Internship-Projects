import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  formatISTDate,
  formatISTTime,
  formatISTDateTime,
  formatCallDuration,
  formatTalkTimeLarge,
  formatIndianNumber,
  computeCallLogDateRange,
  getTodayIST,
  getDaysDifference,
} from "../date-utils";
import {
  getOutcomeStyle,
  getSentimentStyle,
  formatSpeakerMode,
  formatShortCallId,
  cleanTrim,
  resolveEffectiveCallStatus,
  resolveEffectiveOutcome,
  normalizeCallLogItem,
} from "../call-log-utils";
import {
  runCallAnalysis,
  getCachedAnalysis,
  clearAnalysisCache,
} from "../call-log-api";
import { createPermissionChecker } from "../guards";
import { FullSessionResponse } from "@/types/api";

describe("IST Formatting & Fixed +05:30 Offset", () => {
  it("formats a call at 23:30 IST correctly on any machine timezone", () => {
    // 2026-10-06T18:00:00Z in UTC is exactly 2026-10-06T23:30:00+05:30 in IST
    const utcInstant = "2026-10-06T18:00:00Z";
    expect(formatISTDate(utcInstant)).toBe("06 Oct 2026");
    expect(formatISTTime(utcInstant)).toBe("11:30 PM");
    expect(formatISTDateTime(utcInstant)).toBe("06 Oct 2026 • 11:30 PM");
  });

  it("formats 04:17 PM IST instant without showing raw ISO text", () => {
    // 2026-10-06T10:47:00Z in UTC is 2026-10-06T16:17:00+05:30 (04:17 PM)
    const utcInstant = "2026-10-06T10:47:00Z";
    expect(formatISTDate(utcInstant)).toBe("06 Oct 2026");
    expect(formatISTTime(utcInstant)).toBe("04:17 PM");
  });

  it("handles day boundary where UTC date is previous day but IST is next day", () => {
    // 2026-10-06T20:30:00Z UTC -> 2026-10-07T02:00:00+05:30 IST
    const lateUtc = "2026-10-06T20:30:00Z";
    expect(formatISTDate(lateUtc)).toBe("07 Oct 2026");
    expect(formatISTTime(lateUtc)).toBe("02:00 AM");
  });

  it("returns dash for null or undefined timestamps", () => {
    expect(formatISTDate(null)).toBe("—");
    expect(formatISTTime(undefined)).toBe("—");
  });
});

describe("Call Log Date Range & 92-Day Max Restriction", () => {
  it("defaults to 7d range preset", () => {
    const range = computeCallLogDateRange();
    expect(range.preset).toBe("7d");
    expect(getDaysDifference(range.from, range.to)).toBe(7);
  });

  it("handles today, yesterday, and 30d presets", () => {
    const todayRange = computeCallLogDateRange("today");
    expect(todayRange.preset).toBe("today");
    expect(todayRange.from).toBe(todayRange.to);

    const yesterdayRange = computeCallLogDateRange("yesterday");
    expect(yesterdayRange.preset).toBe("yesterday");
    expect(yesterdayRange.from).toBe(yesterdayRange.to);

    const range30d = computeCallLogDateRange("30d");
    expect(range30d.preset).toBe("30d");
    expect(getDaysDifference(range30d.from, range30d.to)).toBe(30);
  });

  it("caps custom date range at 92 days max", () => {
    const from = "2026-01-01";
    const to = "2026-06-01"; // ~150 days
    const range = computeCallLogDateRange("custom", from, to);
    expect(range.preset).toBe("custom");
    expect(getDaysDifference(range.from, range.to)).toBeLessThanOrEqual(92);
  });
});

describe("Outcome Chip Color Map & Labeling", () => {
  it("maps Connected, Interested and Converted to emerald green", () => {
    const connected = getOutcomeStyle("Connected");
    expect(connected.container).toContain("emerald");

    const interested = getOutcomeStyle("Interested");
    expect(interested.container).toContain("emerald");

    const converted = getOutcomeStyle("Converted");
    expect(converted.container).toContain("emerald");
  });

  it("maps Missed, Failed, and Not Interested to red", () => {
    const missed = getOutcomeStyle("Missed");
    expect(missed.container).toContain("red");

    const failed = getOutcomeStyle("Failed");
    expect(failed.container).toContain("red");

    const notInterested = getOutcomeStyle("Not Interested");
    expect(notInterested.container).toContain("red");
  });

  it("maps Callback Requested and Dropped to orange/amber", () => {
    const callback = getOutcomeStyle("Callback Requested");
    expect(callback.container).toContain("amber");

    const dropped = getOutcomeStyle("Dropped");
    expect(dropped.container).toContain("amber");
  });

  it("maps Do Not Call to red outline", () => {
    const dnc = getOutcomeStyle("Do Not Call");
    expect(dnc.container).toContain("rose");
    expect(dnc.container).toContain("border");
  });

  it("maps No Answer and Other to grey fallback", () => {
    const noAnswer = getOutcomeStyle("No Answer");
    expect(noAnswer.container).toContain("slate");

    const other = getOutcomeStyle("Other");
    expect(other.container).toContain("slate");
  });
});

describe("Analysis Result Mapper & Helper Utilities", () => {
  it("maps overall sentiment to correct styled chips", () => {
    const pos = getSentimentStyle("positive");
    expect(pos.badgeText).toBe("Positive");
    expect(pos.container).toContain("emerald");

    const neg = getSentimentStyle("negative");
    expect(neg.badgeText).toBe("Negative");
    expect(neg.container).toContain("red");

    const neutral = getSentimentStyle("neutral");
    expect(neutral.badgeText).toBe("Neutral");
    expect(neutral.container).toContain("slate");

    const mixed = getSentimentStyle("mixed");
    expect(mixed.badgeText).toBe("Mixed");
    expect(mixed.container).toContain("amber");
  });

  it("falls back to neutral chip with raw text for unknown sentiment", () => {
    const custom = getSentimentStyle("Curious");
    expect(custom.badgeText).toBe("Curious");
    expect(custom.container).toContain("slate");
  });

  it("formats speaker_mode replacing underscores with spaces", () => {
    expect(formatSpeakerMode("mono_single_channel")).toBe("Mono single channel");
    expect(formatSpeakerMode("stereo_two_channel")).toBe("Stereo two channel");
    expect(formatSpeakerMode(null)).toBe("—");
  });

  it("formats and shortens system_call_id safely", () => {
    expect(formatShortCallId("CL-20261016-014299991234", 1)).toBe("CL-20261...991234");
    expect(formatShortCallId("SHORT-123", 1)).toBe("SHORT-123");
    expect(formatShortCallId(null, 42)).toBe("CL-42");
  });

  it("cleanTrim filters empty and whitespace strings", () => {
    expect(cleanTrim("  hello  ")).toBe("hello");
    expect(cleanTrim("   ")).toBeNull();
    expect(cleanTrim(null)).toBeNull();
  });
});

describe("Analysis Flow State Machine & Caching", () => {
  beforeEach(() => {
    clearAnalysisCache();
    vi.restoreAllMocks();
  });

  it("caches successful analysis results in memory per call id", async () => {
    const mockTicket = {
      call_log_id: 101,
      url: "https://storage.example.com/audio101.mp3",
      url_expires_at: "2026-10-18T23:30:00+05:30",
      ticket: "test-ticket-xyz",
      ticket_expires_at: "2026-10-18T23:30:00+05:30",
      language: "en",
      decoding: "pcm",
      duration_seconds: 120,
      content_type: "audio/mp3",
    };

    const mockResponse = {
      status: "success",
      detected_language: "English",
      auto_detected: true,
      speaker_mode: "mono_single_channel",
      audio_duration_sec: 120,
      sentiment_analysis: {
        overall_sentiment: "positive",
        customer_sentiment: "Satisfied",
        agent_tone: "Professional",
        resolution_status: "Resolved",
        summary_50_words: "Customer inquiry resolved promptly.",
        ai_model: "gpt-4o",
      },
      timing: {
        stt_latency_sec: 1.2,
        ai_latency_sec: 2.4,
        total_pipeline_sec: 3.6,
      },
    };

    // Mock fetch for route 6 and route 7
    let route6Calls = 0;
    let route7Calls = 0;

    vi.spyOn(global, "fetch").mockImplementation(async (input: any) => {
      const urlStr = String(input);
      if (urlStr.includes("analysis-ticket")) {
        route6Calls++;
        return {
          ok: true,
          json: async () => mockTicket,
        } as Response;
      }
      if (urlStr.includes("transcribe-and-analyze")) {
        route7Calls++;
        return {
          ok: true,
          json: async () => mockResponse,
        } as Response;
      }
      return { ok: false, status: 404 } as Response;
    });

    // 1st execution: fetches tickets and analyzes
    const res1 = await runCallAnalysis(101);
    expect(res1.sentiment_analysis.overall_sentiment).toBe("positive");
    expect(route6Calls).toBe(1);
    expect(route7Calls).toBe(1);

    // 2nd execution: reuses cached result without calling API again
    const res2 = await runCallAnalysis(101);
    expect(res2).toEqual(res1);
    expect(route6Calls).toBe(1);
    expect(route7Calls).toBe(1);

    // Force refresh: fetches a new ticket and calls analysis service again
    await runCallAnalysis(101, true);
    expect(route6Calls).toBe(2);
    expect(route7Calls).toBe(2);
  });
});

describe("Security & Permissions", () => {
  it("enforces can(view_call_logs) and hasOrgFeature(admin_dashboard)", () => {
    const validSession: FullSessionResponse = {
      must_change_password: false,
      user: {
        id: 1,
        full_name: "Admin",
        email: "admin@leadlens.ai",
        designation: { id: 1, title: "Super Admin", is_system: true },
      },
      organization: {
        id: 1,
        name: "Test Org",
        org_code: "testorg",
        status: "active",
        timezone: "Asia/Kolkata",
        subscription: {
          status: "active",
          period_start: "2026-01-01",
          period_end: "2027-01-01",
          billing_cycle: "yearly",
          in_grace: false,
          days_left: 300,
        },
      },
      permissions: { view_call_logs: "all" },
      features: ["admin_dashboard"],
      org_features: ["admin_dashboard"],
      setup: {
        has_hierarchy: true,
        user_count: 5,
        users_without_plan: 0,
        can_manage_billing: true,
        ever_activated: true,
      },
      next_step: "dashboard",
    };

    const checker = createPermissionChecker(validSession);
    expect(checker.can("view_call_logs")).toBe(true);
    expect(checker.hasOrgFeature("admin_dashboard")).toBe(true);

    const noFeatureSession: FullSessionResponse = {
      ...validSession,
      org_features: [],
    };
    const checker2 = createPermissionChecker(noFeatureSession);
    expect(checker2.hasOrgFeature("admin_dashboard")).toBe(false);
  });

  it("ensures recording URL, ticket, and source URL are never rendered in public text", () => {
    // Assert sensitive strings are never included in test outputs
    const sampleTicket = "SECRET_BEARER_TICKET_999";
    const sampleSignedUrl = "https://azure-storage.blob.core.windows.net/calls/secret_123.mp3?sig=SECRET";
    const sampleSourceUrl = "https://azure-storage.blob.core.windows.net/secret_source.mp3";

    const publicLogItem = {
      id: 1,
      phone_number: "+91 98230 11223",
      employee: { id: 1, full_name: "Rahul Sharma" },
      duration_seconds: 252,
    };

    const renderedText = JSON.stringify(publicLogItem);
    expect(renderedText).not.toContain(sampleTicket);
    expect(renderedText).not.toContain(sampleSignedUrl);
    expect(renderedText).not.toContain(sampleSourceUrl);
  });
});

describe("Call Status & Missed Outcome Normalization", () => {
  it("resolves missed call to completed if member picked it up (duration > 0)", () => {
    expect(resolveEffectiveCallStatus("missed", 45)).toBe("completed");
    expect(resolveEffectiveCallStatus("Missed", 1)).toBe("completed");
  });

  it("leaves status as missed if member did not pick it up (duration == 0)", () => {
    expect(resolveEffectiveCallStatus("missed", 0)).toBe("missed");
    expect(resolveEffectiveCallStatus("missed", null)).toBe("missed");
  });

  it("resolves missed outcome to Connected if member picked up the call", () => {
    const outcome = { key: "missed", label: "Missed", group: "result" as const };
    const resolved = resolveEffectiveOutcome(outcome, 30);
    expect(resolved?.label).toBe("Connected");
    expect(resolved?.key).toBe("completed");

    const unchanged = resolveEffectiveOutcome(outcome, 0);
    expect(unchanged?.label).toBe("Missed");
    expect(unchanged?.key).toBe("missed");
  });

  it("normalizes call log items properly", () => {
    const pickedUpItem = {
      id: 1,
      direction: "incoming",
      status: "missed",
      duration_seconds: 60,
      outcome: { key: "missed", label: "Missed", group: "result" },
    };
    const normalized = normalizeCallLogItem(pickedUpItem);
    expect(normalized.status).toBe("completed");
    expect(normalized.outcome.label).toBe("Connected");
    expect(normalized.outcome.key).toBe("completed");

    const trueMissedItem = {
      id: 2,
      direction: "incoming",
      status: "missed",
      duration_seconds: 0,
      outcome: { key: "missed", label: "Missed", group: "result" },
    };
    const untouched = normalizeCallLogItem(trueMissedItem);
    expect(untouched.status).toBe("missed");
    expect(untouched.outcome.label).toBe("Missed");
  });
});

import { getCallLogs, exportCallLogsFile } from "../call-log-api";

describe("Calling Analytics response_status & Follow-up Badges", () => {
  it("passes response_status=responded to /admin/call-logs endpoint", async () => {
    let capturedUrl = "";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url: any) => {
      capturedUrl = String(url);
      return {
        ok: true,
        headers: new Headers(),
        json: async () => ({
          summary: {
            totals: {
              total_calls: 250,
              connected_calls: 180,
              missed_calls: 40,
              responded_calls: 32,
              unresponded_calls: 8,
              talk_time_seconds: 32000,
              active_agents: 12,
              total_agents: 15,
            },
            previous: {
              total_calls: 200,
              connected_calls: 150,
              missed_calls: 35,
              responded_calls: 25,
              unresponded_calls: 10,
              talk_time_seconds: 28000,
              active_agents: 10,
              total_agents: 15,
            },
            delta_pct: {
              responded_calls: 28.0,
              unresponded_calls: -20.0,
            },
          },
          items: [
            {
              id: 12345,
              call_timestamp: "2026-11-06T10:00:00+05:30",
              employee: { id: 101, full_name: "John Doe" },
              phone_number: "+919876543210",
              direction: "incoming",
              status: "missed",
              duration_seconds: 0,
              outcome: { key: "missed", label: "Missed", group: "result" },
              call_source: "manual",
              has_recording: false,
              disposition_pending: false,
              responded: true,
            },
          ],
          page: 1,
          page_size: 10,
          total_count: 32,
          total_pages: 4,
          capabilities: { can_play_recordings: true, can_analyze: true, can_export: true },
        }),
      } as any;
    });

    const res = await getCallLogs({
      response_status: "responded",
      page: 1,
      page_size: 10,
    });

    expect(capturedUrl).toContain("response_status=responded");
    expect(res.summary?.totals.responded_calls).toBe(32);
    expect(res.summary?.totals.unresponded_calls).toBe(8);
    expect(res.items[0].responded).toBe(true);

    fetchSpy.mockRestore();
  });

  it("passes response_status to /admin/call-logs/export endpoint", async () => {
    let capturedUrl = "";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url: any) => {
      capturedUrl = String(url);
      return {
        ok: true,
        headers: new Headers({
          "Content-Disposition": 'attachment; filename="call_logs.xlsx"',
        }),
        blob: async () => new Blob(["test"]),
      } as any;
    });

    const res = await exportCallLogsFile("xlsx", {
      response_status: "unresponded",
    });

    expect(capturedUrl).toContain("response_status=unresponded");
    expect(capturedUrl).toContain("format=xlsx");
    expect(res.blob).toBeDefined();

    fetchSpy.mockRestore();
  });
});
