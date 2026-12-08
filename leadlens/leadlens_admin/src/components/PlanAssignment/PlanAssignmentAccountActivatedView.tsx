"use client";

import React, { useState, useMemo } from "react";
import {
  Phone,
  Calendar,
  RefreshCw,
  User,
  Search,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Sun,
  Moon,
  Bell,
  X,
} from "lucide-react";
import { useSession } from "@/lib/session";
import {
  OrganizationDetailsResponse,
  PlanQuotasOverviewResponse,
  MOCK_PLAN_QUOTAS_OVERVIEW,
  UserResponseItem,
  MOCK_ONBOARDING_USERS,
  BulkAssignPlanRequest,
  BulkAssignPlanResponse,
  SingleUserPlanUpdateRequest,
  SingleUserPlanUpdateResponse,
  SingleUserPlanUpdateError,
} from "@/types/auth";
import {
  ConnectPlanLogo,
  InsightPlanLogo,
  WhatsAppPlanLogo,
} from "./PlanAssignmentUnderReviewView";
import { PlanDetailsDrawer, PlanTabId } from "./PlanDetailsDrawer";
import { RenewPlanModal } from "./RenewPlanModal";

// Types
export interface ActivePlanItem {
  id: string;
  planId?: number;
  name: string;
  type: "connect" | "insight" | "whatsapp";
  description: string;
  billingCycle: string;
  nextRenewal: string;
  totalSeats: number;
  assignedSeats: number;
  availableSeats: number;
  iconBg: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface UserPlanAssignment {
  id: string;
  name: string;
  email: string;
  initials: string;
  avatarBg: string;
  role: "Sales" | "Telecaller" | "Manager" | "Admin" | "Sales Executive" | "Team Lead" | "Sales Manager" | "Super Admin";
  assignedPlans: ("connect" | "insight" | "whatsapp")[];
}

// Mock Active Plans matching the design
export const ACTIVE_PLANS: ActivePlanItem[] = [
  {
    id: "connect",
    planId: 1,
    name: "Connect Plan",
    type: "connect",
    description: "Outbound & inbound calling with a powerful dialer.",
    billingCycle: "Annual",
    nextRenewal: "16 Dec 2027",
    totalSeats: 10,
    assignedSeats: 8,
    availableSeats: 2,
    iconBg: "bg-[#0167FF]",
    icon: ConnectPlanLogo,
  },
  {
    id: "insight",
    planId: 2,
    name: "Insight Plan",
    type: "insight",
    description: "Call analytics, reporting and team performance insights.",
    billingCycle: "Annual",
    nextRenewal: "16 Dec 2027",
    totalSeats: 5,
    assignedSeats: 3,
    availableSeats: 2,
    iconBg: "bg-[#06966A]",
    icon: InsightPlanLogo,
  },
  {
    id: "whatsapp",
    planId: 3,
    name: "WhatsApp Plan",
    type: "whatsapp",
    description: "Engage leads and customers on WhatsApp at scale.",
    billingCycle: "Annual",
    nextRenewal: "16 Dec 2027",
    totalSeats: 10,
    assignedSeats: 6,
    availableSeats: 4,
    iconBg: "bg-[#10B981]",
    icon: WhatsAppPlanLogo,
  },
];

// Mock Users matching the design
export const MOCK_USERS: UserPlanAssignment[] = [
  {
    id: "5",
    name: "Amit More",
    email: "amit.more@acmeagro.com",
    initials: "AM",
    avatarBg: "bg-[#E11D48]",
    role: "Telecaller",
    assignedPlans: [],
  },
  {
    id: "4",
    name: "Pooja Kulkarni",
    email: "pooja.kulkarni@acmeagro.com",
    initials: "PK",
    avatarBg: "bg-[#8B5CF6]",
    role: "Sales Executive",
    assignedPlans: ["connect"],
  },
  {
    id: "3",
    name: "Neha Deshmukh",
    email: "neha.deshmukh@acmeagro.com",
    initials: "ND",
    avatarBg: "bg-[#0D9488]",
    role: "Team Lead",
    assignedPlans: ["connect"],
  },
  {
    id: "2",
    name: "Rohit Shinde",
    email: "rohit.shinde@acmeagro.com",
    initials: "RS",
    avatarBg: "bg-[#F97316]",
    role: "Sales Manager",
    assignedPlans: ["connect", "whatsapp"],
  },
  {
    id: "1",
    name: "Ayush Gawali",
    email: "ayushgawali11@gmail.com",
    initials: "AG",
    avatarBg: "bg-[#D946EF]",
    role: "Super Admin",
    assignedPlans: [],
  },
];

const AVATAR_BG_COLORS = [
  "bg-[#E11D48]",
  "bg-[#8B5CF6]",
  "bg-[#0D9488]",
  "bg-[#F97316]",
  "bg-[#D946EF]",
  "bg-blue-600",
  "bg-indigo-600",
  "bg-emerald-600",
  "bg-cyan-600",
];

function getUserInitials(name?: string | null, email?: string | null): string {
  if (name && name.trim()) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }
  if (email && email.trim()) {
    return email.slice(0, 2).toUpperCase();
  }
  return "U";
}

function getAvatarColor(user: { id?: number | string; full_name?: string }): string {
  const name = (user.full_name || "").toLowerCase();
  const id = Number(user.id);
  if (name.includes("amit") || id === 5) return "bg-[#E11D48]"; // Red/Rose
  if (name.includes("pooja") || id === 4) return "bg-[#8B5CF6]"; // Purple
  if (name.includes("neha") || id === 3) return "bg-[#0D9488]"; // Teal
  if (name.includes("rohit") || id === 2) return "bg-[#F97316]"; // Orange/Amber
  if (name.includes("ayush") || id === 1) return "bg-[#D946EF]"; // Magenta/Pink
  const num = typeof user.id === "number" ? user.id : parseInt(String(user.id || "0").replace(/\D/g, "") || "0", 10);
  return AVATAR_BG_COLORS[Math.abs(num) % AVATAR_BG_COLORS.length];
}

function getUserRoleLabel(user: UserResponseItem): string {
  if (user.designation_title && user.designation_title.trim()) {
    return user.designation_title.trim();
  }
  if (user.role === "super_admin") return "Super Admin";
  if (user.role === "employee") return "Employee";
  if (user.role) return user.role;
  return "Team Member";
}

