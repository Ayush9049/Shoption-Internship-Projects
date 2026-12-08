import { describe, it, expect, vi } from "vitest";
import {
  formatISTDate,
  formatISTTime,
  formatISTDateTime,
  formatCallDuration,
  formatTalkTimeLarge,
  formatIndianNumber,
  computeDateRange,
  getTodayIST,
  subtractDaysIST,
  getDaysDifference,
  getInitials,
  getAvatarColor,
} from "../date-utils";
import { getSubtreeEmployees } from "../formatters";
import { DashboardEmployee } from "@/types/api";
import {
  getEmployeesDirectory,
  getEmployeeCallLogs,
  getCallRecording,
  exportEmployees,
  exportEmployeeCallLogs,
} from "../employee-api";
import { createPermissionChecker } from "../guards";
import { FullSessionResponse } from "@/types/api";

describe("IST Formatting & Fixed +05:30 Offset", () => {
  it("formats a call at 23:30 IST correctly regardless of system timezone", () => {
    // 2026-10-06T18:00:00Z in UTC is exactly 2026-10-06T23:30:00+05:30 in IST
    const utcIso = "2026-10-06T18:00:00Z";
    expect(formatISTDate(utcIso)).toBe("06 Oct 2026");
    expect(formatISTTime(utcIso)).toBe("11:30 PM");
    expect(formatISTDateTime(utcIso)).toBe("06 Oct 2026 • 11:30 PM");
  });

  it("handles day boundary crossing where UTC date differs from IST date", () => {
    // 2026-10-06T21:00:00Z in UTC is 2026-10-07T02:30:00+05:30 in IST
    const crossMidnightUtc = "2026-10-06T21:00:00Z";
    expect(formatISTDate(crossMidnightUtc)).toBe("07 Oct 2026");
    expect(formatISTTime(crossMidnightUtc)).toBe("02:30 AM");
    expect(formatISTDateTime(crossMidnightUtc)).toBe("07 Oct 2026 • 02:30 AM");
  });

  it("formats ISO string with explicit +05:30 offset correctly", () => {
    const istIso = "2026-10-06T16:17:00+05:30";
    expect(formatISTDate(istIso)).toBe("06 Oct 2026");
    expect(formatISTTime(istIso)).toBe("04:17 PM");
    expect(formatISTDateTime(istIso)).toBe("06 Oct 2026 • 04:17 PM");
  });

  it("returns dash for null or undefined timestamps", () => {
    expect(formatISTDate(null)).toBe("—");
    expect(formatISTTime(null)).toBe("—");
    expect(formatISTDateTime(undefined)).toBe("—");
  });
});

describe("Duration and Number Formatting", () => {
  it("formats call duration mm:ss and hh:mm:ss", () => {
    expect(formatCallDuration(0)).toBe("—");
    expect(formatCallDuration(null)).toBe("—");
    expect(formatCallDuration(69)).toBe("01:09");
    expect(formatCallDuration(200)).toBe("03:20");
    expect(formatCallDuration(3665)).toBe("01:01:05");
  });

  it("formats large talk times with hours and minutes", () => {
    expect(formatTalkTimeLarge(151080)).toBe("41h 58m");
    expect(formatTalkTimeLarge(172)).toBe("2m");
    expect(formatTalkTimeLarge(0)).toBe("0h 0m");
  });

  it("formats numbers using Indian English locale (en-IN)", () => {
    expect(formatIndianNumber(0)).toBe("0");
    expect(formatIndianNumber(1460)).toBe("1,460");
    expect(formatIndianNumber(3384)).toBe("3,384");
    expect(formatIndianNumber(338428)).toBe("3,38,428");
    expect(formatIndianNumber(null)).toBe("0");
  });

  it("generates stable initials and avatar colors", () => {
    expect(getInitials("Akash Madan Sapkal")).toBe("AS");
    expect(getInitials("Sarika")).toBe("SA");
    expect(getInitials("")).toBe("—");

    const color1 = getAvatarColor("Akash Madan Sapkal");
    const color2 = getAvatarColor("Akash Madan Sapkal");
    expect(color1).toEqual(color2); // Deterministic
  });
});

