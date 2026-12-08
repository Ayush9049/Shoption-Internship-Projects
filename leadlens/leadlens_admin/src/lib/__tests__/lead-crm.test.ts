import { describe, it, expect } from "vitest";
import {
  BEHAVIOR_LABEL_MAP,
  STAGE_BEHAVIOR_OPTIONS,
  CRM_ERROR_CODE_MESSAGES,
  getCrmErrorMessage,
  reorderArray,
  formatISTDate,
  formatISTTime,
  formatISTDateTime,
  toISTInputString,
  fromISTInputStringToISO,
  isISTFuture,
} from "../lead-crm-utils";
import { evaluateRouteGuard, createPermissionChecker } from "../guards";
import { FullSessionResponse } from "@/types/api";

describe("CRM Unit Tests: Behavior Label Map", () => {
  it("maps all 4 behaviors to plain-language labels", () => {
    expect(BEHAVIOR_LABEL_MAP.none).toBe("Nothing extra");
    expect(BEHAVIOR_LABEL_MAP.followup).toBe("Follow-up required");
    expect(BEHAVIOR_LABEL_MAP.stop_dialing).toBe("Stop auto-dialing");
    expect(BEHAVIOR_LABEL_MAP.do_not_call).toBe("Do Not Call");
  });

  it("contains 4 comprehensive stage behavior options with descriptions", () => {
    expect(STAGE_BEHAVIOR_OPTIONS.length).toBe(4);
    const values = STAGE_BEHAVIOR_OPTIONS.map((opt) => opt.value);
    expect(values).toContain("none");
    expect(values).toContain("followup");
    expect(values).toContain("stop_dialing");
    expect(values).toContain("do_not_call");
  });
});

describe("CRM Unit Tests: IST Date & Time Formatting (+05:30 fixed offset)", () => {
  it("formats UTC ISO timestamps into fixed IST date (+05:30)", () => {
    // 2026-10-22T04:30:00Z + 05:30 = 2026-10-22 10:00 AM IST
    const isoUtc = "2026-10-22T04:30:00Z";
    expect(formatISTDate(isoUtc)).toBe("22 Oct 2026");
    expect(formatISTTime(isoUtc)).toBe("10:00 AM");
    expect(formatISTDateTime(isoUtc)).toBe("22 Oct 2026 • 10:00 AM");
  });

  it("handles rollover past midnight in UTC to next day in IST", () => {
    // 2026-10-22T20:00:00Z + 05:30 = 2026-10-23 01:30 AM IST
    const isoUtc = "2026-10-22T20:00:00Z";
    expect(formatISTDate(isoUtc)).toBe("23 Oct 2026");
    expect(formatISTTime(isoUtc)).toBe("01:30 AM");
  });

  it("handles null and undefined gracefully", () => {
    expect(formatISTDate(null)).toBe("—");
    expect(formatISTTime(undefined)).toBe("—");
    expect(formatISTDateTime(null)).toBe("—");
  });

  it("converts datetime input string to ISO with +05:30 offset", () => {
    const inputVal = "2026-10-25T14:30";
    const iso = fromISTInputStringToISO(inputVal);
    expect(iso).toBe("2026-10-25T14:30:00+05:30");
  });

  it("validates whether an IST datetime input is in the future", () => {
    // Past date
    expect(isISTFuture("2020-01-01T10:00")).toBe(false);
    // Far future date
    expect(isISTFuture("2035-12-31T23:59")).toBe(true);
  });
});

describe("CRM Unit Tests: Error Code to Message Mapping", () => {
  it("maps all backend error codes to clear, friendly user messages", () => {
    expect(getCrmErrorMessage("STAGE_NAME_EXISTS")).toBe(
      "A stage with this name already exists in your organization."
    );
    expect(getCrmErrorMessage("DEFAULT_STAGE")).toBe(
      "The default stage cannot be archived or removed."
    );
    expect(getCrmErrorMessage("VALIDATION_ERROR")).toBe(
      "Please verify all required fields and try again."
    );
    expect(getCrmErrorMessage("TAG_EXISTS")).toBe(
      "A tag with this name already exists."
    );
    expect(getCrmErrorMessage("TAG_INVALID")).toBe(
      "The tag name is invalid."
    );
    expect(getCrmErrorMessage("TAG_LIMIT_PER_LEAD")).toBe(
      "Maximum tags limit reached for this lead."
    );
    expect(getCrmErrorMessage("TAG_LIMIT_ORG")).toBe(
      "Maximum tag limit reached for your organization."
    );
    expect(getCrmErrorMessage("TAG_ARCHIVED")).toBe(
      "This tag is archived and cannot be applied."
    );
    expect(getCrmErrorMessage("REMARK_REQUIRED")).toBe(
      "A remark is required when selecting this stage."
    );
    expect(getCrmErrorMessage("FOLLOWUP_REQUIRED")).toBe(
      "A future follow-up date and time is required for this stage."
    );
    expect(getCrmErrorMessage("FOLLOWUP_IN_PAST")).toBe(
      "Follow-up time must be in the future (Indian Standard Time)."
    );
    expect(getCrmErrorMessage("STAGE_ARCHIVED")).toBe(
      "This stage is archived and cannot be assigned."
    );
    expect(getCrmErrorMessage("STAGE_LOCKED")).toBe(
      "This stage is locked from assignment."
    );
  });

  it("returns fallback message for unknown error code", () => {
    expect(getCrmErrorMessage("UNKNOWN_CUSTOM_CODE", "Something broke.")).toBe(
      "Something broke."
    );
  });
});