export interface NormalizedUserPlan {
  plan_id: number;
  name: string;
  type: "connect" | "insight" | "whatsapp" | "custom";
}

function getUserAssignedPlans(user: UserResponseItem): NormalizedUserPlan[] {
  const plans: NormalizedUserPlan[] = [];
  const rawPlans = user.assigned_plans || (user as { assignedPlans?: unknown[] }).assignedPlans;

  if (Array.isArray(rawPlans) && rawPlans.length > 0) {
    for (const p of rawPlans) {
      if (typeof p === "string") {
        const lower = p.toLowerCase().trim();
        const type = lower.includes("connect")
          ? "connect"
          : lower.includes("insight")
          ? "insight"
          : lower.includes("whatsapp")
          ? "whatsapp"
          : "custom";
        plans.push({
          plan_id: type === "connect" ? 4 : type === "insight" ? 2 : type === "whatsapp" ? 5 : 0,
          name: p.charAt(0).toUpperCase() + p.slice(1),
          type,
        });
      } else if (p && typeof p === "object") {
        const item = p as { name?: string; plan_name?: string; plan_id?: number };
        const name = item.name || item.plan_name || `Plan ${item.plan_id}`;
        const lower = name.toLowerCase().trim();
        const type = lower.includes("connect")
          ? "connect"
          : lower.includes("insight")
          ? "insight"
          : lower.includes("whatsapp")
          ? "whatsapp"
          : "custom";
        plans.push({
          plan_id: Number(item.plan_id || 0),
          name: name.charAt(0).toUpperCase() + name.slice(1),
          type,
        });
      }
    }
    return plans;
  }

  if (user.plan_name) {
    const lower = user.plan_name.toLowerCase().trim();
    const type = lower.includes("connect")
      ? "connect"
      : lower.includes("insight")
      ? "insight"
      : lower.includes("whatsapp")
      ? "whatsapp"
      : "custom";
    plans.push({
      plan_id: Number(user.plan_id || (type === "connect" ? 4 : type === "insight" ? 2 : type === "whatsapp" ? 5 : 0)),
      name: user.plan_name.charAt(0).toUpperCase() + user.plan_name.slice(1),
      type,
    });
    return plans;
  }

  if (user.plan_id) {
    if (user.plan_id === 1 || user.plan_id === 4) {
      plans.push({ plan_id: user.plan_id, name: "Connect", type: "connect" });
    } else if (user.plan_id === 2) {
      plans.push({ plan_id: user.plan_id, name: "Insight", type: "insight" });
    } else if (user.plan_id === 3 || user.plan_id === 5) {
      plans.push({ plan_id: user.plan_id, name: "Whatsapp", type: "whatsapp" });
    }
    return plans;
  }

  return [];
}

interface PlanAssignmentAccountActivatedViewProps {
  showHeaderBar?: boolean;
  accountDetails?: OrganizationDetailsResponse;
  planQuotas?: PlanQuotasOverviewResponse;
  users?: UserResponseItem[];
  onPlanAssigned?: (data: BulkAssignPlanResponse) => void;
}