describe("Date Range Helpers & Presets", () => {
  it("computes presets correctly with 30d as default", () => {
    const today = getTodayIST();
    const range30d = computeDateRange("30d");
    expect(range30d.preset).toBe("30d");
    expect(range30d.to).toBe(today);
    expect(getDaysDifference(range30d.from, range30d.to)).toBe(30);

    const range7d = computeDateRange("7d");
    expect(range7d.preset).toBe("7d");
    expect(getDaysDifference(range7d.from, range7d.to)).toBe(7);

    const rangeToday = computeDateRange("today");
    expect(rangeToday.from).toBe(today);
    expect(rangeToday.to).toBe(today);

    const rangeYesterday = computeDateRange("yesterday");
    expect(rangeYesterday.from).toBe(subtractDaysIST(today, 1));
    expect(rangeYesterday.to).toBe(subtractDaysIST(today, 1));
  });

  it("caps custom range at 366 days and prevents ranges over 1 year", () => {
    const today = getTodayIST();
    const farPast = subtractDaysIST(today, 400); // 400 days
    const range = computeDateRange("custom", farPast, today);
    const diff = getDaysDifference(range.from, range.to);
    expect(diff).toBeLessThanOrEqual(366);
  });

  it("defaults to 30d if invalid preset is passed ('all' is not allowed)", () => {
    const rangeAll = computeDateRange("all" as any);
    expect(rangeAll.preset).toBe("30d");
  });
});

describe("Manager to Subtree Filter Mapping", () => {
  const employees: DashboardEmployee[] = [
    { id: 1, full_name: "CEO", designation_id: 1, designation_title: "CEO", reports_to_user_id: null },
    { id: 2, full_name: "Manager A", designation_id: 2, designation_title: "Manager", reports_to_user_id: 1 },
    { id: 3, full_name: "Agent A1", designation_id: 3, designation_title: "Agent", reports_to_user_id: 2 },
    { id: 4, full_name: "Agent A2", designation_id: 3, designation_title: "Agent", reports_to_user_id: 2 },
    { id: 5, full_name: "Manager B", designation_id: 2, designation_title: "Manager", reports_to_user_id: 1 },
    { id: 6, full_name: "Agent B1", designation_id: 3, designation_title: "Agent", reports_to_user_id: 5 },
  ];

  it("narrows employee list to manager subtree", () => {
    const subtreeA = getSubtreeEmployees(employees, 2);
    expect(subtreeA.map((e) => e.id)).toEqual([3, 4]);

    const subtreeB = getSubtreeEmployees(employees, 5);
    expect(subtreeB.map((e) => e.id)).toEqual([6]);

    const subtreeCEO = getSubtreeEmployees(employees, 1);
    expect(subtreeCEO.map((e) => e.id).sort()).toEqual([2, 3, 4, 5, 6]);

    const all = getSubtreeEmployees(employees, null);
    expect(all.length).toBe(employees.length);
  });
});

describe("Delta Color Inversion for Missed Calls", () => {
  function getDeltaColor(delta: number, isInverted: boolean) {
    const isPositive = delta > 0;
    if (isInverted) {
      // Increase in missed calls is BAD (red)
      return isPositive ? "text-red-400" : "text-emerald-400";
    }
    // Normal: increase is GOOD (green)
    return isPositive ? "text-emerald-400" : "text-red-400";
  }

  it("inverts color for missed calls: +4.4% is red, -5% is green", () => {
    expect(getDeltaColor(4.4, true)).toBe("text-red-400");
    expect(getDeltaColor(-5.0, true)).toBe("text-emerald-400");

    // For total calls or answered calls:
    expect(getDeltaColor(8.4, false)).toBe("text-emerald-400");
    expect(getDeltaColor(-3.0, false)).toBe("text-red-400");
  });
});