describe("CRM Unit Tests: Drag Reorder Logic", () => {
  it("reorders array items cleanly without mutating input", () => {
    const list = ["Stage A", "Stage B", "Stage C", "Stage D"];
    // Move "Stage A" (index 0) to index 2
    const reordered = reorderArray(list, 0, 2);
    expect(reordered).toEqual(["Stage B", "Stage C", "Stage A", "Stage D"]);
    expect(list).toEqual(["Stage A", "Stage B", "Stage C", "Stage D"]); // immutability verified
  });

  it("moves an item up towards top of list", () => {
    const list = [10, 20, 30, 40];
    // Move 30 (index 2) up to index 1
    const reordered = reorderArray(list, 2, 1);
    expect(reordered).toEqual([10, 30, 20, 40]);
  });
});

describe("CRM Component Logic & Permission Guards", () => {
  const baseSession: FullSessionResponse = {
    must_change_password: false,
    user: {
      id: 1,
      full_name: "Admin User",
      email: "admin@leadlens.ai",
      designation: { id: 1, title: "Super Admin", is_system: true },
    },
    permissions: {},
    features: ["admin_dashboard"],
    org_features: ["admin_dashboard", "auto_dialer"],
    organization: {
      id: 1,
      name: "LeadLens Enterprise",
      org_code: "LL01",
      status: "active",
      timezone: "Asia/Kolkata",
      subscription: {
        status: "active",
        period_start: "2026-10-01",
        period_end: "2026-11-01",
        billing_cycle: "monthly",
        in_grace: false,
        days_left: 25,
      },
    },
    setup: {
      has_hierarchy: true,
      user_count: 5,
      users_without_plan: 0,
      can_manage_billing: true,
      ever_activated: true,
    },
    next_step: "dashboard",
  };

  it("blocks /settings/lead-stages if user lacks can('manage_lead_stages')", () => {
    const sessionNoPerm: FullSessionResponse = {
      ...baseSession,
      permissions: { view_call_logs: "all" },
    };
    const res = evaluateRouteGuard("/settings/lead-stages", "valid-token", sessionNoPerm);
    expect(res.allowed).toBe(false);
    expect(res.redirectUrl).toBe("/no-access");
  });

  it("allows /settings/lead-stages if user has can('manage_lead_stages')", () => {
    const sessionWithPerm: FullSessionResponse = {
      ...baseSession,
      permissions: { manage_lead_stages: "all" },
    };
    const res = evaluateRouteGuard("/settings/lead-stages", "valid-token", sessionWithPerm);
    expect(res.allowed).toBe(true);
  });

  it("blocks /settings/lead-tags if user lacks can('manage_lead_stages')", () => {
    const sessionNoPerm: FullSessionResponse = {
      ...baseSession,
      permissions: { view_call_logs: "all" },
    };
    const res = evaluateRouteGuard("/settings/lead-tags", "valid-token", sessionNoPerm);
    expect(res.allowed).toBe(false);
    expect(res.redirectUrl).toBe("/no-access");
  });

  it("allows /settings/lead-tags if user has can('manage_lead_stages')", () => {
    const sessionWithPerm: FullSessionResponse = {
      ...baseSession,
      permissions: { manage_lead_stages: "all" },
    };
    const res = evaluateRouteGuard("/settings/lead-tags", "valid-token", sessionWithPerm);
    expect(res.allowed).toBe(true);
  });

  it("evaluates permission checker can('manage_leads')", () => {
    const checker1 = createPermissionChecker({
      ...baseSession,
      permissions: { manage_leads: "all" },
    });
    expect(checker1.can("manage_leads")).toBe(true);

    const checker2 = createPermissionChecker({
      ...baseSession,
      permissions: {},
    });
    expect(checker2.can("manage_leads")).toBe(false);
  });
});