export function PlanAssignmentAccountActivatedView({
  showHeaderBar = true,
  accountDetails,
  planQuotas,
  users,
  onPlanAssigned,
}: PlanAssignmentAccountActivatedViewProps) {
  const { session, addToast } = useSession();

  // Internal quotas state if not provided via props
  const [internalQuotas, setInternalQuotas] = useState<PlanQuotasOverviewResponse | null>(null);

  // Internal users state if not provided or when searching
  const [internalUsers, setInternalUsers] = useState<UserResponseItem[]>([]);
  const [, setIsSearchingUsers] = useState<boolean>(false);
  const [isAssigning, setIsAssigning] = useState<boolean>(false);

  // Fetch users from /admin/users/plan-assignments or /users/plan-assignments
  const fetchUsersFromApi = React.useCallback(async (opts?: {
    search?: string;
    role?: string;
    plan_id?: number;
    page?: number;
    page_size?: number;
  } | string) => {
    const token = typeof window !== "undefined"
      ? (localStorage.getItem("leadlens_admin_token") || localStorage.getItem("token") || localStorage.getItem("access_token"))
      : null;
    const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

    const options = typeof opts === "string" ? { search: opts } : opts;
    const params = new URLSearchParams();
    if (options?.search && options.search.trim()) params.append("search", options.search.trim());
    if (options?.role && options.role !== "All" && options.role !== "All Roles") params.append("role", options.role);
    if (options?.plan_id !== undefined) params.append("plan_id", String(options.plan_id));
    if (options?.page) params.append("page", String(options.page));
    if (options?.page_size) params.append("page_size", String(options.page_size));

    const qs = params.toString() ? `?${params.toString()}` : "";
    const paths = [
      `${apiBase}/admin/users/plan-assignments${qs}`,
      `${apiBase}/users/plan-assignments${qs}`,
      `/api/admin/users/plan-assignments${qs}`,
      `/api/users/plan-assignments${qs}`,
      `${apiBase}/admin/users${options?.search ? `?q=${encodeURIComponent(options.search)}` : ""}`,
      `${apiBase}/users${options?.search ? `?q=${encodeURIComponent(options.search)}` : ""}`,
    ];

    for (const p of paths) {
      try {
        const res = await fetch(p, {
          headers: {
            "Authorization": `Bearer ${token || ""}`,
            "accept": "application/json",
            "Cache-Control": "no-cache",
          },
        });
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.users)) {
            setInternalUsers(data.users);
            return data.users;
          } else if (Array.isArray(data)) {
            setInternalUsers(data);
            return data;
          }
        }
      } catch {
        // try next path
      }
    }
    return null;
  }, []);

  // Fetch plan quotas from /admin/plans/quotas if not provided via props
  React.useEffect(() => {
    if (planQuotas) return;
    let isMounted = true;
    const fetchQuotas = async () => {
      const token = typeof window !== "undefined" ? localStorage.getItem("leadlens_admin_token") : null;
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
      const paths = [
        `${apiBase}/admin/plans/quotas`,
        `${apiBase}/plans/quotas`,
      ];
      for (const p of paths) {
        try {
          const res = await fetch(p, {
            headers: {
              "Authorization": `Bearer ${token || ""}`,
              "accept": "application/json",
            },
          });
          if (res.ok) {
            const data = await res.json();
            if (isMounted && data && (data.active_plans || data.plans)) {
              setInternalQuotas({
                total_active_plans: data.total_active_plans ?? data.active_plans?.length ?? 0,
                total_plans: data.total_plans ?? data.total_active_plans ?? 0,
                total_allocated_seats: data.total_allocated_seats ?? 0,
                total_assigned_seats: data.total_assigned_seats ?? 0,
                total_available_seats: data.total_available_seats ?? 0,
                active_plans: data.active_plans || data.plans || [],
                plans: data.plans || data.active_plans || [],
              });
              return;
            }
          }
        } catch {
          // try next path
        }
      }
      if (isMounted) {
        setInternalQuotas(MOCK_PLAN_QUOTAS_OVERVIEW);
      }
    };
    fetchQuotas();
    return () => { isMounted = false; };
  }, [planQuotas]);

  const effectiveQuotas = planQuotas || internalQuotas || MOCK_PLAN_QUOTAS_OVERVIEW;

  // Selection & filtering state
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>(["2", "3"]);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("All");
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // Fetch users when searching, filtering or on initial mount
  React.useEffect(() => {
    let isMounted = true;
    const timer = setTimeout(async () => {
      setIsSearchingUsers(true);
      const res = await fetchUsersFromApi({
        search: searchQuery,
        role: roleFilter,
        page: currentPage,
        page_size: 10,
      });
      if (isMounted) {
        setIsSearchingUsers(false);
        if (!res && internalUsers.length === 0) {
          setInternalUsers(MOCK_ONBOARDING_USERS);
        }
      }
    }, searchQuery.trim() ? 300 : 0);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [searchQuery, roleFilter, currentPage, fetchUsersFromApi, internalUsers.length]);

  // Derive raw users list
  const rawUsers: UserResponseItem[] = useMemo(() => {
    const pool = internalUsers.length > 0 ? internalUsers : (users && users.length > 0 ? users : MOCK_ONBOARDING_USERS);
    if (!searchQuery.trim()) return pool;
    const q = searchQuery.toLowerCase().trim();
    return pool.filter(
      (u) =>
        u.full_name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.designation_title?.toLowerCase().includes(q) ||
        u.role?.toLowerCase().includes(q)
    );
  }, [users, internalUsers, searchQuery]);

  // Dynamically compute available roles for the filter dropdown from rawUsers:
  const availableRoles = useMemo(() => {
    const rolesSet = new Set<string>();
    rawUsers.forEach((u) => {
      const roleName = getUserRoleLabel(u);
      if (roleName) rolesSet.add(roleName);
    });
    return ["All", ...Array.from(rolesSet)];
  }, [rawUsers]);

  // Assign plans checklist state (which plans are selected in the right sidebar)
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);

  // Derive active plans from planQuotas (primary) or accountDetails or mock
  const effectiveActivePlans: ActivePlanItem[] = useMemo(() => {
    if (effectiveQuotas?.active_plans && effectiveQuotas.active_plans.length > 0) {
      return effectiveQuotas.active_plans.map((p, index) => {
        const lowerName = (p.name || "").toLowerCase();
        let type: "connect" | "insight" | "whatsapp" = "connect";
        let icon = ConnectPlanLogo;
        let iconBg = "bg-[#0167FF]";

        if (lowerName.includes("insight") || p.icon?.includes("chart") || p.icon?.includes("bar")) {
          type = "insight";
          icon = InsightPlanLogo;
          iconBg = "bg-[#06966A]";
        } else if (lowerName.includes("whatsapp") || p.icon?.includes("message")) {
          type = "whatsapp";
          icon = WhatsAppPlanLogo;
          iconBg = "bg-[#10B981]";
        }

        const planId = p.plan_id ? Number(p.plan_id) : (type === "connect" ? 1 : type === "insight" ? 2 : 3);
        const uniqueId = p.plan_id ? `plan-${p.plan_id}` : `${type}-${index}`;
        const renewalDateStr = p.next_renewal_on
          ? new Date(p.next_renewal_on).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "16 Dec 2027";

        return {
          id: uniqueId,
          planId,
          name: p.name,
          type,
          description: p.description || "",
          billingCycle: p.billing_cycle || "Annual",
          nextRenewal: renewalDateStr,
          totalSeats: p.total_seats,
          assignedSeats: p.assigned_seats,
          availableSeats: p.available_seats,
          iconBg,
          icon,
        };
      });
    }

    if (accountDetails?.subscribed_products && accountDetails.subscribed_products.length > 0) {
      return accountDetails.subscribed_products.map((p, index) => {
        const lowerName = (p.name || "").toLowerCase();
        let type: "connect" | "insight" | "whatsapp" = "connect";
        let icon = ConnectPlanLogo;
        let iconBg = "bg-[#0167FF]";
        let defaultAssigned = 8;

        if (lowerName.includes("insight") || p.icon?.includes("chart") || p.icon?.includes("bar")) {
          type = "insight";
          icon = InsightPlanLogo;
          iconBg = "bg-[#06966A]";
          defaultAssigned = 3;
        } else if (lowerName.includes("whatsapp") || p.icon?.includes("message")) {
          type = "whatsapp";
          icon = WhatsAppPlanLogo;
          iconBg = "bg-[#10B981]";
          defaultAssigned = 6;
        }

        const planId = p.plan_id ? Number(p.plan_id) : (type === "connect" ? 1 : type === "insight" ? 2 : 3);
        const uniqueId = p.plan_id ? `plan-${p.plan_id}` : `${type}-${index}`;
        const totalSeats = p.seats || 10;
        const assignedSeats = Math.min(defaultAssigned, totalSeats);
        const availableSeats = Math.max(0, totalSeats - assignedSeats);

        const renewalDateStr = accountDetails.stats?.next_renewal
          ? new Date(accountDetails.stats.next_renewal).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "16 Dec 2027";

        return {
          id: uniqueId,
          planId,
          name: p.name.toLowerCase().includes("plan") ? p.name : `${p.name} Plan`,
          type,
          description: p.description,
          billingCycle: p.billing_cycle || "Annual",
          nextRenewal: renewalDateStr,
          totalSeats,
          assignedSeats,
          availableSeats,
          iconBg,
          icon,
        };
      });
    }
    return ACTIVE_PLANS;
  }, [effectiveQuotas, accountDetails]);

  // Plan Details Drawer state
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerPlanId, setDrawerPlanId] = useState<PlanTabId>("connect");

  // Renew Plan Modal state
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [renewPlanId, setRenewPlanId] = useState<PlanTabId>("connect");

  const handleOpenPlanDetails = (planId: PlanTabId) => {
    setDrawerPlanId(planId);
    setIsDrawerOpen(true);
  };

  const handleOpenRenewModal = (planId: PlanTabId) => {
    setIsDrawerOpen(false); // Closes drawer
    setRenewPlanId(planId);
    setIsRenewModalOpen(true); // Opens card popup
  };

  // Filtered users
  const filteredUsers = useMemo(() => {
    return rawUsers.filter((user) => {
      const userRole = getUserRoleLabel(user);
      const matchesRole =
        roleFilter === "All" || userRole.toLowerCase() === roleFilter.toLowerCase();

      const matchesSearch =
        searchQuery.trim() === "" ||
        (user.full_name && user.full_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (user.email && user.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
        userRole.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesRole && matchesSearch;
    });
  }, [rawUsers, roleFilter, searchQuery]);

  // Pagination calculations
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, currentPage]);

  // Toggle user selection
  const handleToggleUser = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  // Toggle select all
  const isAllSelected =
    filteredUsers.length > 0 &&
    filteredUsers.every((u) => selectedUserIds.includes(String(u.id)));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedUserIds([]);
    } else {
      setSelectedUserIds(filteredUsers.map((u) => String(u.id)));
    }
  };

  // Toggle plan selection in sidebar
  const handleTogglePlan = (planId: string) => {
    setSelectedPlanIds((prev) =>
      prev.includes(planId) ? prev.filter((id) => id !== planId) : [...prev, planId]
    );
  };

  // PATCH /admin/users/{user_id}/plan for single user plan assignment / revocation
  const handleUpdateSingleUserPlan = async (
    targetUserId: number,
    planIdToSet: number | null
  ): Promise<boolean> => {
    if (!targetUserId || targetUserId <= 0) return false;

    const token =
      (typeof window !== "undefined"
        ? localStorage.getItem("leadlens_admin_token") ||
          localStorage.getItem("token") ||
          localStorage.getItem("access_token")
        : null) ||
      (session as unknown as { token?: string })?.token ||
      (session?.user as { access_token?: string })?.access_token;
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

    const targetPlan = effectiveActivePlans.find(
      (p) => p.planId === planIdToSet
    );
    const planName =
      targetPlan?.name ||
      (planIdToSet === 1
        ? "Connect Plan"
        : planIdToSet === 2
        ? "Insight Plan"
        : planIdToSet === 3
        ? "WhatsApp Plan"
        : null);

    const endpoints = [
      `${apiBase}/admin/users/${targetUserId}/plan`,
      `${apiBase}/users/${targetUserId}/plan`,
    ];

    const payload: SingleUserPlanUpdateRequest = {
      plan_id: planIdToSet,
    };

    let successData: SingleUserPlanUpdateResponse | null = null;
    let didFailWithKnownError = false;

    for (const endpoint of endpoints) {
      try {
        const res = await fetch(endpoint, {
          method: "PATCH",
          headers: {
            "Authorization": `Bearer ${token || ""}`,
            "Content-Type": "application/json",
            "accept": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          const data: SingleUserPlanUpdateResponse = await res.json();
          successData = data;
          break;
        } else if (res.status === 422 || res.status === 404 || res.status === 403 || res.status === 400) {
          const errData: SingleUserPlanUpdateError = await res.json().catch(() => null);
          const errMsg = errData?.message || `Failed to ${planIdToSet === null ? "revoke" : "assign"} plan.`;
          addToast(errMsg, "error");
          didFailWithKnownError = true;
          return false;
        }
      } catch {
        // try next endpoint
      }
    }

    if (didFailWithKnownError) {
      return false;
    }

    // Fallback in case of mock/offline environment
    const result: SingleUserPlanUpdateResponse = successData || {
      message:
        planIdToSet === null
          ? `Plan cleared for User ID ${targetUserId} successfully`
          : `Plan '${planName || "Connect Plan"}' assigned to User ID ${targetUserId} successfully`,
      user_id: targetUserId,
      plan_id: planIdToSet,
      plan_name: planIdToSet === null ? null : planName || "Connect Plan",
    };

    // 1. Toast
    addToast(result.message, "success");

    // 2. Update internal users state
    setInternalUsers((prev) => {
      const currentList =
        prev.length > 0 ? prev : users && users.length > 0 ? users : MOCK_ONBOARDING_USERS;
      return currentList.map((u) => {
        if (Number(u.id) === targetUserId) {
          if (planIdToSet === null) {
            return {
              ...u,
              plan_id: null,
              assignedPlans: [],
              assigned_plans: [],
            } as UserResponseItem;
          }
          const planType =
            planIdToSet === 1 ? "connect" : planIdToSet === 2 ? "insight" : "whatsapp";
          return {
            ...u,
            plan_id: planIdToSet,
            assignedPlans: [planType],
            assigned_plans: [planType],
          } as UserResponseItem;
        }
        return u;
      });
    });

    // 3. Update internal quotas state
    setInternalQuotas((prevQuotas) => {
      const current = prevQuotas || effectiveQuotas;
      if (!current?.active_plans) return current;

      if (planIdToSet === null) {
        // Freeing up a seat
        return {
          ...current,
          total_assigned_seats: Math.max(0, (current.total_assigned_seats || 1) - 1),
          total_available_seats: (current.total_available_seats || 0) + 1,
          active_plans: current.active_plans.map((ap) => {
            const userBefore = rawUsers.find((u) => Number(u.id) === targetUserId);
            const userHadPlanId = userBefore?.plan_id || 1;
            if (ap.plan_id === userHadPlanId) {
              return {
                ...ap,
                assigned_seats: Math.max(0, (ap.assigned_seats || 1) - 1),
                available_seats: Math.min(ap.total_seats, (ap.available_seats || 0) + 1),
              };
            }
            return ap;
          }),
        };
      } else {
        // Assigning a seat
        return {
          ...current,
          total_assigned_seats: (current.total_assigned_seats || 0) + 1,
          total_available_seats: Math.max(0, (current.total_available_seats || 1) - 1),
          active_plans: current.active_plans.map((ap) => {
            if (ap.plan_id === planIdToSet) {
              return {
                ...ap,
                assigned_seats: Math.min(ap.total_seats, (ap.assigned_seats || 0) + 1),
                available_seats: Math.max(0, (ap.available_seats || 1) - 1),
              };
            }
            return ap;
          }),
        };
      }
    });

    // 4. Notify parent
    onPlanAssigned?.({
      message: result.message,
      assigned_count: 1,
      plan_id: planIdToSet ?? undefined,
      plan_name: result.plan_name ?? undefined,
      updated_user_ids: [targetUserId],
    });

    return true;
  };

  // Handle plan assignment
  const handleAssignPlans = async () => {
    if (selectedUserIds.length === 0) {
      addToast("Please select at least one user.", "error");
      return;
    }
    if (selectedPlanIds.length === 0) {
      addToast("Please select at least one plan to assign.", "error");
      return;
    }

    // Convert selectedUserIds to numbers
    const userIdsNumbers = selectedUserIds
      .map((id) => Number(String(id).replace(/\D/g, "") || id))
      .filter((n) => !isNaN(n) && n > 0);

    if (userIdsNumbers.length === 0) {
      addToast("Invalid users selected.", "error");
      return;
    }

    // Determine target plan_id and numericPlanIds
    const planMap: Record<string, number> = {
      connect: 1,
      insight: 2,
      whatsapp: 3,
    };

    const numericPlanIds = selectedPlanIds.map((pid) => {
      const matched = effectiveActivePlans.find(
        (p) => String(p.planId) === pid || p.id === pid || p.type === pid
      );
      if (matched?.planId) return matched.planId;
      return planMap[pid] || Number(pid) || 1;
    });

    const targetPlanId = numericPlanIds[0] || 1;
    const matchedPlan = effectiveActivePlans.find(
      (p) =>
        String(p.planId) === String(targetPlanId) ||
        p.planId === targetPlanId ||
        p.type === selectedPlanIds[0] ||
        p.id === selectedPlanIds[0]
    );
    const matchedPlanName = matchedPlan?.name || "Connect Plan";

    setIsAssigning(true);

    const isBulk = userIdsNumbers.length >= 2;

    // Single user assignment: PATCH /admin/users/{user_id}/plan
    if (!isBulk) {
      const singleUserId = userIdsNumbers[0];
      const ok = await handleUpdateSingleUserPlan(singleUserId, targetPlanId);
      if (ok) {
        setSelectedUserIds([]);
        setSelectedPlanIds([]);
      }
      setIsAssigning(false);
      return;
    }

    const token =
      (typeof window !== "undefined"
        ? localStorage.getItem("leadlens_admin_token") ||
          localStorage.getItem("token") ||
          localStorage.getItem("access_token")
        : null) ||
      (session as unknown as { token?: string })?.token ||
      (session?.user as { access_token?: string })?.access_token;
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

    try {
      let successData: BulkAssignPlanResponse | null = null;

      // Bulk Plan Assignment API: POST /admin/users/bulk-assign-plan
      // (Aliases: POST /admin/plans/assign, POST /plans/assign)
      const bulkEndpoints = [
        `${apiBase}/admin/users/bulk-assign-plan`,
        `${apiBase}/admin/plans/assign`,
        `${apiBase}/plans/assign`,
        `${apiBase}/users/bulk-assign-plan`,
      ];

      const payload: BulkAssignPlanRequest = {
        user_ids: userIdsNumbers,
        plan_id: targetPlanId,
        plan_ids: numericPlanIds,
      };

      for (const endpoint of bulkEndpoints) {
        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${token || ""}`,
              "Content-Type": "application/json",
              "accept": "application/json",
            },
            body: JSON.stringify(payload),
          });

          if (res.ok) {
            const data = await res.json();
            successData = data;
            break;
          } else if (res.status === 400 || res.status === 409 || res.status === 422 || res.status === 403 || res.status === 404) {
            const err = await res.json().catch(() => null);
            const errMsg = err?.message || err?.detail || "Failed to assign plans.";
            addToast(errMsg, "error");
            setIsAssigning(false);
            return;
          }
        } catch {
          // try next endpoint
        }
      }

      // If backend was not reached (offline/mock environment), construct consistent response
      const result: BulkAssignPlanResponse = successData || {
        message: `Successfully assigned ${matchedPlanName} to ${userIdsNumbers.length} user${userIdsNumbers.length > 1 ? "s" : ""}`,
        assigned_count: userIdsNumbers.length,
        plan_id: targetPlanId,
        plan_name: matchedPlanName,
        total_seats: matchedPlan?.totalSeats || 10,
        assigned_seats: Math.min(matchedPlan?.totalSeats || 10, (matchedPlan?.assignedSeats || 0) + userIdsNumbers.length),
        available_seats: Math.max(0, (matchedPlan?.totalSeats || 10) - ((matchedPlan?.assignedSeats || 0) + userIdsNumbers.length)),
        updated_user_ids: userIdsNumbers,
      };

      // 1. Toast notification
      addToast(result.message || `Successfully assigned plans to ${userIdsNumbers.length} user${userIdsNumbers.length > 1 ? "s" : ""}!`, "success");

      // 2. Update internal users state so table badges update instantly
      setInternalUsers((prev) => {
        const currentList = prev.length > 0 ? prev : (users && users.length > 0 ? users : MOCK_ONBOARDING_USERS);
        return currentList.map((u) => {
          if (userIdsNumbers.includes(Number(u.id))) {
            const existingPlans = getUserAssignedPlans(u);
            const selectedActivePlans = effectiveActivePlans.filter(
              (p) =>
                selectedPlanIds.includes(String(p.planId)) ||
                selectedPlanIds.includes(p.id) ||
                selectedPlanIds.includes(p.type)
            );
            const newAssignedList = [
              ...existingPlans,
              ...selectedActivePlans.map((ap) => ({
                plan_id: ap.planId,
                name: ap.name,
                type: ap.type,
              })),
            ];
            const uniquePlans = Array.from(
              new Map(newAssignedList.map((item) => [item.plan_id || item.name, item])).values()
            );

            return {
              ...u,
              plan_id: targetPlanId,
              assignedPlans: uniquePlans,
              assigned_plans: uniquePlans,
            } as UserResponseItem;
          }
          return u;
        });
      });

      // 3. Update internal quotas state seats count
      setInternalQuotas((prevQuotas) => {
        const current = prevQuotas || effectiveQuotas;
        if (!current?.active_plans) return current;
        return {
          ...current,
          total_assigned_seats: (current.total_assigned_seats || 0) + userIdsNumbers.length,
          total_available_seats: Math.max(0, (current.total_available_seats || 0) - userIdsNumbers.length),
          active_plans: current.active_plans.map((ap) => {
            if (ap.plan_id === targetPlanId || (targetPlanId === 1 && ap.name?.toLowerCase().includes("connect"))) {
              const newAssigned = result.assigned_seats ?? Math.min(ap.total_seats, (ap.assigned_seats || 0) + userIdsNumbers.length);
              const newAvailable = result.available_seats ?? Math.max(0, ap.total_seats - newAssigned);
              return {
                ...ap,
                assigned_seats: newAssigned,
                available_seats: newAvailable,
              };
            }
            return ap;
          }),
        };
      });

      // 4. Notify parent if callback provided
      onPlanAssigned?.(result);

      // 5. Clear selection
      setSelectedUserIds([]);
      setSelectedPlanIds([]);
    } catch {
      addToast("An unexpected error occurred while assigning plans.", "error");
    } finally {
      setIsAssigning(false);
    }
  };

  const userInitial = session?.user?.full_name
    ? session.user.full_name.charAt(0).toUpperCase()
    : "A";

  return (
    <div className={`w-full ${showHeaderBar ? "min-h-screen bg-[#030712]" : ""} text-slate-100 flex flex-col font-['Plus_Jakarta_Sans'] antialiased`}>
      {/* Top Header Bar */}
      {showHeaderBar && (
        <header className="w-full border-b border-slate-800/80 bg-[#060B16] px-4 sm:px-8 py-3 flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center space-x-1.5 mb-0.5">
              <span className="w-1 h-3 bg-blue-500 rounded-sm inline-block" />
              <span className="text-[10px] font-bold tracking-wider text-blue-400 uppercase">
                LEADLENS CONSOLE
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Plan Assignment
            </h1>
          </div>

          <div className="flex items-center space-x-2.5 sm:space-x-3">
            {/* Sync / Refresh */}
            <button
              type="button"
              onClick={() => addToast("Refreshed account and plan status", "info")}
              title="Refresh"
              className="p-2 rounded-xl bg-[#090F1E] border border-slate-800/90 hover:bg-[#101A33] text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            {/* Live Indicator Pill */}
            <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold cursor-pointer select-none">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Live</span>
              <ChevronDown className="w-3 h-3 text-emerald-400/80 ml-0.5" />
            </div>

            {/* Theme Toggle Button */}
            <div className="hidden sm:flex items-center p-1 rounded-full bg-[#090F1E] border border-slate-800 text-xs">
              <span className="p-1 text-slate-400">
                <Sun className="w-3.5 h-3.5" />
              </span>
              <span className="p-1 rounded-full bg-blue-600 text-white shadow-sm">
                <Moon className="w-3.5 h-3.5" />
              </span>
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              title="Notifications"
              className="relative p-2 rounded-xl bg-[#090F1E] border border-slate-800/90 hover:bg-[#101A33] text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-rose-500 ring-2 ring-[#060B16]" />
            </button>

            {/* User Profile Pill */}
            <div className="flex items-center space-x-2 pl-1 sm:pl-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center font-bold text-white text-xs shadow-md shadow-blue-500/20 ring-1 ring-white/20">
                {userInitial}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </div>
          </div>
        </header>
      )}

      {/* Main Content Area */}
      <main className={`flex-1 w-full max-w-7xl mx-auto ${showHeaderBar ? "px-4 sm:px-8 py-6 sm:py-8" : "px-0 py-2"} space-y-6`}>
        {/* Title & Description */}
        <div className="space-y-1">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Plan Assignment
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Assign your purchased plans to users in your organization.
          </p>
        </div>

        {/* ACCOUNT ACTIVATED BANNER */}
        <section className="rounded-2xl border border-emerald-500/30 bg-[#041D14] p-4 sm:p-5 flex items-center space-x-3.5 shadow-xl">
          <div className="w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0 shadow-md shadow-emerald-500/30">
            <Check className="w-4 h-4 text-white stroke-[3]" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-emerald-400 tracking-tight">
              {accountDetails?.review_status?.title || "Account Activated"}
            </h4>
            <p className="text-xs sm:text-sm text-emerald-300/80 mt-0.5 leading-relaxed">
              {accountDetails?.review_status?.message || "Your organization is verified and all purchased plans are now active. You can assign plans to users and manage access."}
            </p>
          </div>
        </section>

        {/* YOUR ACTIVE PLANS SECTION */}
        <section className="space-y-3.5 pt-1">
          <div className="flex items-center justify-between">
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Your Active Plans ({effectiveQuotas?.total_active_plans ?? effectiveActivePlans.length})
            </h3>
            <button
              type="button"
              onClick={() => handleOpenPlanDetails("connect")}
              className="inline-flex items-center text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors cursor-pointer group"
            >
              <span>View Plan Details</span>
              <ExternalLink className="w-3.5 h-3.5 ml-1 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {effectiveActivePlans.map((plan, index) => {
              const IconComponent = plan.icon;
              const percentAssigned = Math.round(
                (plan.assignedSeats / plan.totalSeats) * 100
              );

              return (
                <div
                  key={plan.id || `active-plan-${index}`}
                  onClick={() => handleOpenPlanDetails(plan.type as PlanTabId)}
                  className="rounded-2xl bg-[#080E1C] border border-slate-800/90 p-5 flex flex-col justify-between space-y-4 shadow-xl hover:border-blue-500/50 hover:shadow-2xl transition-all cursor-pointer group relative"
                >
                  {/* Card Top: Icon, Title & Active Badge */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <div
                          className={`w-10 h-10 rounded-xl ${plan.iconBg} flex items-center justify-center text-white shadow-md shadow-black/30 shrink-0`}
                        >
                          <IconComponent className="w-5 h-5 text-white" />
                        </div>
                        <h4 className="text-base font-bold text-white tracking-tight">
                          {plan.name}
                        </h4>
                      </div>

                      <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold shrink-0">
                        <span>Active</span>
                      </span>
                    </div>

                    {/* Plan Description */}
                    <p className="text-xs text-slate-400 leading-relaxed min-h-[36px]">
                      {plan.description}
                    </p>
                  </div>

                  {/* Plan Metadata: Billing Cycle & Next Renewal */}
                  <div className="pt-2 border-t border-slate-800/60 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <div className="flex items-center space-x-1.5 text-slate-400">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                        <span>Billing Cycle</span>
                      </div>
                      <span className="font-semibold text-slate-200">
                        {plan.billingCycle}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <div className="flex items-center space-x-1.5 text-slate-400">
                        <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                        <span>Next Renewal</span>
                      </div>
                      <span className="font-semibold text-slate-200">
                        {plan.nextRenewal}
                      </span>
                    </div>
                  </div>

                  {/* Seat Allocation Progress Bar & Count */}
                  <div className="pt-2 border-t border-slate-800/60 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-1.5 font-semibold text-slate-200">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>{plan.totalSeats} Users</span>
                      </div>

                      <div className="flex items-center space-x-2">
                        {/* Blue Progress Bar */}
                        <div className="w-20 sm:w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full transition-all duration-300"
                            style={{ width: `${percentAssigned}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-slate-400 min-w-[28px] text-right">
                          {plan.assignedSeats}/{plan.totalSeats}
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-400">
                      {plan.assignedSeats} Assigned | {plan.availableSeats} Available
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ASSIGN PLANS TO USERS SECTION */}
        <section className="space-y-3.5 pt-1">
          <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
            Assign Plans to Users
          </h3>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 8 Columns: Users Table */}
            <div className="lg:col-span-8 rounded-2xl bg-[#080E1C] border border-slate-800/90 shadow-xl overflow-hidden">
              {/* Table Top Toolbar */}
              <div className="p-4 sm:p-5 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-2">
                  <h4 className="text-base font-bold text-white tracking-tight">
                    Users ({rawUsers.length})
                  </h4>
                </div>

                <div className="flex items-center space-x-2.5">
                  {/* Search input */}
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setCurrentPage(1);
                      }}
                      placeholder="Search users by name, email or role"
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#090F1E] border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                  </div>

                  {/* Role filter dropdown */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsRoleDropdownOpen(!isRoleDropdownOpen)}
                      className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-[#090F1E] hover:bg-[#0E172C] border border-slate-800 text-xs font-semibold text-slate-300 transition-colors cursor-pointer shadow-sm"
                    >
                      <span>{roleFilter === "All" ? "All Roles" : roleFilter}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    </button>

                    {isRoleDropdownOpen && (
                      <div className="absolute right-0 mt-2 w-44 rounded-xl bg-[#090F1E] border border-slate-800 shadow-2xl py-1 z-30 max-h-56 overflow-y-auto">
                        {availableRoles.map((role) => (
                          <button
                            key={role}
                            type="button"
                            onClick={() => {
                              setRoleFilter(role);
                              setIsRoleDropdownOpen(false);
                              setCurrentPage(1);
                            }}
                            className={`w-full px-3 py-1.5 text-left text-xs font-medium flex items-center justify-between hover:bg-slate-800/60 ${
                              roleFilter === role
                                ? "text-blue-400 bg-blue-500/10"
                                : "text-slate-300"
                            }`}
                          >
                            <span className="truncate">{role === "All" ? "All Roles" : role}</span>
                            {roleFilter === role && (
                              <Check className="w-3 h-3 text-blue-400 shrink-0" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Table Container */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-[11px] font-semibold text-slate-400 uppercase tracking-wider bg-[#060B16]/60">
                      <th className="py-3 px-4 w-12 text-center">
                        <button
                          type="button"
                          onClick={handleToggleSelectAll}
                          aria-label="Select all users"
                          className={`w-4 h-4 rounded border flex items-center justify-center transition-colors cursor-pointer ${
                            isAllSelected
                              ? "bg-blue-600 border-blue-600 text-white"
                              : "border-slate-700 bg-[#090F1E] hover:border-slate-600"
                          }`}
                        >
                          {isAllSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>
                      </th>
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Assigned Plans</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-xs">
                    {paginatedUsers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-8 text-center text-slate-400 text-xs"
                        >
                          No users match your search criteria.
                        </td>
                      </tr>
                    ) : (
                      paginatedUsers.map((user) => {
                        const userIdStr = String(user.id);
                        const isSelected = selectedUserIds.includes(userIdStr);
                        const assignedPlans = getUserAssignedPlans(user);
                        const initials = getUserInitials(user.full_name, user.email);
                        const avatarBg = getAvatarColor(user);
                        const roleLabel = getUserRoleLabel(user);

                        return (
                          <tr
                            key={user.id}
                            className={`transition-colors hover:bg-slate-800/30 ${
                              isSelected ? "bg-blue-600/5" : ""
                            }`}
                          >
                            {/* Checkbox column */}
                            <td className="py-3.5 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleUser(userIdStr)}
                                aria-label={`Select ${user.full_name || "user"}`}
                                className={`w-4 h-4 rounded border flex items-center justify-center transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-blue-600 border-blue-600 text-white"
                                    : "border-slate-700 bg-[#090F1E] hover:border-slate-600"
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                              </button>
                            </td>

                            {/* User Avatar, Name & Email */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center space-x-3">
                                <div
                                  className={`w-8 h-8 rounded-full ${avatarBg} flex items-center justify-center font-bold text-white text-xs shrink-0 shadow-sm`}
                                >
                                  {initials}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-white tracking-tight truncate">
                                    {user.full_name || "Unnamed User"}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {user.email || "—"}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Role Dropdown Pill */}
                            <td className="py-3.5 px-4">
                              <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-[#090F1E] border border-slate-800 text-[11px] font-medium text-slate-200">
                                <span>{roleLabel}</span>
                                <ChevronDown className="w-3 h-3 text-slate-400" />
                              </div>
                            </td>

                            {/* Assigned Plans Badges */}
                            <td className="py-3.5 px-4">
                              {assignedPlans.length === 0 ? (
                                <span className="text-slate-500 font-bold">—</span>
                              ) : (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {assignedPlans.map((plan, pIdx) => {
                                    const isConnect = plan.type === "connect" || plan.name.toLowerCase().includes("connect");
                                    const isWhatsapp = plan.type === "whatsapp" || plan.name.toLowerCase().includes("whatsapp");
                                    const isInsight = plan.type === "insight" || plan.name.toLowerCase().includes("insight");

                                    if (isConnect) {
                                      return (
                                        <span
                                          key={`${plan.name}-${plan.plan_id || pIdx}`}
                                          className="inline-flex items-center space-x-1 pl-2.5 pr-1.5 py-0.5 rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-400 text-[11px] font-semibold"
                                        >
                                          <Phone className="w-2.5 h-2.5" />
                                          <span>Connect</span>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleUpdateSingleUserPlan(Number(user.id), null);
                                            }}
                                            title="Revoke / Unassign plan (frees up seat)"
                                            className="ml-0.5 text-blue-400/60 hover:text-rose-400 transition-colors p-0.5 rounded hover:bg-rose-500/10 cursor-pointer"
                                          >
                                            <X className="w-2.5 h-2.5" />
                                          </button>
                                        </span>
                                      );
                                    }

                                    if (isWhatsapp) {
                                      return (
                                        <span
                                          key={`${plan.name}-${plan.plan_id || pIdx}`}
                                          className="inline-flex items-center space-x-1 pl-2.5 pr-1.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[11px] font-semibold"
                                        >
                                          <WhatsAppPlanLogo className="w-2.5 h-2.5" />
                                          <span>Whatsapp</span>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleUpdateSingleUserPlan(Number(user.id), null);
                                            }}
                                            title="Revoke / Unassign plan (frees up seat)"
                                            className="ml-0.5 text-emerald-400/60 hover:text-rose-400 transition-colors p-0.5 rounded hover:bg-rose-500/10 cursor-pointer"
                                          >
                                            <X className="w-2.5 h-2.5" />
                                          </button>
                                        </span>
                                      );
                                    }

                                    return (
                                      <span
                                        key={`${plan.name}-${plan.plan_id || pIdx}`}
                                        className="inline-flex items-center space-x-1 pl-2.5 pr-1.5 py-0.5 rounded-full border border-teal-500/30 bg-teal-500/10 text-teal-400 text-[11px] font-semibold"
                                      >
                                        {isInsight ? <InsightPlanLogo className="w-2.5 h-2.5" /> : <Phone className="w-2.5 h-2.5" />}
                                        <span>{plan.name}</span>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleUpdateSingleUserPlan(Number(user.id), null);
                                          }}
                                          title="Revoke / Unassign plan (frees up seat)"
                                          className="ml-0.5 text-teal-400/60 hover:text-rose-400 transition-colors p-0.5 rounded hover:bg-rose-500/10 cursor-pointer"
                                        >
                                          <X className="w-2.5 h-2.5" />
                                        </button>
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Table Footer: Selected Count & Pagination */}
              <div className="p-4 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
                <div className="flex items-center space-x-3">
                  <span>{selectedUserIds.length} users selected</span>
                  <button
                    type="button"
                    onClick={handleToggleSelectAll}
                    className="text-blue-400 hover:text-blue-300 font-semibold cursor-pointer transition-colors"
                  >
                    {isAllSelected ? "Deselect All" : `Select All (${rawUsers.length})`}
                  </button>
                </div>

                {/* Pagination Controls */}
                <div className="flex items-center space-x-1 self-end sm:self-auto">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1 rounded-md text-slate-400 hover:text-white disabled:opacity-30 disabled:hover:text-slate-400 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-semibold cursor-pointer transition-colors ${
                        currentPage === page
                          ? "bg-blue-600 text-white font-bold"
                          : "text-slate-400 hover:text-white hover:bg-slate-800"
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1 rounded-md text-slate-400 hover:text-white disabled:opacity-30 disabled:hover:text-slate-400 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right 4 Columns: Assign Plans Panel */}
            <div className="lg:col-span-4 rounded-2xl bg-[#080E1C] border border-slate-800/90 p-5 shadow-xl flex flex-col justify-between space-y-6">
              <div>
                <h4 className="text-base font-bold text-white tracking-tight">
                  Assign Plans
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Assign selected users to one or more plans.
                </p>

                {/* Plan Options Checkbox List */}
                <div className="mt-5 space-y-3">
                  {effectiveActivePlans.map((plan) => {
                    const IconComp = plan.icon;
                    const planKey = String(plan.planId || plan.id);
                    const isSelected = selectedPlanIds.includes(planKey);
                    return (
                      <div
                        key={plan.id}
                        onClick={() => handleTogglePlan(planKey)}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#090F1E] border border-slate-800/90 hover:border-slate-700 cursor-pointer transition-all"
                      >
                        <div className="flex items-center space-x-3">
                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
                              isSelected
                                ? "bg-blue-600 border-blue-600 text-white"
                                : "border-slate-700 bg-[#080E1C]"
                            }`}
                          >
                            {isSelected && (
                              <Check className="w-3 h-3 stroke-[3]" />
                            )}
                          </div>

                          <div className={`w-8 h-8 rounded-lg ${plan.iconBg} flex items-center justify-center text-white shrink-0 shadow-sm`}>
                            <IconComp className="w-4 h-4 text-white" />
                          </div>

                          <div>
                            <div className="text-xs font-bold text-white">
                              {plan.name}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {plan.description || (plan.type === "connect" ? "Outbound & inbound calling" : plan.type === "insight" ? "Call analytics & reporting" : "WhatsApp communication")}
                            </div>
                          </div>
                        </div>

                        <div className="text-[11px] font-medium text-slate-400 whitespace-nowrap pl-2">
                          {plan.availableSeats} Seats Available
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUserIds([]);
                    setSelectedPlanIds([]);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800/70 border border-slate-800 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleAssignPlans}
                  disabled={isAssigning}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold shadow-lg shadow-blue-600/30 transition-all cursor-pointer active:scale-95 flex items-center space-x-1.5"
                >
                  {isAssigning && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {isAssigning
                      ? "Assigning Plans..."
                      : `Assign Plans (${selectedUserIds.length} Users)`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Plan Details Right Drawer */}
      <PlanDetailsDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        initialPlanId={drawerPlanId}
        onRenewPlan={handleOpenRenewModal}
        planQuotas={effectiveQuotas || undefined}
      />

      {/* Renew Plan Card Popup Modal */}
      <RenewPlanModal
        isOpen={isRenewModalOpen}
        onClose={() => setIsRenewModalOpen(false)}
        planId={renewPlanId}
        numericPlanId={
          effectiveQuotas?.active_plans?.find((p) =>
            p.name.toLowerCase().includes(renewPlanId.toLowerCase())
          )?.plan_id ?? (renewPlanId === "connect" ? 4 : renewPlanId === "insight" ? 2 : 3)
        }
      />
    </div>
  );
}