describe("Permission-Based Rules & Role Constraints", () => {
  const baseSession: FullSessionResponse = {
    must_change_password: false,
    user: { id: 1, full_name: "Admin", email: "admin@test.com", designation: { id: 1, title: "Admin", is_system: true } },
    permissions: {},
    features: [],
    org_features: [],
    organization: {
      id: 1,
      name: "Test Org",
      org_code: "ORG01",
      status: "active",
      timezone: "Asia/Kolkata",
      subscription: { status: "active", period_start: "", period_end: "", billing_cycle: "", in_grace: false, days_left: 30 },
    },
    setup: { has_hierarchy: true, user_count: 10, users_without_plan: 0, can_manage_billing: true, ever_activated: true },
    next_step: "dashboard",
  };

  it("allows directory when user has manage_users OR view_call_logs", () => {
    const sessionCallViewer = {
      ...baseSession,
      permissions: { view_call_logs: "all" as const },
    };
    const checker = createPermissionChecker(sessionCallViewer);
    const canView = checker.can("manage_users") || checker.can("view_call_logs");
    expect(canView).toBe(true);
    expect(checker.can("manage_users")).toBe(false);
  });

  it("requires play_recordings AND hasOrgFeature('call_recording') for playback", () => {
    // Has permission but org lacks feature
    const sessionNoFeature = {
      ...baseSession,
      permissions: { play_recordings: "all" as const },
      org_features: ["admin_dashboard"],
    };
    const checker1 = createPermissionChecker(sessionNoFeature);
    const canPlay1 = checker1.can("play_recordings") && checker1.hasOrgFeature("call_recording");
    expect(canPlay1).toBe(false);

    // Has both
    const sessionComplete = {
      ...baseSession,
      permissions: { play_recordings: "all" as const },
      org_features: ["call_recording"],
    };
    const checker2 = createPermissionChecker(sessionComplete);
    const canPlay2 = checker2.can("play_recordings") && checker2.hasOrgFeature("call_recording");
    expect(canPlay2).toBe(true);
  });

  it("requires export_reports permission for exports", () => {
    const sessionNoExport = {
      ...baseSession,
      permissions: { view_call_logs: "all" as const },
    };
    const checker = createPermissionChecker(sessionNoExport);
    expect(checker.can("export_reports")).toBe(false);
  });
});

describe("Call History Filter Mapping & Summary Logic", () => {
  it("maps All Calls dropdown to direction and call_source", () => {
    function mapCallFilter(val: string) {
      if (val === "outgoing") return { direction: "outgoing", call_source: "" };
      if (val === "incoming") return { direction: "incoming", call_source: "" };
      if (val === "auto_dialer") return { direction: "", call_source: "auto_dialer" };
      if (val === "manual") return { direction: "", call_source: "manual" };
      return { direction: "", call_source: "" };
    }

    expect(mapCallFilter("outgoing")).toEqual({ direction: "outgoing", call_source: "" });
    expect(mapCallFilter("incoming")).toEqual({ direction: "incoming", call_source: "" });
    expect(mapCallFilter("auto_dialer")).toEqual({ direction: "", call_source: "auto_dialer" });
    expect(mapCallFilter("manual")).toEqual({ direction: "", call_source: "manual" });
    expect(mapCallFilter("all")).toEqual({ direction: "", call_source: "" });
  });

  it("requests summary on page 1 and omits on subsequent pages", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url: any) => {
      const urlStr = String(url);
      const hasSummary = urlStr.includes("include_summary=true");
      return {
        ok: true,
        headers: new Headers(),
        json: async () => ({
          range: { from: "2026-09-06", to: "2026-10-06" },
          summary: hasSummary
            ? {
                total: 3384,
                answered: 1460,
                missed: 955,
                dropped: 312,
                not_responded: 657,
                failed: 124,
                pct_of_total: {
                  answered: 43.1,
                  missed: 28.2,
                  dropped: 9.2,
                  not_responded: 19.4,
                  failed: 3.7,
                },
              }
            : undefined,
          items: [],
          page: hasSummary ? 1 : 2,
          page_size: 10,
          total_count: 3384,
          total_pages: 339,
        }),
      } as any;
    });

    // Page 1 with include_summary = true
    const page1 = await getEmployeeCallLogs(101, { page: 1, include_summary: true });
    expect(page1.summary).toBeDefined();
    expect(page1.summary?.total).toBe(3384);

    // Page 2 without include_summary
    const page2 = await getEmployeeCallLogs(101, { page: 2, include_summary: false });
    expect(page2.summary).toBeUndefined();

    fetchSpy.mockRestore();
  });
});

describe("Recording API & Download", () => {
  it("fetches recording stream URL and supports download=true", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url: any) => {
      return {
        ok: true,
        headers: new Headers(),
        json: async () => ({
          call_log_id: 9001,
          url: "https://shoptioncdnsa.blob.core.windows.net/call-recordings/REC_054b197276.mp3",
          expires_at: "2026-10-06T17:17:00+05:30",
          content_type: "audio/mpeg",
          duration_seconds: 200,
          employee: { id: 101, full_name: "Akash Madan Sapkal" },
        }),
      } as any;
    });

    const streamRes = await getCallRecording(9001, false);
    expect(streamRes.call_log_id).toBe(9001);
    expect(streamRes.url).toContain("REC_");
    expect(streamRes.content_type).toBe("audio/mpeg");

    const downloadRes = await getCallRecording(9001, true);
    expect(downloadRes.url).toBeDefined();

    fetchSpy.mockRestore();
  });
});

