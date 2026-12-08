import { describe, it, expect } from "vitest";
import { evaluateRouteGuard, getNextStepPath, createPermissionChecker } from "../guards";
import { FullSessionResponse } from "@/types/api";

const mockFullSession: FullSessionResponse = {
  must_change_password: false,
  user: {
    id: 1,
    full_name: "Test User",
    email: "test@leadlens.ai",
    designation: { id: 1, title: "Super Admin", is_system: true },
  },
  permissions: {
    view_call_logs: "all",
    manage_designations: "all",
  },
  features: ["admin_dashboard"],
  org_features: ["admin_dashboard"],
  organization: {
    id: 101,
    name: "Test Org",
    org_code: "TEST01",
    status: "active",
    timezone: "Asia/Kolkata",
    subscription: {
      status: "active",
      period_start: "2026-10-01",
      period_end: "2026-11-01",
      billing_cycle: "monthly",
      in_grace: false,
      days_left: 20,
    },
  },
  setup: {
    has_hierarchy: true,
    user_count: 10,
    users_without_plan: 0,
    can_manage_billing: true,
    ever_activated: true,
  },
  next_step: "dashboard",
};

describe("Route Guard Decision Table", () => {
  it("redirects to /login when token is missing", () => {
    const res = evaluateRouteGuard("/dashboard", null, null);
    expect(res.allowed).toBe(false);
    expect(res.redirectUrl).toContain("/login");
  });

  it("redirects to /change-password when must_change_password is true", () => {
    const sessionMustChange: FullSessionResponse = {
      ...mockFullSession,
      must_change_password: true,
      next_step: "change_password",
    };
    const res = evaluateRouteGuard("/dashboard", "valid-token", sessionMustChange);
    expect(res.allowed).toBe(false);
    expect(res.redirectUrl).toBe("/change-password");
  });

  it("allows setup pages even if subscription is unpaid", () => {
    const sessionUnpaid: FullSessionResponse = {
      ...mockFullSession,
      organization: {
        ...mockFullSession.organization,
        subscription: { ...mockFullSession.organization.subscription, status: "unpaid" },
      },
    };

    const setupRes = evaluateRouteGuard("/setup", "valid-token", sessionUnpaid);
    expect(setupRes.allowed).toBe(true);

    const paidRes = evaluateRouteGuard("/dashboard", "valid-token", sessionUnpaid);
    expect(paidRes.allowed).toBe(false);
    expect(paidRes.redirectUrl).toBe("/getting-started");
  });

  it("correctly maps next_step to path", () => {
    expect(getNextStepPath("change_password")).toBe("/change-password");
    expect(getNextStepPath("create_hierarchy")).toBe("/getting-started");
    expect(getNextStepPath("dashboard")).toBe("/dashboard");
    expect(getNextStepPath("contact_admin")).toBe("/inactive");
    expect(getNextStepPath("no_access")).toBe("/no-access");
  });
});

describe("Permission Checker", () => {
  it("evaluates can() and hasOrgFeature() correctly", () => {
    const checker = createPermissionChecker(mockFullSession);
    expect(checker.can("view_call_logs")).toBe(true);
    expect(checker.can("non_existent_perm")).toBe(false);
    expect(checker.hasOrgFeature("admin_dashboard")).toBe(true);
    expect(checker.hasOrgFeature("unknown_feature")).toBe(false);
  });
});
