import { FullSessionResponse, PermissionScope, NextStep } from "@/types/api";

export interface PermissionChecker {
  can: (key: string) => boolean;
  scopeOf: (key: string) => PermissionScope | null;
  hasOrgFeature: (key: string) => boolean;
  nextStep: NextStep | null;
  canManageBilling: boolean;
  isInGrace: boolean;
  daysLeft: number;
  isSuperAdmin: boolean;
  currentUserId: number | null;
}

export function createPermissionChecker(session: FullSessionResponse | null): PermissionChecker {
  return {
    can: (key: string): boolean => {
      if (!session || session.must_change_password) return false;
      return Boolean(session.permissions && session.permissions[key]);
    },
    scopeOf: (key: string): PermissionScope | null => {
      if (!session || session.must_change_password) return null;
      return session.permissions ? session.permissions[key] || null : null;
    },
    hasOrgFeature: (key: string): boolean => {
      if (!session) return false;
      return session.org_features ? session.org_features.includes(key) : false;
    },
    nextStep: session ? session.next_step : null,
    canManageBilling: session ? Boolean(session.setup?.can_manage_billing) : false,
    isInGrace: session ? Boolean(session.organization?.subscription?.in_grace) : false,
    daysLeft: session ? session.organization?.subscription?.days_left ?? 0 : 0,
    isSuperAdmin: session
      ? Boolean(
          session.user?.designation?.title?.toLowerCase().includes("super admin") ||
          (session.user as any)?.role?.toLowerCase() === "super_admin"
        )
      : false,
    currentUserId: session?.user?.id ?? null,
  };
}

export interface RouteGuardResult {
  allowed: boolean;
  redirectUrl?: string;
  noAccessReason?: string;
}

export function evaluateRouteGuard(
  pathname: string,
  token: string | null,
  session: FullSessionResponse | null
): RouteGuardResult {
  // 1. No token -> /login
  if (!token) {
    if (
      pathname === "/login" ||
      pathname === "/change-password" ||
      pathname === "/verify-otp"
    ) {
      return { allowed: true };
    }
    const returnUrl = encodeURIComponent(pathname);
    return { allowed: false, redirectUrl: `/login?returnUrl=${returnUrl}` };
  }

  // Allow login page if already has token but wants to re-login
  if (pathname === "/login") {
    return { allowed: false, redirectUrl: getNextStepPath(session?.next_step || "dashboard") };
  }

  // 2. Loading state handled by caller
  if (!session) {
    return { allowed: true };
  }

  // 3. must_change_password -> only /change-password
  if (session.must_change_password) {
    if (pathname === "/change-password") return { allowed: true };
    return { allowed: false, redirectUrl: "/change-password" };
  }
  if (pathname === "/change-password") {
    return { allowed: true };
  }

  // 4. Console & Setup pages are always open once logged in
  const isSetupRoute =
    pathname === "/setup" ||
    pathname.startsWith("/billing") ||
    pathname === "/designations" ||
    pathname === "/add-designation" ||
    pathname === "/employees" ||
    pathname === "/add-user" ||
    pathname === "/plans" ||
    pathname === "/teams" ||
    pathname === "/active-plans" ||
    pathname === "/tree-view" ||
    pathname === "/permissions" ||
    pathname === "/organization-profile" ||
    pathname === "/getting-started" ||
    pathname === "/overview" ||
    pathname === "/onboarding";

  const isPaidActive = session.organization?.subscription?.status === "active";

  if (!isPaidActive && !isSetupRoute && pathname !== "/inactive" && pathname !== "/no-access") {
    if (session.setup?.can_manage_billing) {
      return { allowed: false, redirectUrl: "/getting-started" };
    } else {
      return { allowed: false, redirectUrl: "/inactive" };
    }
  }

  // 5. Per-page permission checks
  const checker = createPermissionChecker(session);

  if (pathname === "/dashboard") {
    const hasAccess = checker.can("view_call_logs") && checker.hasOrgFeature("admin_dashboard");
    if (!hasAccess) return { allowed: false, redirectUrl: "/no-access", noAccessReason: "Dashboard permission missing" };
  }

  if (pathname.startsWith("/calling-analytics")) {
    const hasAccess = checker.can("view_call_logs") && checker.hasOrgFeature("admin_dashboard");
    if (!hasAccess) return { allowed: false, redirectUrl: "/no-access", noAccessReason: "Call Log permission missing" };
  }

  if (pathname.startsWith("/leads")) {
    const hasAccess = (checker.can("view_leads") || checker.can("manage_leads")) && checker.hasOrgFeature("auto_dialer");
    if (!hasAccess) return { allowed: false, redirectUrl: "/no-access", noAccessReason: "Leads permission missing" };
  }

  if (pathname.startsWith("/designations")) {
    const hasAccess = checker.can("manage_designations");
    if (!hasAccess) return { allowed: false, redirectUrl: "/no-access", noAccessReason: "Designations permission missing" };
  }

  if (pathname.startsWith("/employees")) {
    const hasAccess =
      checker.can("manage_users") ||
      checker.can("view_call_logs") ||
      checker.can("manage_designations") ||
      checker.can("update_user_details") ||
      checker.can("change_user_password");
    if (!hasAccess) return { allowed: false, redirectUrl: "/no-access", noAccessReason: "Employee management permission missing" };
  }

  if (pathname.startsWith("/settings/lead-stages") || pathname.startsWith("/settings/lead-tags")) {
    const hasAccess = checker.can("manage_lead_stages");
    if (!hasAccess) return { allowed: false, redirectUrl: "/no-access", noAccessReason: "Lead stages management permission missing" };
  }

  return { allowed: true };
}

export function getNextStepPath(nextStep: NextStep): string {
  switch (nextStep) {
    case "change_password":
      return "/change-password";
    case "create_hierarchy":
    case "onboard_users":
    case "assign_plans":
    case "payment":
    case "renew":
      return "/getting-started";
    case "dashboard":
      return "/dashboard";
    case "employees":
      return "/add-user";
    case "contact_admin":
      return "/inactive";
    case "no_access":
      return "/no-access";
    default:
      return "/dashboard";
  }
}