describe("Employee Call Logs Responded & Unresponded Filter", () => {
  it("passes response_status=responded query parameter to API", async () => {
    let capturedUrl = "";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url: any) => {
      capturedUrl = String(url);
      return {
        ok: true,
        headers: new Headers(),
        json: async () => ({
          summary: {
            total: 120,
            answered: 95,
            missed: 20,
            dropped: 3,
            not_responded: 4,
            failed: 2,
            responded_calls: 16,
            unresponded_calls: 4,
            pct_of_total: {
              answered: 79.17,
              missed: 16.67,
              dropped: 2.5,
              not_responded: 3.33,
              failed: 1.67,
              responded: 80.0,
              unresponded: 20.0,
            },
          },
          items: [
            {
              id: 9008,
              call_timestamp: "2026-11-06T10:15:30+05:30",
              phone_number: "+919811223344",
              contact_name: "Aman Verma",
              direction: "incoming",
              status: "missed",
              duration_seconds: 0,
              call_source: "manual",
              has_recording: false,
              responded: true,
            },
          ],
          page: 1,
          page_size: 10,
          total_count: 16,
          total_pages: 2,
        }),
      } as any;
    });

    const res = await getEmployeeCallLogs(101, {
      response_status: "responded",
      page: 1,
      page_size: 10,
    });

    expect(capturedUrl).toContain("response_status=responded");
    expect(res.summary?.responded_calls).toBe(16);
    expect(res.summary?.pct_of_total.responded).toBe(80.0);
    expect(res.items[0].responded).toBe(true);

    fetchSpy.mockRestore();
  });

  it("passes response_status=unresponded query parameter to API", async () => {
    let capturedUrl = "";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url: any) => {
      capturedUrl = String(url);
      return {
        ok: true,
        headers: new Headers(),
        json: async () => ({
          summary: {
            total: 120,
            answered: 95,
            missed: 20,
            dropped: 3,
            not_responded: 4,
            failed: 2,
            responded_calls: 16,
            unresponded_calls: 4,
            pct_of_total: {
              answered: 79.17,
              missed: 16.67,
              dropped: 2.5,
              not_responded: 3.33,
              failed: 1.67,
              responded: 80.0,
              unresponded: 20.0,
            },
          },
          items: [
            {
              id: 882,
              call_timestamp: "2026-11-06T09:40:12+05:30",
              phone_number: "+919811223344",
              contact_name: "Aman Verma",
              direction: "incoming",
              status: "missed",
              duration_seconds: 0,
              call_source: "manual",
              has_recording: false,
              responded: false,
            },
          ],
          page: 1,
          page_size: 10,
          total_count: 4,
          total_pages: 1,
        }),
      } as any;
    });

    const res = await getEmployeeCallLogs(101, {
      response_status: "unresponded",
      page: 1,
      page_size: 10,
    });

    expect(capturedUrl).toContain("response_status=unresponded");
    expect(res.summary?.unresponded_calls).toBe(4);
    expect(res.summary?.pct_of_total.unresponded).toBe(20.0);
    expect(res.items[0].responded).toBe(false);

    fetchSpy.mockRestore();
  });

  it("preserves and normalizes responded field on call log items from API", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      return {
        ok: true,
        headers: new Headers(),
        json: async () => ({
          summary: {
            total: 2,
            responded_calls: 1,
            unresponded_calls: 1,
            pct_of_total: { responded: 50.0, unresponded: 50.0 },
          },
          items: [
            {
              id: 9008,
              call_timestamp: "2026-11-06T10:15:30+05:30",
              phone_number: "+919811223344",
              contact_name: "Aman Verma",
              direction: "incoming",
              status: "missed",
              duration_seconds: 0,
              call_source: "manual",
              has_recording: false,
              responded: true,
            },
            {
              id: 882,
              call_timestamp: "2026-11-06T09:40:12+05:30",
              phone_number: "+919811223355",
              contact_name: "Neha Sharma",
              direction: "incoming",
              status: "missed",
              duration_seconds: 0,
              call_source: "manual",
              has_recording: false,
              responded: false,
            },
          ],
          page: 1,
          page_size: 10,
          total_count: 2,
          total_pages: 1,
        }),
      } as any;
    });

    const res = await getEmployeeCallLogs(101, { page: 1 });
    expect(res.items).toHaveLength(2);
    expect(res.items[0].responded).toBe(true);
    expect(res.items[1].responded).toBe(false);

    fetchSpy.mockRestore();
  });
});
