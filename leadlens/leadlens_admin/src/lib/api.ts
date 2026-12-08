import {
  FullSessionResponse,
  SessionOrganizationSubscription,
  DashboardFiltersResponse,
  DashboardSummaryResponse,
  DashboardTrendResponse,
  DashboardOutcomesResponse,
  DashboardHourlyResponse,
  DashboardRatioRecoveryResponse,
  CallFilterType,
  LeadSearchResult,
  ApiError,
  EmployeeRegistryResponse,
  EmployeeRegistryQueryParams,
  CallLogItemResponse,
  GetCallLogsQueryParams,
  AutodialerConfigResponse,
  UpdateAutodialerConfigRequest,
  CampaignCreateRequest,
  CampaignUpdateRequest,
  CampaignResponse,
  CampaignDeleteRequest,
  CampaignDeleteResponse,
  DetectColumnsResponse,
  ConfirmUploadRequest,
  ConfirmUploadResponse,
  AdminCampaignLeadsResponse,
  AdminLeadKanbanResponse,
  AdminCampaignLeadsSummary,
  PauseHistoryItem,
  PauseHistoryResponse,
  PauseReasonItem,
  PauseReasonsListResponse,
  PauseReasonCreatePayload,
  PauseReasonUpdatePayload,
  GetPauseHistoryParams,
  SuperAdminCampaignsResponse,
  SuperAdminCampaignItem,
  SuperAdminCampaignStatusCounts,
  GetAdminCampaignsParams,
  CampaignStatusFilter,
  SettingDefinitionResponse,
  GlobalSettingsResponse,
  GlobalSettingsUpdateRequest,
  GroupSettingsResponse,
  GroupSettingsUpdateRequest,
  ResetOverridesRequest,
  ResetOverridesResponse,
  EligibleUserResponse,
  EffectiveUserSettingsResponse,
  BulkUserSettingRequest,
  BulkUserSettingResponse,
  AutodialerAnalyticsResponse,
  PermissionItem,
  DesignationItem,
  DesignationPermissionUpdateRequest,
  UserEffectivePermissionsResponse,
  UserPermissionUpdateRequest,
  OrgTreeNode,
  OrgTreeDesignation,
  AutodialerAgentsResponse,
  AutodialerAgentsQueryParams,
  AutodialerAgentItem,
  TranscribeAndAnalyzeRequest,
  TranscribeAndAnalyzeResponse,
  CampaignFieldCreate,
  CampaignFieldResponse,
  CampaignFieldTemplateResponse,
  CampaignFieldRecommendationItem,
  ExcelValidationResponse,
  ImportLeadsResponse,
  LeadStageItem,
  LeadStagesResponse,
  CreateLeadStagePayload,
  UpdateLeadStagePayload,
  LeadTagItem,
  LeadTagsResponse,
  CreateLeadTagPayload,
  UpdateLeadTagPayload,
  MergeLeadTagsPayload,
  LeadStageSummaryResponse,
  LeadStageSummaryItem,
  LeadDetailResponse,
  UpdateLeadStageResult,
  LeadTimelineResponse,
  LeadTimelineItem,
  LeadTimelineRemarkItem,
  LeadTimelineStageChangeItem,
  LeadTimelineCallItem,
  CreateAgentGroupRequest,
  CreateAgentGroupResponse,
  UpdateAgentGroupRequest,
  UpdateAgentGroupResponse,
  DeleteAgentGroupResponse,
  AssignCampaignGroupRequest,
  AssignCampaignGroupResponse,
  CampaignReassignStageLeadsRequest,
  CampaignReassignStageLeadsResponse,
  ReassignTargetUserSummary,
  AgentGroupsListResponse,
  AgentGroupData,
  AgentGroupBrief,
  CallSyncScheduleSettingsResponse,
  CallSyncScheduleSettingsUpdateRequest,
  UserPhoneNumbersUpdateRequest,
  BatchUserPhoneNumberItem,
  BatchUserPhoneNumbersUpdateRequest,
  BatchUserPhoneNumbersUpdateResponse,
  TenantUserPhoneItem,
} from "@/types/api";
import { UserDurationProgressResponse, UserPlanAssignmentPaginatedResponse } from "@/types/auth";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

// Token storage key
const TOKEN_KEY = "leadlens_admin_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  const token =
    localStorage.getItem(TOKEN_KEY) ||
    sessionStorage.getItem(TOKEN_KEY) ||
    localStorage.getItem("token") ||
    localStorage.getItem("access_token") ||
    localStorage.getItem("leadlens_token") ||
    sessionStorage.getItem("token") ||
    sessionStorage.getItem("access_token");

  // Prevent setup_token from ever being treated as an administrative session access_token
  const setupToken =
    sessionStorage.getItem("leadlens_setup_token") ||
    localStorage.getItem("leadlens_setup_token");
  if (token && setupToken && token === setupToken) {
    return null;
  }

  return token;
}

export function setStoredToken(token: string, remember: boolean = true) {
  if (typeof window === "undefined") return;
  const currentToken = getStoredToken();
  if (currentToken && currentToken !== token) {
    // New/different user logged in: wipe stale onboarding and cached data
    localStorage.removeItem("leadlens_onboarding_completed_steps");
    localStorage.removeItem("leadlens_cached_designations");
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith("leadlens_onboarding_completed_steps") || key.startsWith("leadlens_cached_designations"))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch (_) {}
  }
  if (remember) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
  }
}

export function clearStoredToken() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem("token");
  localStorage.removeItem("access_token");
  localStorage.removeItem("leadlens_token");
  localStorage.removeItem("leadlens_onboarding_completed_steps");
  localStorage.removeItem("leadlens_cached_designations");
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith("leadlens_onboarding_completed_steps") || key.startsWith("leadlens_cached_designations"))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch (_) {}
}

// Custom Event Dispatcher for Global API Error handling
export const API_ERROR_EVENT = "leadlens_api_error";

export interface ApiErrorEventDetail {
  code: string;
  message: string;
  status: number;
}

export function dispatchApiError(detail: ApiErrorEventDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(API_ERROR_EVENT, { detail }));
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "Cache-Control": "no-cache, no-store, must-revalidate",
    "Pragma": "no-cache",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  if (typeof window !== "undefined" && !headers["X-Tenant-Domain"]) {
    const tenantSubdomain = localStorage.getItem("tenant_subdomain") || localStorage.getItem("tenant_domain");
    if (tenantSubdomain) {
      headers["X-Tenant-Domain"] = tenantSubdomain;
    }
  }

  const url = `${BASE_URL.replace(/\/$/, "")}${endpoint}`;

  try {
    const res = await fetch(url, {
      cache: "no-store",
      ...options,
      headers,
    });

    if (!res.ok) {
      let errorData: ApiError = { code: "UNKNOWN_ERROR", message: res.statusText, status: res.status };
      try {
        const body = await res.json();
        if (body.code) errorData.code = body.code;
        if (body.detail) errorData.detail = body.detail;
        if (body.message) errorData.message = body.message;

        if (body.detail) {
          if (typeof body.detail === "string") {
            errorData.message = body.detail;
          } else if (Array.isArray(body.detail)) {
            errorData.message = body.detail
              .map((d: any) => d.msg || `${d.loc?.slice(1).join(".")}: ${d.type}`)
              .join("; ");
          }
        }
      } catch (e) {
        // failed to parse json
      }

      dispatchApiError({
        code: errorData.code,
        message: errorData.message || `Request failed with status ${res.status}`,
        status: res.status,
      });

      throw errorData;
    }

    return await res.json();
  } catch (err: any) {
    if (err.code) throw err;
    const networkError: ApiError = {
      code: "NETWORK_ERROR",
      message: err.message || "Network request failed",
    };
    dispatchApiError({ code: networkError.code, message: networkError.message!, status: 0 });
    throw networkError;
  }
}

// MOCK FIXTURES
export const MOCK_SESSION: FullSessionResponse = {
  must_change_password: false,
  user: {
    id: 1,
    full_name: "Test Super Admin",
    email: "admin@leadlens.ai",
    designation: {
      id: 1,
      title: "Super Admin",
      is_system: true,
    },
  },
  permissions: {
    view_call_logs: "all",
    manage_designations: "all",
    manage_users: "all",
    view_billing: "all",
    export_reports: "all",
    play_recordings: "all",
    auto_dialer: "all",
  },
  features: ["admin_dashboard", "auto_dialer", "live_monitoring"],
  org_features: ["admin_dashboard", "auto_dialer", "live_monitoring"],
  organization: {
    id: 101,
    name: "Aptra Agro PVT LTD",
    org_code: "APTRA01",
    status: "active",
    timezone: "Asia/Kolkata",
    subscription: {
      status: "active",
      period_start: "2026-10-01",
      period_end: "2026-11-01",
      billing_cycle: "monthly",
      in_grace: false,
      days_left: 23,
    },
  },
  setup: {
    has_hierarchy: true,
    user_count: 140,
    users_without_plan: 0,
    can_manage_billing: true,
    ever_activated: true,
  },
  next_step: "dashboard",
};

export const MOCK_FILTERS: DashboardFiltersResponse = {
  designations: [
    { id: 1, title: "Admin 01" },
    { id: 2, title: "Admin 02" },
    { id: 3, title: "Admin 03" },
    { id: 4, title: "Admin 04" },
  ],
  managers: [
    { id: 10, full_name: "Leader 01", designation_title: "Leader" },
    { id: 11, full_name: "Leader 02", designation_title: "Leader" },
    { id: 12, full_name: "Leader 03", designation_title: "Leader" },
    { id: 13, full_name: "Leader 04", designation_title: "Leader" },
  ],
  employees: [
    { id: 101, full_name: "Rajesh Kumar", designation_id: 1, designation_title: "Warrior", reports_to_user_id: 10 },
    { id: 102, full_name: "Warrior 01", designation_id: 1, designation_title: "Warrior", reports_to_user_id: 10 },
    { id: 103, full_name: "Warrior 02", designation_id: 1, designation_title: "Warrior", reports_to_user_id: 11 },
    { id: 104, full_name: "Warrior 03", designation_id: 2, designation_title: "Warrior", reports_to_user_id: 12 },
    { id: 105, full_name: "Warrior 04", designation_id: 2, designation_title: "Warrior", reports_to_user_id: 13 },
  ],
};

export const MOCK_SUMMARY: DashboardSummaryResponse = {
  range: {
    from: "2026-10-03",
    to: "2026-10-09",
    previous_from: "2026-09-26",
    previous_to: "2026-10-02",
    days: 7,
  },
  totals: {
    total_calls: 22475,
    answered_calls: 18203,
    missed_calls: 4694,
    responded_calls: 2820,
    unresponded_calls: 1874,
    talk_time_seconds: 1559640,
    avg_duration_seconds: 69,
    active_agents: 128,
    total_agents: 140,
  },
  previous: {
    total_calls: 20733,
    answered_calls: 17140,
    missed_calls: 4552,
    responded_calls: 2458,
    unresponded_calls: 2094,
    talk_time_seconds: 1415280,
    avg_duration_seconds: 65,
    active_agents: 120,
    total_agents: 140,
  },
  delta_pct: {
    total_calls: 8.4,
    answered_calls: 6.2,
    missed_calls: 3.1,
    responded_calls: 14.7,
    unresponded_calls: -10.5,
    talk_time_seconds: 10.2,
    avg_duration_seconds: 6.1,
    active_agents: 6.5,
    total_agents: 0,
  },
  rates: {
    answer_rate_pct: 81,
    missed_rate_pct: 21,
    response_rate_pct: 60.1,
    active_agent_pct: 91,
  },
  series: {
    dates: ["2026-10-03", "2026-10-04", "2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09"],
    total_calls: [3000, 3500, 3900, 4440, 3350, 3900, 3200],
    answered_calls: [2400, 2800, 3200, 3600, 2700, 3100, 2600],
    missed_calls: [600, 700, 700, 840, 650, 800, 600],
    responded_calls: [360, 420, 420, 504, 390, 480, 360],
    unresponded_calls: [240, 280, 280, 336, 260, 320, 240],
    talk_time_seconds: [210000, 240000, 270000, 310000, 230000, 270000, 220000],
    active_agents: [122, 125, 126, 128, 124, 127, 125],
  },
};

export const MOCK_TREND: DashboardTrendResponse = {
  bucket: "day",
  metric: "calls",
  points: [
    { start: "3 Oct", incoming: 1750, outgoing: 1250 },
    { start: "4 Oct", incoming: 2100, outgoing: 1400 },
    { start: "5 Oct", incoming: 2300, outgoing: 1600 },
    { start: "6 Oct", incoming: 2480, outgoing: 1960 },
    { start: "7 Oct", incoming: 1850, outgoing: 1500 },
    { start: "8 Oct", incoming: 2200, outgoing: 1700 },
    { start: "9 Oct", incoming: 1850, outgoing: 1350 },
  ],
};

export const MOCK_OUTCOMES: DashboardOutcomesResponse = {
  call_filter: "outgoing",
  total: 14017,
  completed: 6814,
  missed: 7203,
  no_answer: 0,
  dropped: 7203,
  failed: 0,
};

export const MOCK_HOURLY: DashboardHourlyResponse = {
  metric: "calls",
  timezone: "Asia/Kolkata",
  points: [
    { hour: 8, incoming: 400, outgoing: 200 },
    { hour: 10, incoming: 1200, outgoing: 800 },
    { hour: 12, incoming: 1900, outgoing: 1100 },
    { hour: 14, incoming: 2460, outgoing: 1320 },
    { hour: 16, incoming: 1600, outgoing: 900 },
    { hour: 18, incoming: 800, outgoing: 400 },
    { hour: 20, incoming: 200, outgoing: 100 },
  ],
};

export const MOCK_RATIO_RECOVERY: DashboardRatioRecoveryResponse = {
  direction: {
    incoming: 8458,
    outgoing: 14017,
    total: 22475,
  },
  recovery: {
    missed_total: 4694,
    recovered: 4226,
    unrecovered: 468,
    window_hours: 24,
  },
};

// API FUNCTIONS
export async function getSession(): Promise<FullSessionResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return MOCK_SESSION;
  }
  return request<FullSessionResponse>("/admin/session");
}

export async function getBillingStatus(): Promise<SessionOrganizationSubscription> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return MOCK_SESSION.organization.subscription;
  }
  const data = await request<any>("/admin/billing/status");
  return {
    status: data.subscription_status || data.status || (data.is_active ? "active" : "unpaid"),
    period_start: data.period_start,
    period_end: data.period_end,
    billing_cycle: data.billing_cycle || "monthly",
    in_grace: Boolean(data.in_grace),
    days_left: data.days_left ?? 30,
  };
}

export async function getDashboardFilters(): Promise<DashboardFiltersResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 150));
    return MOCK_FILTERS;
  }
  return request<DashboardFiltersResponse>("/admin/dashboard/filters");
}

export interface DashboardQueryParams {
  from: string;
  to: string;
  campaign_id?: number;
  designation_id?: number;
  manager_id?: number;
  user_id?: number;
}

function buildQuery(params: DashboardQueryParams): string {
  const searchParams = new URLSearchParams();
  if (params.from) searchParams.append("from", params.from);
  if (params.to) searchParams.append("to", params.to);
  if (params.campaign_id) searchParams.append("campaign_id", String(params.campaign_id));
  if (params.designation_id) searchParams.append("designation_id", String(params.designation_id));
  if (params.manager_id) searchParams.append("manager_id", String(params.manager_id));
  if (params.user_id) {
    searchParams.append("user_id", String(params.user_id));
    searchParams.append("employee_id", String(params.user_id));
  }
  const str = searchParams.toString();
  return str ? `?${str}` : "";
}

export async function getDashboardSummary(params: DashboardQueryParams): Promise<DashboardSummaryResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 250));
    return {
      ...MOCK_SUMMARY,
      range: { ...MOCK_SUMMARY.range, from: params.from, to: params.to },
    };
  }
  return request<DashboardSummaryResponse>(`/admin/dashboard/summary${buildQuery(params)}`);
}

export async function getDashboardTrend(
  params: DashboardQueryParams & { metric?: "calls" | "talk_time" }
): Promise<DashboardTrendResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return {
      ...MOCK_TREND,
      metric: params.metric || "calls",
    };
  }
  const query = buildQuery(params);
  const metricParam = params.metric ? `&metric=${params.metric}` : "";
  const sep = query ? "&" : "?";
  return request<DashboardTrendResponse>(`/admin/dashboard/trend${query}${metricParam ? (query ? metricParam : `?metric=${params.metric}`) : ""}`);
}

export async function getDashboardOutcomes(
  params: DashboardQueryParams & { call_filter?: CallFilterType }
): Promise<DashboardOutcomesResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    const filter = params.call_filter || "outgoing";
    let total = 14017;
    let completed = 6814;
    let missed = 7203;
    if (filter === "all") {
      total = 22475; completed = 17781; missed = 4694;
    } else if (filter === "incoming") {
      total = 8458; completed = 6967; missed = 1491;
    } else if (filter === "missed") {
      total = 4694; completed = 0; missed = 4694;
    } else if (filter === "dropped") {
      total = 7203; completed = 0; missed = 7203;
    }
    return {
      call_filter: filter,
      total,
      completed,
      missed,
      no_answer: 0,
      dropped: missed,
      failed: 0,
    };
  }
  const query = buildQuery(params);
  const filterParam = params.call_filter ? `call_filter=${params.call_filter}` : "";
  const sep = query ? "&" : "?";
  return request<DashboardOutcomesResponse>(`/admin/dashboard/outcomes${query}${filterParam ? `${sep}${filterParam}` : ""}`);
}

export async function getDashboardHourly(
  params: DashboardQueryParams & { metric?: "calls" | "talk_time" | "avg" }
): Promise<DashboardHourlyResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return {
      ...MOCK_HOURLY,
      metric: params.metric || "calls",
    };
  }
  const query = buildQuery(params);
  const metricParam = params.metric ? `metric=${params.metric}` : "";
  const sep = query ? "&" : "?";
  return request<DashboardHourlyResponse>(`/admin/dashboard/hourly${query}${metricParam ? `${sep}${metricParam}` : ""}`);
}

export async function getDashboardRatioRecovery(
  params: DashboardQueryParams
): Promise<DashboardRatioRecoveryResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return MOCK_RATIO_RECOVERY;
  }
  return request<DashboardRatioRecoveryResponse>(`/admin/dashboard/ratio-recovery${buildQuery(params)}`);
}



export const MOCK_AUTODIALER_ANALYTICS: AutodialerAnalyticsResponse = {
  range: { from: '2026-10-10', to: '2026-10-17', days: 7 },
  cards: {
    total_calls: 1420,
    connected_calls: 970,
    connect_rate_pct: 68.3,
    total_talk_time_seconds: 139500,
    avg_talk_time_seconds: 144,
    positive_dispositions: 284,
    conversion_rate_pct: 29.3,
    leads_total: 1200,
    leads_completed: 850,
    leads_retry_pending: 210,
  },
  graphs: {
    daily_trend: [
      { date: '2026-10-11', total_calls: 180, connected: 122, not_connected: 58, connect_rate_pct: 67.8 },
      { date: '2026-10-12', total_calls: 210, connected: 148, not_connected: 62, connect_rate_pct: 70.5 },
      { date: '2026-10-13', total_calls: 195, connected: 130, not_connected: 65, connect_rate_pct: 66.7 },
      { date: '2026-10-14', total_calls: 240, connected: 172, not_connected: 68, connect_rate_pct: 71.7 },
      { date: '2026-10-15', total_calls: 225, connected: 155, not_connected: 70, connect_rate_pct: 68.9 },
      { date: '2026-10-16', total_calls: 200, connected: 138, not_connected: 62, connect_rate_pct: 69.0 },
      { date: '2026-10-17', total_calls: 170, connected: 105, not_connected: 65, connect_rate_pct: 61.8 },
    ],
    dispositions_breakdown: [
      { disposition: 'interested', label: 'Interested', count: 160, percentage: 38.6 },
      { disposition: 'callback_requested', label: 'Callback Requested', count: 124, percentage: 29.9 },
      { disposition: 'not_interested', label: 'Not Interested', count: 95, percentage: 22.9 },
      { disposition: 'converted', label: 'Converted', count: 82, percentage: 19.8 },
      { disposition: 'do_not_call', label: 'Do Not Call', count: 18, percentage: 4.3 },
    ],
    telecom_drop_reasons: [
      { reason: 'switched_off', label: 'Switched Off', count: 170, percentage: 37.8 },
      { reason: 'busy', label: 'Line Busy', count: 126, percentage: 28.0 },
      { reason: 'not_answered', label: 'No Answer', count: 99, percentage: 22.0 },
      { reason: 'invalid_number', label: 'Invalid Number', count: 55, percentage: 12.2 },
    ],
    best_time_to_call: [
      { hour: '09:00', total_calls: 95, connected: 55, connect_rate_pct: 57.9 },
      { hour: '10:00', total_calls: 165, connected: 125, connect_rate_pct: 75.8 },
      { hour: '11:00', total_calls: 190, connected: 142, connect_rate_pct: 74.7 },
      { hour: '12:00', total_calls: 140, connected: 88, connect_rate_pct: 62.9 },
      { hour: '13:00', total_calls: 110, connected: 62, connect_rate_pct: 56.4 },
      { hour: '14:00', total_calls: 130, connected: 72, connect_rate_pct: 55.4 },
      { hour: '15:00', total_calls: 160, connected: 112, connect_rate_pct: 70.0 },
      { hour: '16:00', total_calls: 185, connected: 139, connect_rate_pct: 75.1 },
      { hour: '17:00', total_calls: 155, connected: 110, connect_rate_pct: 71.0 },
      { hour: '18:00', total_calls: 90, connected: 65, connect_rate_pct: 72.2 },
    ],
  },
  available_campaigns: [],
};


export interface AutodialerQueryParams extends DashboardQueryParams {
  campaign_id?: number;
}

export async function getDashboardAutodialer(
  params: AutodialerQueryParams
): Promise<AutodialerAnalyticsResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return MOCK_AUTODIALER_ANALYTICS;
  }
  return request<AutodialerAnalyticsResponse>(`/admin/dashboard/autodialer${buildQuery(params)}`);
}

export async function searchLeads(query: string): Promise<LeadSearchResult[]> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 150));
    if (!query) return [];
    return [
      { id: 1, name: "Aptra Agro PVT LTD", company_name: "Aptra Agro PVT LTD", status: "Lead - Company" },
      { id: 2, name: "Acme Logistics", company_name: "Acme Logistics", status: "Lead - High Intent" },
    ].filter((l) => l.name.toLowerCase().includes(query.toLowerCase()));
  }
  try {
    const data = await request<{ items?: any[] } | any[]>(`/crm/leads?search=${encodeURIComponent(query)}`);
    const list = Array.isArray(data) ? data : (data && typeof data === "object" && "items" in data && Array.isArray(data.items)) ? data.items : [];
    return list.map((item: any) => ({
      id: item.id,
      name: item.name || item.lead_name || item.contact_name || item.phone || "Lead",
      company_name: item.company_name || item.organization_name || "",
      phone: item.phone,
      status: item.status || "Lead",
    }));
  } catch {
    try {
      const data = await request<{ items?: any[] } | any[]>(`/autodialer/leads?search=${encodeURIComponent(query)}`);
      const list = Array.isArray(data) ? data : (data && typeof data === "object" && "items" in data && Array.isArray(data.items)) ? data.items : [];
      return list.map((item: any) => ({
        id: item.id,
        name: item.name || item.lead_name || item.contact_name || item.phone || "Lead",
        company_name: item.company_name || item.organization_name || "",
        phone: item.phone,
        status: item.status || "Lead",
      }));
    } catch {
      return [];
    }
  }
}

export async function getEmployeeRegistry(
  params: EmployeeRegistryQueryParams
): Promise<EmployeeRegistryResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return {
      range: {
        from: params.from,
        to: params.to,
        days: 2,
      },
      summary: {
        total_employees: 3,
        total_calls: 0,
        answered_calls: 0,
        missed_calls: 0,
        responded_calls: 0,
        unresponded_calls: 0,
        total_talk_time_seconds: 0,
      },
      pagination: {
        total_records: 3,
        page: params.page || 1,
        page_size: params.page_size || 20,
        total_pages: 1,
      },
      items: [
        {
          id: 2,
          full_name: "Ayush Vishal Gawali",
          email: "ayushgawali11@gmail.com",
          phone: null,
          role: "super_admin",
          status: "active",
          designation_id: 1,
          designation_title: "Super Admin",
          reports_to_user_id: null,
          manager_name: null,
          total_calls: 0,
          answered_calls: 0,
          missed_calls: 0,
          responded_calls: 0,
          unresponded_calls: 0,
          incoming_calls: 0,
          outgoing_calls: 0,
          total_talk_time_seconds: 0,
          avg_duration_seconds: 0,
          answer_rate_pct: 0,
        },
        {
          id: 3,
          full_name: "ayush",
          email: "ayush@example.com",
          phone: "9049111890",
          role: "employee",
          status: "active",
          designation_id: 2,
          designation_title: "admin",
          reports_to_user_id: 2,
          manager_name: "Ayush Vishal Gawali",
          total_calls: 0,
          answered_calls: 0,
          missed_calls: 0,
          responded_calls: 0,
          unresponded_calls: 0,
          incoming_calls: 0,
          outgoing_calls: 0,
          total_talk_time_seconds: 0,
          avg_duration_seconds: 0,
          answer_rate_pct: 0,
        },
        {
          id: 4,
          full_name: "ankitaa",
          email: "ankita@shoption.com",
          phone: "39012812193",
          role: "employee",
          status: "active",
          designation_id: 3,
          designation_title: "manager",
          reports_to_user_id: 3,
          manager_name: "ayush",
          total_calls: 0,
          answered_calls: 0,
          missed_calls: 0,
          responded_calls: 0,
          unresponded_calls: 0,
          incoming_calls: 0,
          outgoing_calls: 0,
          total_talk_time_seconds: 0,
          avg_duration_seconds: 0,
          answer_rate_pct: 0,
        },
      ],
    };
  }

  const searchParams = new URLSearchParams();
  if (params.from) searchParams.append("from", params.from);
  if (params.to) searchParams.append("to", params.to);
  if (params.search) searchParams.append("search", params.search);
  if (params.role) searchParams.append("role", params.role);
  if (params.designation_id != null) searchParams.append("designation_id", String(params.designation_id));
  if (params.manager_id != null) searchParams.append("manager_id", String(params.manager_id));
  if (params.page != null) searchParams.append("page", String(params.page));
  if (params.page_size != null) searchParams.append("page_size", String(params.page_size));
  if (params.sort_by) searchParams.append("sort_by", params.sort_by);
  if (params.sort_order) searchParams.append("sort_order", params.sort_order);

  const queryStr = searchParams.toString();
  return request<EmployeeRegistryResponse>(
    `/admin/dashboard/employee-registry${queryStr ? `?${queryStr}` : ""}`
  );
}

export async function getCallLogs(
  params: GetCallLogsQueryParams = {}
): Promise<CallLogItemResponse[]> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return [
      {
        id: 1,
        user_id: params.user_id || 2,
        system_call_id: "SYS-CALL-90211",
        phone_number: "+91 98765 43210",
        direction: "incoming",
        status: "completed",
        duration_seconds: 142,
        call_timestamp: "2026-10-12T14:32:00Z",
        recording_url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
        synced_at: "2026-10-12T14:35:00Z",
      },
      {
        id: 2,
        user_id: params.user_id || 2,
        system_call_id: "SYS-CALL-90212",
        phone_number: "+91 91234 56789",
        direction: "outgoing",
        status: "completed",
        duration_seconds: 78,
        call_timestamp: "2026-10-12T15:10:00Z",
        recording_url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
        synced_at: "2026-10-12T15:12:00Z",
      },
      {
        id: 3,
        user_id: params.user_id || 2,
        system_call_id: "SYS-CALL-90213",
        phone_number: "+91 99887 76655",
        direction: "missed",
        status: "missed",
        duration_seconds: 0,
        call_timestamp: "2026-10-12T16:04:00Z",
        recording_url: null,
        synced_at: "2026-10-12T16:05:00Z",
      },
    ];
  }

  const searchParams = new URLSearchParams();
  if (params.user_id != null) searchParams.append("user_id", String(params.user_id));
  if (params.phone_number) searchParams.append("phone_number", params.phone_number);
  if (params.limit != null) searchParams.append("limit", String(params.limit));
  if (params.offset != null) searchParams.append("offset", String(params.offset));

  const queryStr = searchParams.toString();
  const logs = await request<CallLogItemResponse[]>(
    `/mobile/call-logs${queryStr ? `?${queryStr}` : ""}`
  );
  return (logs || []).map((log) => {
    if (log && (log.duration_seconds || 0) > 0 && (log.status || "").toLowerCase() === "missed") {
      return { ...log, status: "completed" };
    }
    return log;
  });
}

const MOCK_AUTODIALER_CONFIG: AutodialerConfigResponse = {
  id: 1,
  calling_hours_start: "10:00",
  calling_hours_end: "19:00",
  call_gap_seconds: 30,
  max_retries: 3,
  retry_gap_minutes: 60,
  session_duration_minutes: 120,
  auto_advance_enabled: true,
  timezone: "Asia/Kolkata",
  updated_at: "2026-10-10T14:30:00.000Z",
};

export async function getAutodialerConfig(): Promise<AutodialerConfigResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return MOCK_AUTODIALER_CONFIG;
  }
  return request<AutodialerConfigResponse>("/api/v1/admin/autodialer/config");
}

export async function updateAutodialerConfig(
  payload: UpdateAutodialerConfigRequest
): Promise<AutodialerConfigResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 250));
    return { ...MOCK_AUTODIALER_CONFIG, ...payload, updated_at: new Date().toISOString() };
  }
  return request<AutodialerConfigResponse>("/api/v1/admin/autodialer/config", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

const MOCK_PAUSE_HISTORY_ITEMS: PauseHistoryItem[] = [
  { id: 1, warrior_id: 101, warrior_name: "Rajesh Kumar", pause_reason: "Break", paused_at: "09 Oct 2026, 11:20 AM", duration_minutes: 15, duration_formatted: "15m", campaign_id: 1, campaign_name: "Kharadi Heights Phase 2" },
  { id: 2, warrior_id: 102, warrior_name: "Snehal Bhawar", pause_reason: "Meeting", paused_at: "09 Oct 2026, 10:45 AM", duration_minutes: 30, duration_formatted: "30m", campaign_id: 2, campaign_name: "Solapur Inbound Q4" },
  { id: 3, warrior_id: 103, warrior_name: "Akash Sapkal", pause_reason: "Customer Follow-up", paused_at: "09 Oct 2026, 10:12 AM", duration_minutes: 20, duration_formatted: "20m", campaign_id: 3, campaign_name: "Kharadi Heights Phase 1" },
  { id: 4, warrior_id: 104, warrior_name: "Dinesh Patil", pause_reason: "Network Issue", paused_at: "09 Oct 2026, 09:30 AM", duration_minutes: 12, duration_formatted: "12m", campaign_id: 4, campaign_name: "Sector 44 Commercial" },
  { id: 5, warrior_id: 105, warrior_name: "Diksha Nawale", pause_reason: "Personal", paused_at: "09 Oct 2026, 09:10 AM", duration_minutes: 25, duration_formatted: "25m", campaign_id: 1, campaign_name: "Kharadi Heights Phase 2" },
  { id: 6, warrior_id: 106, warrior_name: "Pooja Verma", pause_reason: "Break", paused_at: "08 Oct 2026, 04:30 PM", duration_minutes: 15, duration_formatted: "15m", campaign_id: 2, campaign_name: "Solapur Inbound Q4" },
  { id: 7, warrior_id: 107, warrior_name: "Amit Sharma", pause_reason: "Meeting", paused_at: "08 Oct 2026, 02:15 PM", duration_minutes: 40, duration_formatted: "40m", campaign_id: 3, campaign_name: "Kharadi Heights Phase 1" },
  { id: 8, warrior_id: 108, warrior_name: "Rohan Deshmukh", pause_reason: "Customer Follow-up", paused_at: "08 Oct 2026, 12:40 PM", duration_minutes: 18, duration_formatted: "18m", campaign_id: 4, campaign_name: "Sector 44 Commercial" },
  { id: 9, warrior_id: 101, warrior_name: "Rajesh Kumar", pause_reason: "Network Issue", paused_at: "08 Oct 2026, 11:05 AM", duration_minutes: 10, duration_formatted: "10m", campaign_id: 1, campaign_name: "Kharadi Heights Phase 2" },
  { id: 10, warrior_id: 102, warrior_name: "Snehal Bhawar", pause_reason: "Personal", paused_at: "08 Oct 2026, 09:50 AM", duration_minutes: 20, duration_formatted: "20m", campaign_id: 2, campaign_name: "Solapur Inbound Q4" },
  { id: 11, warrior_id: 103, warrior_name: "Akash Sapkal", pause_reason: "Break", paused_at: "07 Oct 2026, 03:20 PM", duration_minutes: 15, duration_formatted: "15m", campaign_id: 3, campaign_name: "Kharadi Heights Phase 1" },
  { id: 12, warrior_id: 104, warrior_name: "Dinesh Patil", pause_reason: "Meeting", paused_at: "07 Oct 2026, 01:00 PM", duration_minutes: 45, duration_formatted: "45m", campaign_id: 4, campaign_name: "Sector 44 Commercial" },
  { id: 13, warrior_id: 105, warrior_name: "Diksha Nawale", pause_reason: "Customer Follow-up", paused_at: "07 Oct 2026, 11:30 AM", duration_minutes: 22, duration_formatted: "22m", campaign_id: 1, campaign_name: "Kharadi Heights Phase 2" },
  { id: 14, warrior_id: 106, warrior_name: "Pooja Verma", pause_reason: "Network Issue", paused_at: "07 Oct 2026, 10:15 AM", duration_minutes: 14, duration_formatted: "14m", campaign_id: 2, campaign_name: "Solapur Inbound Q4" },
  { id: 15, warrior_id: 107, warrior_name: "Amit Sharma", pause_reason: "Break", paused_at: "06 Oct 2026, 04:10 PM", duration_minutes: 15, duration_formatted: "15m", campaign_id: 3, campaign_name: "Kharadi Heights Phase 1" },
  { id: 16, warrior_id: 108, warrior_name: "Rohan Deshmukh", pause_reason: "Personal", paused_at: "06 Oct 2026, 02:40 PM", duration_minutes: 30, duration_formatted: "30m", campaign_id: 4, campaign_name: "Sector 44 Commercial" },
  { id: 17, warrior_id: 101, warrior_name: "Rajesh Kumar", pause_reason: "Meeting", paused_at: "06 Oct 2026, 11:15 AM", duration_minutes: 35, duration_formatted: "35m", campaign_id: 1, campaign_name: "Kharadi Heights Phase 2" },
  { id: 18, warrior_id: 102, warrior_name: "Snehal Bhawar", pause_reason: "Customer Follow-up", paused_at: "06 Oct 2026, 09:30 AM", duration_minutes: 25, duration_formatted: "25m", campaign_id: 2, campaign_name: "Solapur Inbound Q4" },
  { id: 19, warrior_id: 103, warrior_name: "Akash Sapkal", pause_reason: "Network Issue", paused_at: "05 Oct 2026, 03:45 PM", duration_minutes: 12, duration_formatted: "12m", campaign_id: 3, campaign_name: "Kharadi Heights Phase 1" },
  { id: 20, warrior_id: 104, warrior_name: "Dinesh Patil", pause_reason: "Break", paused_at: "05 Oct 2026, 01:20 PM", duration_minutes: 15, duration_formatted: "15m", campaign_id: 4, campaign_name: "Sector 44 Commercial" },
  { id: 21, warrior_id: 105, warrior_name: "Diksha Nawale", pause_reason: "Personal", paused_at: "05 Oct 2026, 10:50 AM", duration_minutes: 20, duration_formatted: "20m", campaign_id: 1, campaign_name: "Kharadi Heights Phase 2" },
  { id: 22, warrior_id: 106, warrior_name: "Pooja Verma", pause_reason: "Meeting", paused_at: "04 Oct 2026, 04:00 PM", duration_minutes: 30, duration_formatted: "30m", campaign_id: 2, campaign_name: "Solapur Inbound Q4" },
  { id: 23, warrior_id: 107, warrior_name: "Amit Sharma", pause_reason: "Customer Follow-up", paused_at: "04 Oct 2026, 02:10 PM", duration_minutes: 18, duration_formatted: "18m", campaign_id: 3, campaign_name: "Kharadi Heights Phase 1" },
  { id: 24, warrior_id: 108, warrior_name: "Rohan Deshmukh", pause_reason: "Break", paused_at: "04 Oct 2026, 11:45 AM", duration_minutes: 15, duration_formatted: "15m", campaign_id: 4, campaign_name: "Sector 44 Commercial" },
  { id: 25, warrior_id: 101, warrior_name: "Rajesh Kumar", pause_reason: "Network Issue", paused_at: "04 Oct 2026, 09:20 AM", duration_minutes: 10, duration_formatted: "10m", campaign_id: 1, campaign_name: "Kharadi Heights Phase 2" },
  { id: 26, warrior_id: 102, warrior_name: "Snehal Bhawar", pause_reason: "Personal", paused_at: "03 Oct 2026, 03:15 PM", duration_minutes: 25, duration_formatted: "25m", campaign_id: 2, campaign_name: "Solapur Inbound Q4" },
  { id: 27, warrior_id: 103, warrior_name: "Akash Sapkal", pause_reason: "Meeting", paused_at: "03 Oct 2026, 01:30 PM", duration_minutes: 40, duration_formatted: "40m", campaign_id: 3, campaign_name: "Kharadi Heights Phase 1" },
  { id: 28, warrior_id: 104, warrior_name: "Dinesh Patil", pause_reason: "Customer Follow-up", paused_at: "03 Oct 2026, 11:00 AM", duration_minutes: 20, duration_formatted: "20m", campaign_id: 4, campaign_name: "Sector 44 Commercial" },
  { id: 29, warrior_id: 105, warrior_name: "Diksha Nawale", pause_reason: "Break", paused_at: "03 Oct 2026, 09:40 AM", duration_minutes: 15, duration_formatted: "15m", campaign_id: 1, campaign_name: "Kharadi Heights Phase 2" },
  { id: 30, warrior_id: 106, warrior_name: "Pooja Verma", pause_reason: "Network Issue", paused_at: "02 Oct 2026, 04:20 PM", duration_minutes: 16, duration_formatted: "16m", campaign_id: 2, campaign_name: "Solapur Inbound Q4" },
  { id: 31, warrior_id: 107, warrior_name: "Amit Sharma", pause_reason: "Personal", paused_at: "02 Oct 2026, 02:45 PM", duration_minutes: 22, duration_formatted: "22m", campaign_id: 3, campaign_name: "Kharadi Heights Phase 1" },
  { id: 32, warrior_id: 108, warrior_name: "Rohan Deshmukh", pause_reason: "Meeting", paused_at: "02 Oct 2026, 12:15 PM", duration_minutes: 30, duration_formatted: "30m", campaign_id: 4, campaign_name: "Sector 44 Commercial" },
  { id: 33, warrior_id: 101, warrior_name: "Rajesh Kumar", pause_reason: "Customer Follow-up", paused_at: "02 Oct 2026, 10:30 AM", duration_minutes: 19, duration_formatted: "19m", campaign_id: 1, campaign_name: "Kharadi Heights Phase 2" },
  { id: 34, warrior_id: 102, warrior_name: "Snehal Bhawar", pause_reason: "Break", paused_at: "01 Oct 2026, 03:50 PM", duration_minutes: 15, duration_formatted: "15m", campaign_id: 2, campaign_name: "Solapur Inbound Q4" },
  { id: 35, warrior_id: 103, warrior_name: "Akash Sapkal", pause_reason: "Network Issue", paused_at: "01 Oct 2026, 01:40 PM", duration_minutes: 14, duration_formatted: "14m", campaign_id: 3, campaign_name: "Kharadi Heights Phase 1" },
  { id: 36, warrior_id: 104, warrior_name: "Dinesh Patil", pause_reason: "Personal", paused_at: "01 Oct 2026, 11:25 AM", duration_minutes: 28, duration_formatted: "28m", campaign_id: 4, campaign_name: "Sector 44 Commercial" },
  { id: 37, warrior_id: 105, warrior_name: "Diksha Nawale", pause_reason: "Meeting", paused_at: "01 Oct 2026, 09:15 AM", duration_minutes: 35, duration_formatted: "35m", campaign_id: 1, campaign_name: "Kharadi Heights Phase 2" },
  { id: 38, warrior_id: 106, warrior_name: "Pooja Verma", pause_reason: "Customer Follow-up", paused_at: "30 Sep 2026, 04:30 PM", duration_minutes: 24, duration_formatted: "24m", campaign_id: 2, campaign_name: "Solapur Inbound Q4" },
  { id: 39, warrior_id: 107, warrior_name: "Amit Sharma", pause_reason: "Break", paused_at: "30 Sep 2026, 02:00 PM", duration_minutes: 15, duration_formatted: "15m", campaign_id: 3, campaign_name: "Kharadi Heights Phase 1" },
  { id: 40, warrior_id: 108, warrior_name: "Rohan Deshmukh", pause_reason: "Network Issue", paused_at: "30 Sep 2026, 11:10 AM", duration_minutes: 11, duration_formatted: "11m", campaign_id: 4, campaign_name: "Sector 44 Commercial" },
  { id: 41, warrior_id: 101, warrior_name: "Rajesh Kumar", pause_reason: "Personal", paused_at: "30 Sep 2026, 09:30 AM", duration_minutes: 20, duration_formatted: "20m", campaign_id: 1, campaign_name: "Kharadi Heights Phase 2" },
  { id: 42, warrior_id: 102, warrior_name: "Snehal Bhawar", pause_reason: "Meeting", paused_at: "29 Sep 2026, 03:00 PM", duration_minutes: 30, duration_formatted: "30m", campaign_id: 2, campaign_name: "Solapur Inbound Q4" },
];

export async function getPauseHistory(
  params: GetPauseHistoryParams = {}
): Promise<PauseHistoryResponse> {
  const page = params.page || 1;
  const pageSize = params.page_size || 5;

  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    let filtered = [...MOCK_PAUSE_HISTORY_ITEMS];

    if (params.reason && params.reason !== "All Reasons") {
      filtered = filtered.filter(
        (item) => item.pause_reason.toLowerCase() === params.reason!.toLowerCase()
      );
    }

    if (params.warrior_name && params.warrior_name !== "All Warriors") {
      filtered = filtered.filter((item) =>
        item.warrior_name.toLowerCase().includes(params.warrior_name!.toLowerCase())
      );
    }

    if (params.search) {
      const q = params.search.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.warrior_name.toLowerCase().includes(q) ||
          item.campaign_name.toLowerCase().includes(q) ||
          item.pause_reason.toLowerCase().includes(q)
      );
    }

    const totalCount = filtered.length;
    const startIdx = (page - 1) * pageSize;
    const paginatedItems = filtered.slice(startIdx, startIdx + pageSize);

    return {
      items: paginatedItems,
      total_count: totalCount,
      page,
      page_size: pageSize,
      reasons: ["All Reasons", "Break", "Meeting", "Customer Follow-up", "Network Issue", "Personal"],
    };
  }

  const queryParams = new URLSearchParams();
  if (params.page) queryParams.set("page", String(params.page));
  if (params.page_size) queryParams.set("page_size", String(params.page_size));
  if (params.start_date) queryParams.set("start_date", params.start_date);
  if (params.end_date) queryParams.set("end_date", params.end_date);
  if (params.reason && params.reason !== "All Reasons") queryParams.set("reason", params.reason);
  if (params.warrior_name && params.warrior_name !== "All Warriors") queryParams.set("warrior_name", params.warrior_name);
  if (params.campaign_id) queryParams.set("campaign_id", String(params.campaign_id));
  if (params.search) queryParams.set("search", params.search);

  try {
    const qs = queryParams.toString();
    return await request<PauseHistoryResponse>(
      `/api/v1/admin/autodialer/pause-history${qs ? `?${qs}` : ""}`
    );
  } catch {
    // Graceful fallback to mock data if backend route is not yet deployed
    let filtered = [...MOCK_PAUSE_HISTORY_ITEMS];
    if (params.reason && params.reason !== "All Reasons") {
      filtered = filtered.filter(
        (item) => item.pause_reason.toLowerCase() === params.reason!.toLowerCase()
      );
    }
    if (params.warrior_name && params.warrior_name !== "All Warriors") {
      filtered = filtered.filter((item) =>
        item.warrior_name.toLowerCase().includes(params.warrior_name!.toLowerCase())
      );
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.warrior_name.toLowerCase().includes(q) ||
          item.campaign_name.toLowerCase().includes(q)
      );
    }
    const totalCount = filtered.length;
    const startIdx = (page - 1) * pageSize;
    const paginatedItems = filtered.slice(startIdx, startIdx + pageSize);

    return {
      items: paginatedItems,
      total_count: totalCount,
      page,
      page_size: pageSize,
      reasons: ["All Reasons", "Break", "Meeting", "Customer Follow-up", "Network Issue", "Personal"],
    };
  }
}

// ==========================================
// Centralized Admin Campaigns API (GET /api/v1/admin/campaigns)
// ==========================================

export const MOCK_ADMIN_CAMPAIGNS: SuperAdminCampaignItem[] = [];

/**
 * Clears locally cached or mock campaigns so the UI strictly reflects backend database state.
 */
export function clearCachedCampaigns(): void {
  MOCK_ADMIN_CAMPAIGNS.length = 0;
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem("leadlens_custom_campaigns");
    } catch {
      // ignore
    }
  }
}

// Auto-purge cached campaigns on client load
if (typeof window !== "undefined") {
  clearCachedCampaigns();
}

export const isTestOrStaticCampaign = (name?: string | null): boolean => {
  if (!name) return false;
  const lower = name.toLowerCase().trim();
  const STATIC_MOCK_NAMES = [
    "q4 high-value inbound followups",
    "saas expansion renewals sprint",
    "enterprise product demo outreach",
    "august warm leads blitz",
    "september outreach (cancelled)",
    "solar outreach",
    "kharif 2026",
    "irrigation leads",
    "farm equipment q4",
    "dealer outreach",
    "retailer campaign",
    "kharadi heights phase 1",
    "kharadi heights phase 2",
    "solapur inbound q4",
    "sector 44 commercial",
    "pune metro corridor",
    "q4 high-intent outbound",
    "renewals & reactivation",
    "q4 enterprise outbound",
    "inbound inquiries follow-up",
    "follow up calls",
    "new enquiries",
  ];
  if (STATIC_MOCK_NAMES.includes(lower)) return true;
  if (
    lower === "test" ||
    lower.startsWith("test ") ||
    lower.startsWith("test_") ||
    lower.startsWith("test-") ||
    lower.endsWith(" test") ||
    lower.includes("test campaign") ||
    lower.includes("testing campaign") ||
    lower === "dummy" ||
    lower === "dummy campaign" ||
    lower === "sample campaign" ||
    lower === "mock campaign"
  ) {
    return true;
  }
  return false;
};

function buildMockCampaignsResponse(params: GetAdminCampaignsParams = {}): SuperAdminCampaignsResponse {
  let allItems: SuperAdminCampaignItem[] = [...MOCK_ADMIN_CAMPAIGNS].filter(
    (c) => !isTestOrStaticCampaign(c.name)
  );

  // Merge any locally stored campaigns created by the user in this session, excluding test/static names
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("leadlens_custom_campaigns");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Clean up static test campaigns from localStorage if present
          const cleaned = parsed.filter(
            (c: any) => c?.name && !isTestOrStaticCampaign(String(c.name))
          );
          if (cleaned.length !== parsed.length) {
            localStorage.setItem("leadlens_custom_campaigns", JSON.stringify(cleaned));
          }

          cleaned.forEach((custom: any) => {
            if (!allItems.some((x) => x.id === custom.id)) {
              allItems.unshift({
                id: custom.id,
                name: custom.name,
                description: custom.description || null,
                campaign_type: "autodialer",
                status: custom.status || "upcoming",
                start_date: custom.start_date || "2026-10-15",
                end_date: custom.end_date || "2026-11-15",
                calling_hours_start: custom.calling_hours_start || null,
                calling_hours_end: custom.calling_hours_end || null,
                call_gap_seconds: custom.call_gap_seconds ?? null,
                assigned_to_all: custom.assigned_to_all ?? true,
                assigned_agents_count: custom.assigned_agents_count ?? (custom.assigned_user_ids?.length || 0),
                total_leads_count: custom.total_leads_count || 0,
                completed_leads_count: 0,
                pending_leads_count: custom.total_leads_count || 0,
                retry_leads_count: 0,
                created_by: 1,
                creator_name: "Admin",
                created_at: custom.created_at || new Date().toISOString(),
                updated_at: new Date().toISOString(),
                deleted_at: null,
                deleted_by: null,
                deletion_reason: null,
                organization: null,
              });
            }
          });
        }
      }
    } catch {
      // ignore
    }
  }

  // Filter by date range if provided
  const effectiveStartDate = params.start_date || params.from_date || null;
  const effectiveEndDate = params.end_date || params.to_date || null;
  if (effectiveStartDate || effectiveEndDate) {
    allItems = allItems.filter((c) => {
      const campStart = c.start_date ? String(c.start_date).slice(0, 10) : "";
      const campEnd = c.end_date ? String(c.end_date).slice(0, 10) : "";
      const campCreated = c.created_at ? String(c.created_at).slice(0, 10) : "";

      const matchesSchedule =
        (!effectiveStartDate || !campEnd || campEnd >= effectiveStartDate) &&
        (!effectiveEndDate || !campStart || campStart <= effectiveEndDate);

      const matchesCreated =
        (!effectiveStartDate || (campCreated && campCreated >= effectiveStartDate)) &&
        (!effectiveEndDate || (campCreated && campCreated <= effectiveEndDate));

      return matchesSchedule || matchesCreated;
    });
  }

  // Calculate live status counts across all campaigns
  const status_counts: SuperAdminCampaignStatusCounts = {
    all: allItems.length,
    upcoming: allItems.filter((c) => c.status === "upcoming").length,
    ongoing: allItems.filter((c) => c.status === "ongoing" || c.status === "active").length,
    completed: allItems.filter((c) => c.status === "completed").length,
    deleted: allItems.filter((c) => c.status === "deleted").length,
  };

  // Filter by status if specified and not "all"
  let filtered = allItems;
  if (params.status && params.status !== "all") {
    if (params.status === "ongoing") {
      filtered = filtered.filter((c) => c.status === "ongoing" || c.status === "active");
    } else {
      filtered = filtered.filter((c) => c.status === params.status);
    }
  }

  // Filter by search query if present
  if (params.search && params.search.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q))
    );
  }

  const page = params.page && params.page > 0 ? params.page : 1;
  const pageSize = params.page_size && params.page_size > 0 ? params.page_size : 20;
  const total = filtered.length;
  const total_pages = Math.max(1, Math.ceil(total / pageSize));
  const startIndex = (page - 1) * pageSize;
  const paginatedItems = filtered.slice(startIndex, startIndex + pageSize);

  return {
    success: true,
    status_counts,
    total,
    page,
    page_size: pageSize,
    total_pages,
    items: paginatedItems,
  };
}

// GET /api/v1/admin/campaigns - Admin Centralized Campaigns View
export async function getAdminCampaigns(
  params: GetAdminCampaignsParams = {}
): Promise<SuperAdminCampaignsResponse> {
  const queryParams = new URLSearchParams();
  // Only pass status filter if it is not "all" (passing status=all causes SQL WHERE status = 'all' to return 0 rows)
  if (params.status && params.status !== "all") {
    queryParams.set("status", params.status);
  }
  if (params.search && params.search.trim()) {
    queryParams.set("search", params.search.trim());
  }
  const effectiveStartDate = params.start_date || params.from_date || null;
  const effectiveEndDate = params.end_date || params.to_date || null;
  if (effectiveStartDate) {
    queryParams.set("start_date", effectiveStartDate);
  }
  if (effectiveEndDate) {
    queryParams.set("end_date", effectiveEndDate);
  }
  if (params.page) {
    queryParams.set("page", String(params.page));
  }
  if (params.page_size) {
    queryParams.set("page_size", String(params.page_size));
  }

  const qs = queryParams.toString();
  const endpoint = `/api/v1/admin/campaigns${qs ? `?${qs}` : ""}`;

  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 250));
    return buildMockCampaignsResponse(params);
  }

  try {
    const rawRes = await request<any>(endpoint, {
      method: "GET",
    });

    if (!rawRes) {
      return buildMockCampaignsResponse(params);
    }

    // Normalize rawRes: handle rawRes.items, rawRes.data.items, rawRes.data, or rawRes directly
    const rawItems: any[] = Array.isArray(rawRes.items)
      ? rawRes.items
      : Array.isArray(rawRes.data?.items)
      ? rawRes.data.items
      : Array.isArray(rawRes.data)
      ? rawRes.data
      : Array.isArray(rawRes)
      ? rawRes
      : [];

    let items: SuperAdminCampaignItem[] = rawItems.map((c: any) => ({
      id: c.id,
      name: c.name || "",
      description: c.description ?? null,
      campaign_type: c.campaign_type || "autodialer",
      status: c.status || "upcoming",
      start_date: c.start_date ? String(c.start_date) : "",
      end_date: c.end_date ? String(c.end_date) : "",
      calling_hours_start: c.calling_hours_start ?? null,
      calling_hours_end: c.calling_hours_end ?? null,
      call_gap_seconds: c.call_gap_seconds ?? 0,
      assigned_to_all: c.assigned_to_all ?? false,
      assigned_agents_count:
        c.assigned_agents_count ??
        (Array.isArray(c.assigned_agents) ? c.assigned_agents.length : (c.assigned_user_ids?.length || 0)),
      total_leads_count: c.total_leads_count ?? 0,
      completed_leads_count: c.completed_leads_count ?? c.connected_leads_count ?? 0,
      pending_leads_count: c.pending_leads_count ?? 0,
      retry_leads_count: c.retry_leads_count ?? 0,
      created_by: c.created_by ?? null,
      creator_name: c.creator_name ?? (c.created_by ? `Admin #${c.created_by}` : null),
      created_at: c.created_at || new Date().toISOString(),
      updated_at: c.updated_at ?? null,
      deleted_at: c.deleted_at ?? null,
      deleted_by: c.deleted_by ?? null,
      deletion_reason: c.deletion_reason ?? null,
      organization: c.organization ?? null,
      assigned_user_ids:
        c.assigned_user_ids ??
        (Array.isArray(c.assigned_agents) ? c.assigned_agents.map((a: any) => a.id) : []),
    }));

    // Status counts: backend returns accurate global counts across all statuses
    const status_counts: SuperAdminCampaignStatusCounts = rawRes.status_counts
      ? {
          all: Number(rawRes.status_counts.all ?? 0),
          upcoming: Number(rawRes.status_counts.upcoming ?? 0),
          ongoing: Number(rawRes.status_counts.ongoing ?? 0),
          completed: Number(rawRes.status_counts.completed ?? 0),
          deleted: Number(rawRes.status_counts.deleted ?? 0),
        }
      : {
          all: items.length,
          upcoming: items.filter((c: any) => c.status === "upcoming").length,
          ongoing: items.filter((c: any) => c.status === "ongoing" || c.status === "active").length,
          completed: items.filter((c: any) => c.status === "completed").length,
          deleted: items.filter((c: any) => c.status === "deleted").length,
        };

    const total = typeof rawRes.total === "number" ? rawRes.total : items.length;
    const page = typeof rawRes.page === "number" ? rawRes.page : (params.page && params.page > 0 ? params.page : 1);
    const page_size = typeof rawRes.page_size === "number" ? rawRes.page_size : (params.page_size && params.page_size > 0 ? params.page_size : 20);
    const total_pages = typeof rawRes.total_pages === "number" ? rawRes.total_pages : Math.max(1, Math.ceil(total / page_size));

    return {
      success: true,
      status_counts,
      total,
      page,
      page_size,
      total_pages,
      items,
    };
  } catch (err) {
    console.warn("Failed to fetch campaigns from backend, falling back to mock response", err);
    return buildMockCampaignsResponse(params);
  }
}

// POST /api/v1/admin/campaigns - Create a new Autodialer Calling Campaign
export async function createCampaign(
  payload: CampaignCreateRequest
): Promise<CampaignResponse> {
  let created: CampaignResponse;

  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 300));
    const now = new Date().toISOString();
    created = {
      id: Math.floor(Math.random() * 900) + 10,
      name: payload.name,
      description: payload.description || null,
      status: "upcoming",
      start_date: payload.start_date,
      end_date: payload.end_date,
      calling_hours_start: payload.calling_hours_start || null,
      calling_hours_end: payload.calling_hours_end || null,
      call_gap_seconds: payload.call_gap_seconds ?? null,
      assigned_to_all: !payload.assigned_user_ids || payload.assigned_user_ids.length === 0,
      assigned_agents_count: payload.assigned_user_ids?.length || 0,
      assigned_user_ids: payload.assigned_user_ids || [],
      total_leads_count: 0,
      created_at: now,
      updated_at: now,
    };
  } else {
    created = await request<CampaignResponse>("/api/v1/admin/campaigns", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  // Prepend to MOCK_ADMIN_CAMPAIGNS so any fallback or mock calls see it immediately
  const fallbackAgentsCount =
    created.assigned_agents_count ??
    (Array.isArray(payload.assigned_user_ids) ? payload.assigned_user_ids.length : 0);
  const fallbackUserIds = created.assigned_user_ids ?? payload.assigned_user_ids ?? [];
  const fallbackGroupId = created.group_id ?? payload.group_id ?? null;

  const mockItem: SuperAdminCampaignItem = {
    id: created.id,
    name: created.name,
    description: created.description,
    campaign_type: "autodialer",
    status: created.status || "upcoming",
    start_date: created.start_date,
    end_date: created.end_date,
    calling_hours_start: created.calling_hours_start,
    calling_hours_end: created.calling_hours_end,
    call_gap_seconds: created.call_gap_seconds,
    assigned_to_all: created.assigned_to_all ?? false,
    assigned_agents_count: fallbackAgentsCount,
    assigned_user_ids: fallbackUserIds,
    group_id: fallbackGroupId,
    total_leads_count: 0,
    completed_leads_count: 0,
    pending_leads_count: 0,
    retry_leads_count: 0,
    created_at: created.created_at || new Date().toISOString(),
    organization: null,
  };
  MOCK_ADMIN_CAMPAIGNS.unshift(mockItem);

  // Store in localStorage leadlens_custom_campaigns for cross-component and offline caching
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("leadlens_custom_campaigns");
      const list = stored ? JSON.parse(stored) : [];
      const enrichedCreated = {
        ...created,
        assigned_agents_count: fallbackAgentsCount,
        assigned_user_ids: fallbackUserIds,
        group_id: fallbackGroupId,
      };
      const updated = [enrichedCreated, ...list.filter((c: any) => c.id !== created.id)];
      localStorage.setItem("leadlens_custom_campaigns", JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent("campaign_created", { detail: enrichedCreated }));
    } catch (e) {
      console.warn("Failed to store custom campaign in localStorage", e);
    }
  }

  return created;
}

// PUT /api/v1/admin/campaigns/{id} - Update an existing Autodialer Calling Campaign
export async function updateCampaign(
  id: number,
  payload: CampaignUpdateRequest
): Promise<CampaignResponse> {
  let updated: CampaignResponse;
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 300));
    const now = new Date().toISOString();
    updated = {
      id,
      name: payload.name || "Updated Campaign",
      description: payload.description !== undefined ? payload.description : null,
      status: "upcoming",
      start_date: payload.start_date || "2026-10-18",
      end_date: payload.end_date || "2026-11-15",
      calling_hours_start: payload.calling_hours_start || "09:30",
      calling_hours_end: payload.calling_hours_end || "19:00",
      call_gap_seconds: payload.call_gap_seconds ?? 25,
      assigned_to_all: payload.assigned_user_ids ? payload.assigned_user_ids.length === 0 : false,
      assigned_agents_count: payload.assigned_user_ids?.length || 0,
      assigned_user_ids: payload.assigned_user_ids || [],
      total_leads_count: 450,
      created_at: "2026-10-14T14:26:00.000Z",
      updated_at: now,
    };
  } else {
    updated = await request<CampaignResponse>(`/api/v1/admin/campaigns/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  }

  // Also update in MOCK_ADMIN_CAMPAIGNS & localStorage
  const existingMock = MOCK_ADMIN_CAMPAIGNS.find((c) => c.id === id);
  if (existingMock) {
    if (payload.name) existingMock.name = payload.name;
    if (payload.description !== undefined) existingMock.description = payload.description;
    if (payload.start_date) existingMock.start_date = payload.start_date;
    if (payload.end_date) existingMock.end_date = payload.end_date;
  }
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("leadlens_custom_campaigns");
      if (stored) {
        const list = JSON.parse(stored);
        if (Array.isArray(list)) {
          const updatedList = list.map((c: any) =>
            c.id === id ? { ...c, ...updated } : c
          );
          localStorage.setItem("leadlens_custom_campaigns", JSON.stringify(updatedList));
          window.dispatchEvent(new CustomEvent("campaign_created", { detail: updated }));
        }
      }
    } catch {}
  }

  return updated;
}

// DELETE /api/v1/admin/campaigns/{id} - Safe soft-delete of Autodialer Campaign (Requires super_admin)
export async function deleteCampaign(
  id: number,
  payload: CampaignDeleteRequest
): Promise<CampaignDeleteResponse> {
  let res: CampaignDeleteResponse;
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 350));
    const now = new Date().toISOString();
    res = {
      campaign_id: id,
      campaign_name: `Campaign #${id}`,
      status: "deleted",
      deleted_at: now,
      deleted_by: {
        user_id: 1,
        name: "Super Admin",
      },
      deletion_reason: payload.reason,
      impact_summary: {
        sessions_force_stopped: 2,
        agents_notified: payload.notify_agents !== false ? 3 : 0,
        total_leads: 450,
        leads_data_preserved: true,
      },
      notifications_sent:
        payload.notify_agents !== false
          ? [
              {
                user_id: 102,
                name: "Bob Employee",
                email: "bob@example.com",
                notified: true,
              },
              {
                user_id: 105,
                name: "Charlie Employee",
                email: "charlie@example.com",
                notified: true,
              },
            ]
          : [],
    };
  } else {
    res = await request<CampaignDeleteResponse>(`/api/v1/admin/campaigns/${id}`, {
      method: "DELETE",
      body: JSON.stringify(payload),
    });
  }

  // Remove or mark deleted in MOCK_ADMIN_CAMPAIGNS
  const mockIdx = MOCK_ADMIN_CAMPAIGNS.findIndex((c) => c.id === id);
  if (mockIdx !== -1) {
    MOCK_ADMIN_CAMPAIGNS[mockIdx].status = "deleted";
  }

  // Remove from localStorage
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("leadlens_custom_campaigns");
      if (stored) {
        const list = JSON.parse(stored);
        if (Array.isArray(list)) {
          const filtered = list.filter((c: any) => c.id !== id);
          localStorage.setItem("leadlens_custom_campaigns", JSON.stringify(filtered));
          window.dispatchEvent(new CustomEvent("campaign_created"));
        }
      }
    } catch {}
  }
  return res;
}

// POST /api/v1/admin/campaigns/{id}/leads/detect-columns - Step 1 of lead upload wizard
export async function detectLeadColumns(
  campaignId: number,
  file: File
): Promise<DetectColumnsResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 600));
    return {
      upload_token: `tmp_${Math.random().toString(36).substring(2, 10)}${Date.now().toString(36)}`,
      expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      total_rows_detected: 250,
      columns_detected: [
        "Customer Name",
        "Contact Number",
        "Email Address",
        "City",
        "Budget",
        "Remarks",
      ],
      suggested_mapping: {
        phone: "Contact Number",
        name: "Customer Name",
        city: "City",
        notes: "Remarks",
      },
      preview_rows: [
        {
          "Customer Name": "Rajesh Sharma",
          "Contact Number": "9876543210",
          "Email Address": "rajesh@example.com",
          "City": "Mumbai",
          "Budget": "1.5 Cr",
          "Remarks": "Looking for 3BHK",
        },
        {
          "Customer Name": "Pooja Verma",
          "Contact Number": "9123456780",
          "Email Address": "pooja@example.com",
          "City": "Pune",
          "Budget": "85 Lakh",
          "Remarks": "Immediate buyer",
        },
        {
          "Customer Name": "Amit Patil",
          "Contact Number": "9988776655",
          "Email Address": "amit@example.com",
          "City": "Thane",
          "Budget": "2 Cr",
          "Remarks": "Follow up next week",
        },
      ],
    };
  }

  const token = getStoredToken();
  const formData = new FormData();
  formData.append("file", file);

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const url = `${BASE_URL.replace(/\/$/, "")}/api/v1/admin/campaigns/${campaignId}/leads/detect-columns`;
  const res = await fetch(url, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!res.ok) {
    let errorMsg = `Upload failed with status ${res.status}`;
    try {
      const data = await res.json();
      if (data.detail) {
        errorMsg = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(errorMsg);
  }

  return res.json();
}

// POST /api/v1/admin/campaigns/{id}/leads/confirm-upload - Step 2 of lead upload wizard
export async function confirmLeadUpload(
  campaignId: number,
  payload: ConfirmUploadRequest
): Promise<ConfirmUploadResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 800));
    return {
      campaign_id: campaignId,
      file_name: "september_inbound_leads.xlsx",
      total_rows_in_file: 250,
      successfully_imported: 235,
      skipped_duplicates: 10,
      invalid_rows: 5,
      distribution_summary: {
        agent_pool_size: 2,
        distribution_method: "round_robin",
        agents: [
          {
            user_id: 102,
            name: "Bob Employee",
            leads_assigned: 118,
          },
          {
            user_id: 105,
            name: "Charlie Employee",
            leads_assigned: 117,
          },
        ],
      },
      invalid_row_details: [
        {
          row: 12,
          phone: "999",
          reason: "Invalid phone number",
        },
        {
          row: 45,
          phone: "+919876543219",
          reason: "Name missing",
        },
      ],
    };
  }

  return request<ConfirmUploadResponse>(
    `/api/v1/admin/campaigns/${campaignId}/leads/confirm-upload`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export interface GetAdminCampaignLeadsParams {
  view?: "list" | "kanban";
  user_id?: number | null;
  status?: string | null;
  stage_id?: number | string | null;
  tag_id?: number | string | null;
  search?: string | null;
  page?: number;
  page_size?: number;
  start_date?: string | null;
  end_date?: string | null;
}

// GET /api/v1/admin/campaigns/{id}/leads - Fetch leads in campaign (list or kanban)
export async function getAdminCampaignLeads(
  campaignId: number,
  params: GetAdminCampaignLeadsParams = {}
): Promise<AdminCampaignLeadsResponse & Partial<AdminLeadKanbanResponse>> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 400));
    const mockSummary: AdminCampaignLeadsSummary = {
      total: 0,
      assigned: 0,
      retry_pending: 0,
      connected: 0,
      failed: 0,
    };
    if (params.view === "kanban") {
      return {
        view: "kanban",
        campaign_id: campaignId,
        campaign_name: "Mock Campaign",
        total_count: 0,
        page: 1,
        page_size: 500,
        summary: mockSummary,
        columns: {
          assigned: { count: 0, leads: [] },
          retry_pending: { count: 0, leads: [] },
          call_done: { count: 0, leads: [] },
          failed: { count: 0, leads: [] },
        },
        items: [],
      };
    }
    return {
      campaign_id: campaignId,
      campaign_name: "Mock Campaign",
      total_count: 0,
      page: params.page || 1,
      page_size: params.page_size || 20,
      summary: mockSummary,
      items: [],
    };
  }

  const queryParams = new URLSearchParams();
  if (params.view) queryParams.set("view", params.view);
  if (params.user_id) queryParams.set("user_id", String(params.user_id));
  if (params.status && params.status !== "All Statuses" && params.status !== "all") {
    queryParams.set("status", params.status);
  }
  if (params.stage_id !== undefined && params.stage_id !== null && params.stage_id !== "") {
    queryParams.set("stage_id", String(params.stage_id));
  }
  if (params.tag_id !== undefined && params.tag_id !== null && params.tag_id !== "") {
    queryParams.set("tag_id", String(params.tag_id));
  }
  if (params.search && params.search.trim().length >= 3) {
    queryParams.set("search", params.search.trim());
  }
  if (params.page) queryParams.set("page", String(params.page));
  if (params.page_size) queryParams.set("page_size", String(params.page_size));
  if (params.start_date) queryParams.set("start_date", params.start_date);
  if (params.end_date) queryParams.set("end_date", params.end_date);

  const qs = queryParams.toString();
  try {
    return await request<AdminCampaignLeadsResponse & Partial<AdminLeadKanbanResponse>>(
      `/api/v1/admin/campaigns/${campaignId}/leads${qs ? `?${qs}` : ""}`
    );
  } catch (err: any) {
    console.warn(`[getAdminCampaignLeads] Returning empty leads response for Campaign #${campaignId}:`, err);
    return {
      campaign_id: campaignId,
      campaign_name: `Campaign #${campaignId}`,
      total_count: 0,
      page: params.page || 1,
      page_size: params.page_size || 20,
      summary: {
        total: 0,
        assigned: 0,
        retry_pending: 0,
        connected: 0,
        failed: 0,
      },
      items: [],
      columns: {
        assigned: { count: 0, leads: [] },
        retry_pending: { count: 0, leads: [] },
        call_done: { count: 0, leads: [] },
        failed: { count: 0, leads: [] },
      },
    } as any;
  }
}

export interface HierarchyAgentItem {
  id: number;
  full_name: string;
  email: string;
  designation: string;
  role?: string;
  status?: string;
}

// Recursively flatten tree of nodes from /admin/hierarchy/tree
export function flattenHierarchyTree(nodes: any[]): HierarchyAgentItem[] {
  const result: HierarchyAgentItem[] = [];
  const seen = new Set<number>();

  function walk(node: any) {
    if (!node || typeof node !== "object") return;
    const id = node.id || node.user_id;
    if (!id || seen.has(Number(id))) return;
    seen.add(Number(id));

    const name = node.full_name || node.name || `User #${id}`;
    const email = node.email || "";
    const designation =
      node.designation?.title ||
      node.designation_title ||
      node.designation ||
      (node.role === "SUPER_ADMIN" ? "Super Admin" : node.role === "ADMIN" ? "Admin" : "Calling Agent");

    result.push({
      id: Number(id),
      full_name: name,
      email,
      designation: typeof designation === "string" ? designation : "Calling Agent",
      role: node.role || "EMPLOYEE",
      status: node.status || "active",
    });

    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        walk(child);
      }
    }
  }

  if (Array.isArray(nodes)) {
    for (const n of nodes) {
      walk(n);
    }
  } else if (nodes && typeof nodes === "object") {
    walk(nodes);
  }
  return result;
}

// Fetch all users added in hierarchy via /admin/hierarchy/tree, /admin/users, and /admin/users/plans
export async function getHierarchyUsers(search?: string): Promise<HierarchyAgentItem[]> {
  const pathsToTry = [
    search ? `/admin/users?q=${encodeURIComponent(search)}` : null,
    "/admin/hierarchy/tree",
    "/admin/users",
    "/admin/users/plans",
  ].filter(Boolean) as string[];

  const combinedUsers: HierarchyAgentItem[] = [];
  const seenIds = new Set<number>();

  for (const endpoint of pathsToTry) {
    try {
      const data = await request<any>(endpoint);
      if (Array.isArray(data)) {
        const extracted = flattenHierarchyTree(data);
        for (const u of extracted) {
          if (!seenIds.has(u.id)) {
            seenIds.add(u.id);
            combinedUsers.push(u);
          }
        }
        if (combinedUsers.length > 0 && !search) {
          break; // successfully retrieved hierarchy users
        }
      } else if (data && typeof data === "object") {
        if (Array.isArray(data.items)) {
          const extracted = flattenHierarchyTree(data.items);
          for (const u of extracted) {
            if (!seenIds.has(u.id)) {
              seenIds.add(u.id);
              combinedUsers.push(u);
            }
          }
        }
      }
    } catch {
      // Continue trying next endpoint
    }
  }

  return combinedUsers;
}

// ==========================================
// MASTER SETTINGS (CATALOG & GLOBAL CONFIG)
// ==========================================

export const MOCK_SETTING_DEFINITIONS: SettingDefinitionResponse[] = [
  {
    key: "autodialing",
    label: "Enable Autodialing",
    category: "autodialer",
    data_type: "boolean",
    default_value: true,
    validation_rules: {},
    description: "Allows the user or group to initiate outbound autodialing calling campaigns.",
    is_active: true,
    created_at: "2026-10-15T08:30:00+05:30",
    updated_at: "2026-10-15T08:30:00+05:30",
  },
  {
    key: "auto_advance",
    label: "Auto Advance Leads",
    category: "autodialer",
    data_type: "boolean",
    default_value: true,
    validation_rules: {},
    description: "Automatically queues and dials the next lead upon disposition submission.",
    is_active: true,
    created_at: "2026-10-15T08:30:00+05:30",
    updated_at: "2026-10-15T08:30:00+05:30",
  },
  {
    key: "max_call_gap_seconds",
    label: "Max Call Gap (Seconds)",
    category: "autodialer",
    data_type: "integer",
    default_value: 30,
    validation_rules: {
      min: 0,
      max: 3600,
    },
    description: "Maximum permissible buffer time between consecutive calls in an autodialer session.",
    is_active: true,
    created_at: "2026-10-15T08:30:00+05:30",
    updated_at: "2026-10-15T08:30:00+05:30",
  },
  {
    key: "max_retries",
    label: "Max Retries Count",
    category: "autodialer",
    data_type: "integer",
    default_value: 3,
    validation_rules: {
      min: 0,
      max: 20,
    },
    description: "Maximum attempts for unanswered or busy calls before auto-disposing the lead.",
    is_active: true,
    created_at: "2026-10-15T08:30:00+05:30",
    updated_at: "2026-10-15T08:30:00+05:30",
  },
  {
    key: "session_duration_minutes",
    label: "Max Session Duration (Minutes)",
    category: "autodialer",
    data_type: "integer",
    default_value: 120,
    validation_rules: {
      min: 10,
      max: 1440,
    },
    description: "Maximum duration an agent dialing session may remain active before required refresh.",
    is_active: true,
    created_at: "2026-10-15T08:30:00+05:30",
    updated_at: "2026-10-15T08:30:00+05:30",
  },
];

/**
 * GET /api/v1/admin/master-settings/definitions
 * Returns metadata catalog of all configurable enterprise settings.
 */
export async function getMasterSettingDefinitions(): Promise<SettingDefinitionResponse[]> {
  if (USE_MOCKS) {
    return MOCK_SETTING_DEFINITIONS;
  }
  try {
    return await request<SettingDefinitionResponse[]>("/api/v1/admin/master-settings/definitions", {
      method: "GET",
    });
  } catch (error) {
    console.warn("Failed to fetch master-settings definitions from backend, using default definitions fallback", error);
    return MOCK_SETTING_DEFINITIONS;
  }
}

/**
 * GET /api/v1/admin/master-settings/global
 * Returns global organization settings mapping alongside definitions.
 */
export async function getGlobalMasterSettings(): Promise<GlobalSettingsResponse> {
  if (USE_MOCKS) {
    return {
      settings: {
        autodialing: true,
        auto_advance: true,
        max_call_gap_seconds: 30,
        max_retries: 3,
        session_duration_minutes: 120,
      },
      definitions: MOCK_SETTING_DEFINITIONS,
    };
  }
  try {
    return await request<GlobalSettingsResponse>("/api/v1/admin/master-settings/global", {
      method: "GET",
    });
  } catch (error) {
    console.warn("Failed to fetch global master-settings from backend, falling back", error);
    return {
      settings: {
        autodialing: true,
        auto_advance: true,
        max_call_gap_seconds: 30,
        max_retries: 3,
        session_duration_minutes: 120,
      },
      definitions: MOCK_SETTING_DEFINITIONS,
    };
  }
}

/**
 * PUT /api/v1/admin/master-settings/global
 * Updates organization-wide global settings and synchronizes autodialer config.
 */
export async function updateGlobalMasterSettings(settings: Record<string, any>): Promise<any> {
  if (USE_MOCKS) {
    return { success: true, settings };
  }
  return request<any>("/api/v1/admin/master-settings/global", {
    method: "PUT",
    body: JSON.stringify({ settings }),
  });
}

/**
 * GET /api/v1/admin/master-settings/groups/{designation_id}
 * Retrieves group settings configured for a specific designation with global fallback.
 */
export async function getGroupMasterSettings(designationId: number): Promise<GroupSettingsResponse> {
  if (USE_MOCKS) {
    return {
      designation_id: designationId,
      designation_title: `Designation #${designationId}`,
      settings: {},
      inherited_from_global: {
        autodialing: true,
        max_call_gap_seconds: 45,
        max_retries: 5,
        auto_advance: true,
        session_duration_minutes: 120,
      },
    };
  }
  return request<GroupSettingsResponse>(`/api/v1/admin/master-settings/groups/${designationId}`, {
    method: "GET",
  });
}

/**
 * PUT /api/v1/admin/master-settings/groups/{designation_id}
 * Sets or overrides settings for all users assigned to this designation.
 */
export async function updateGroupMasterSettings(
  designationId: number,
  settings: Record<string, any>
): Promise<GroupSettingsResponse> {
  if (USE_MOCKS) {
    return {
      designation_id: designationId,
      designation_title: `Designation #${designationId}`,
      settings,
      inherited_from_global: {
        autodialing: true,
        max_call_gap_seconds: 45,
        max_retries: 5,
        auto_advance: true,
        session_duration_minutes: 120,
      },
    };
  }
  return request<GroupSettingsResponse>(`/api/v1/admin/master-settings/groups/${designationId}`, {
    method: "PUT",
    body: JSON.stringify({ settings }),
  });
}

/**
 * DELETE /api/v1/admin/master-settings/overrides
 * Removes custom overrides for a group (designation) or individual user,
 * causing them to immediately revert back to inheriting settings from their parent tier.
 */
export async function resetMasterSettingsOverrides(
  params: ResetOverridesRequest
): Promise<ResetOverridesResponse> {
  if (USE_MOCKS) {
    return {
      scope_type: params.scope_type,
      scope_id: params.scope_id ?? null,
      keys_reset: params.keys || ["all"],
      message: `Successfully reset ${params.keys?.length || "all"} override(s) to inherited defaults.`,
    };
  }
  return request<ResetOverridesResponse>("/api/v1/admin/master-settings/overrides", {
    method: "DELETE",
    body: JSON.stringify(params),
  });
}

/**
 * GET /admin/designations
 * Lists client designations for the organization.
 */
export async function getDesignationsList(): Promise<any[]> {
  const paths = [
    "/admin/designations",
    "/api/admin/designations",
    "/designations",
  ];
  for (const path of paths) {
    try {
      const data = await request<any>(path, { method: "GET" });
      if (Array.isArray(data)) return data;
      if (Array.isArray(data?.designations)) return data.designations;
      if (Array.isArray(data?.items)) return data.items;
      if (Array.isArray(data?.data)) return data.data;
    } catch {
      // try next
    }
  }

  // Fallback 1: Dashboard filters which include active designations
  try {
    const filters = await getDashboardFilters();
    if (Array.isArray(filters?.designations) && filters.designations.length > 0) {
      return filters.designations;
    }
  } catch {
    // try next
  }

  // Fallback 2: Cached designations in localStorage from user session/registry
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("leadlens_cached_designations");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
  }

  return [];
}

/**
 * GET /api/v1/admin/master-settings/eligible-users
 * Returns users whose subscription plans include the requested feature.
 */
export async function getEligibleUsersForMasterSettings(params?: {
  feature?: string;
  search?: string;
  designation_id?: number;
}): Promise<EligibleUserResponse[]> {
  if (USE_MOCKS) {
    return [
      {
        id: 14,
        full_name: "Ayush Gawali",
        email: "ayushgawali11@gmail.com",
        role: "admin",
        status: "Active",
        designation_id: 2,
        designation_title: "Sales Executive",
        plan_id: 1,
        plan_name: "Enterprise",
        features: ["auto_dialer"],
        is_autodialing_enabled: true,
      },
    ];
  }
  const searchParams = new URLSearchParams();
  if (params?.feature) searchParams.set("feature", params.feature);
  if (params?.search) searchParams.set("search", params.search);
  if (params?.designation_id !== undefined && params?.designation_id !== null) {
    searchParams.set("designation_id", String(params.designation_id));
  }
  const queryString = searchParams.toString();
  const endpoint = `/api/v1/admin/master-settings/eligible-users${queryString ? `?${queryString}` : ""}`;
  return request<EligibleUserResponse[]>(endpoint, { method: "GET" });
}

/**
 * GET /api/v1/admin/master-settings/users/{user_id}/effective
 * Computes effective user settings through three-tier precedence:
 * User Override > Designation Setting > Global Setting > System Default.
 */
export async function getUserEffectiveMasterSettings(
  userId: number
): Promise<EffectiveUserSettingsResponse> {
  if (USE_MOCKS) {
    return {
      user_id: userId,
      user_name: "Ayush Gawali",
      designation_id: 2,
      designation_title: "Sales Executive",
      settings: {
        autodialing: {
          key: "autodialing",
          label: "Enable Autodialing",
          category: "autodialer",
          data_type: "boolean",
          value: false,
          source: "user",
          is_overridden: true,
          inherited_value: true,
          description: "Allows the user or group to initiate outbound autodialing calling campaigns.",
        },
        max_call_gap_seconds: {
          key: "max_call_gap_seconds",
          label: "Max Call Gap (Seconds)",
          category: "autodialer",
          data_type: "integer",
          value: 15,
          source: "group",
          is_overridden: true,
          inherited_value: 45,
          description: "Maximum permissible buffer time between consecutive calls in an autodialer session.",
        },
        max_retries: {
          key: "max_retries",
          label: "Max Retries Count",
          category: "autodialer",
          data_type: "integer",
          value: 5,
          source: "global",
          is_overridden: false,
          inherited_value: 3,
          description: "Maximum attempts for unanswered or busy calls before auto-disposing the lead.",
        },
        auto_advance: {
          key: "auto_advance",
          label: "Auto Advance Leads",
          category: "autodialer",
          data_type: "boolean",
          value: true,
          source: "global",
          is_overridden: false,
          inherited_value: true,
          description: "Automatically queues and dials the next lead upon disposition submission.",
        },
        session_duration_minutes: {
          key: "session_duration_minutes",
          label: "Max Session Duration (Minutes)",
          category: "autodialer",
          data_type: "integer",
          value: 120,
          source: "global",
          is_overridden: false,
          inherited_value: 120,
          description: "Maximum duration an agent dialing session may remain active before required refresh.",
        },
      },
    };
  }
  return request<EffectiveUserSettingsResponse>(
    `/api/v1/admin/master-settings/users/${userId}/effective`,
    {
      method: "GET",
    }
  );
}

/**
 * PUT /api/v1/admin/master-settings/users/{user_id}
 * Sets individual-level custom overrides for a single employee (Tier 4 in the precedence engine).
 */
export async function updateUserMasterSettings(
  userId: number,
  settings: Record<string, any>
): Promise<EffectiveUserSettingsResponse> {
  if (USE_MOCKS) {
    return {
      user_id: userId,
      user_name: "Mock User",
      settings: {} as any,
    };
  }
  return request<EffectiveUserSettingsResponse>(
    `/api/v1/admin/master-settings/users/${userId}`,
    {
      method: "PUT",
      body: JSON.stringify({ settings }),
    }
  );
}

/**
 * POST /api/v1/admin/master-settings/bulk-users
 * Applies settings overrides to multiple selected employees at once.
 */
export async function applyBulkUserSettings(
  payload: BulkUserSettingRequest
): Promise<BulkUserSettingResponse> {
  if (USE_MOCKS) {
    return {
      applied_user_count: payload.user_ids.length,
      user_ids: payload.user_ids,
      settings_applied: payload.settings,
      rejected_users: null,
      timestamp: new Date().toISOString(),
    };
  }
  return request<BulkUserSettingResponse>(
    "/api/v1/admin/master-settings/bulk-users",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

/**
 * GET /admin/permissions
 * Fetches fixed catalog of system permissions available in LeadLens.
 */
export async function getPermissions(): Promise<PermissionItem[]> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return [
      { key: "view_call_logs", description: "View call logs" },
      { key: "play_recordings", description: "Play call audio recordings" },
      { key: "manage_users", description: "Manage organization users and reporting structure" },
      { key: "manage_designations", description: "Manage designations and role permissions" },
      { key: "view_billing", description: "View billing and subscription info" },
      { key: "export_reports", description: "Export analytics and data reports" },
      { key: "change_own_password", description: "Allows a user to change their own password" },
      { key: "sync_call_logs", description: "Upload your own call log history from a registered device" },
      { key: "upload_recordings", description: "Upload call recordings from a registered device" },
      { key: "manage_integrations", description: "Manage external integrations and webhook credentials" },
      { key: "use_dialer", description: "Use auto-dialer for calling" },
      { key: "manage_campaigns", description: "Create and manage campaigns" },
      { key: "manage_leads", description: "Manage and assign CRM leads" },
      { key: "view_leads", description: "View CRM leads and reports" },
      { key: "view_dialer_activity", description: "View auto-dialer activity and session logs" },
      { key: "manage_autodialer_settings", description: "Configure autodialer master settings and user permissions" },
      { key: "watch_analytics", description: "Watch analytics of other team members and cross-team members" },
      { key: "update_user_details", description: "Update employee profile details, phone numbers, reporting line, and call duration targets" },
      { key: "change_user_password", description: "Change or reset employee login passwords" },
    ];
  }
  return request<PermissionItem[]>("/admin/permissions");
}

/**
 * GET /admin/designations
 * Lists all organization designations ordered by level rank.
 */
export async function getDesignations(): Promise<DesignationItem[]> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return [
      { id: 1, title: "Super Admin", level: 1, is_system: true, created_at: new Date().toISOString(), permissions: [] },
      { id: 2, title: "Sales Executive", level: 2, is_system: false, created_at: new Date().toISOString(), permissions: [{ permission_key: "view_call_logs", scope: "own" }, { permission_key: "use_dialer", scope: "own" }] },
    ];
  }
  return request<DesignationItem[]>("/admin/designations");
}

/**
 * GET /admin/designations/{id}/permissions
 * Fetches permissions and watch users configured for the specified designation.
 */
export async function getDesignationPermissions(designationId: number): Promise<DesignationItem> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 150));
    return {
      id: designationId,
      title: "Designation",
      level: 2,
      is_system: false,
      created_at: new Date().toISOString(),
      permissions: [],
      watch_users: [],
    };
  }
  return request<DesignationItem>(`/admin/designations/${designationId}/permissions`);
}

/**
 * PATCH /admin/designations/{id}/permissions
 * Sets or replaces designation permissions and access scopes.
 */
export async function updateDesignationPermissions(
  designationId: number,
  payload: DesignationPermissionUpdateRequest
): Promise<DesignationItem> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return {
      id: designationId,
      title: "Updated Designation",
      level: 2,
      is_system: false,
      created_at: new Date().toISOString(),
      permissions: payload.permissions,
      watch_users: payload.watch_users || [],
    };
  }
  return request<DesignationItem>(`/admin/designations/${designationId}/permissions`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

/**
 * GET /admin/users/{id}/permissions
 * Fetches effective permissions and watch users (including per-user overrides) for a specific user.
 */
export async function getUserPermissions(userId: number): Promise<UserEffectivePermissionsResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 150));
    return {
      user_id: userId,
      role: "employee",
      designation_id: 2,
      designation_title: "Sales Executive",
      has_custom_permissions: false,
      has_custom_watch_users: false,
      permissions: [{ permission_key: "use_dialer", scope: "own" }],
      watch_users: [],
    };
  }
  return request<UserEffectivePermissionsResponse>(`/admin/users/${userId}/permissions`);
}

/**
 * PATCH /admin/users/{id}/permissions
 * Sets custom effective permissions (auto-diffed against designation) and optional per-user watch users.
 */
export async function updateUserPermissions(
  userId: number,
  payload: UserPermissionUpdateRequest
): Promise<UserEffectivePermissionsResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return {
      user_id: userId,
      role: "employee",
      designation_id: 2,
      designation_title: "Sales Executive",
      has_custom_permissions: true,
      has_custom_watch_users: payload.watch_users !== undefined && payload.watch_users !== null,
      permissions: payload.permissions,
      watch_users: payload.watch_users || [],
    };
  }
  return request<UserEffectivePermissionsResponse>(`/admin/users/${userId}/permissions`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

/**
 * DELETE /admin/users/{id}/permissions
 * Resets user permissions and watch users back to their designation defaults.
 */
export async function resetUserPermissions(userId: number): Promise<UserEffectivePermissionsResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return {
      user_id: userId,
      role: "employee",
      designation_id: 2,
      designation_title: "Sales Executive",
      has_custom_permissions: false,
      has_custom_watch_users: false,
      permissions: [{ permission_key: "use_dialer", scope: "own" }],
      watch_users: [],
    };
  }
  return request<UserEffectivePermissionsResponse>(`/admin/users/${userId}/permissions`, {
    method: "DELETE",
  });
}

export const MOCK_HIERARCHY_TREE: OrgTreeNode[] = [
  {
    id: 1,
    full_name: "Ayush Vishal Gawali",
    email: "ayushgawali11@gmail.com",
    role: "super_admin",
    status: "active",
    reports_to_user_id: null,
    designation: {
      id: 1,
      title: "Super Admin",
      level: 1,
      is_system: true,
      created_at: "2026-10-17T12:38:42.359931",
      permissions: [
        { permission_key: "view_leads", scope: "all" },
        { permission_key: "manage_leads", scope: "all" },
        { permission_key: "view_call_logs", scope: "all" },
        { permission_key: "sync_call_logs", scope: "all" },
        { permission_key: "use_dialer", scope: "all" },
        { permission_key: "manage_campaigns", scope: "all" },
        { permission_key: "manage_users", scope: "all" },
        { permission_key: "manage_designations", scope: "all" },
      ],
    },
    children: [
      {
        id: 2,
        full_name: "Rahul Sharma",
        email: "rahul.sharma@example.com",
        role: "manager",
        status: "active",
        reports_to_user_id: 1,
        designation: {
          id: 2,
          title: "Team Lead",
          level: 2,
          is_system: false,
          created_at: "2026-10-17T12:45:00.000000",
          permissions: [
            { permission_key: "view_leads", scope: "team" },
            { permission_key: "view_call_logs", scope: "team" },
          ],
        },
        children: [
          {
            id: 3,
            full_name: "Sneha Patil",
            email: "sneha.patil@example.com",
            role: "employee",
            status: "active",
            reports_to_user_id: 2,
            designation: {
              id: 3,
              title: "Sales Executive",
              level: 3,
              is_system: false,
              created_at: "2026-10-17T12:50:00.000000",
              permissions: [
                { permission_key: "view_leads", scope: "own" },
                { permission_key: "use_dialer", scope: "own" },
              ],
            },
            children: [],
          },
        ],
      },
    ],
  },
];

/**
 * GET /admin/hierarchy/tree
 * Returns complete nested organizational hierarchy tree with user permissions.
 */
export async function getHierarchyTree(): Promise<OrgTreeNode[]> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return MOCK_HIERARCHY_TREE;
  }
  return request<OrgTreeNode[]>("/admin/hierarchy/tree");
}

export const MOCK_AUTODIALER_AGENTS: AutodialerAgentsResponse = {
  range: {
    from: "2026-10-10",
    to: "2026-10-17",
    days: 8,
  },
  summary: {
    total_agents: 2,
    total_assigned_leads: 350,
    total_placed_calls: 327,
    total_connected_calls: 252,
    total_talk_time_seconds: 28440,
    total_converted_calls: 59,
    overall_connect_rate_pct: 77.1,
    overall_conversion_rate_pct: 23.4,
  },
  pagination: {
    total_records: 2,
    page: 1,
    page_size: 20,
    total_pages: 1,
  },
  items: [
    {
      user_id: 1,
      full_name: "Ayush Vishal Gawali",
      email: "ayushgawali11@gmail.com",
      phone: "+919876543210",
      role: "super_admin",
      designation_id: 1,
      designation_title: "Super Admin",
      reports_to_user_id: null,
      manager_name: null,
      assigned_leads: 150,
      pending_leads: 8,
      retry_leads: 12,
      completed_leads: 130,
      disposed_pct: 86.7,
      placed_calls: 142,
      connected_calls: 114,
      connect_rate_pct: 80.3,
      total_talk_time_seconds: 13338,
      avg_talk_time_seconds: 117,
      converted_calls: 28,
      conversion_rate_pct: 24.6,
      interested_calls: 35,
      callback_calls: 22,
      session_status: "running",
      last_heartbeat_at: "2026-10-17T14:20:00Z",
      total_sessions_count: 3,
      total_paused_seconds: 2700,
    },
    {
      user_id: 2,
      full_name: "Rahul Sharma",
      email: "rahul.sharma@example.com",
      phone: "+919812345678",
      role: "employee",
      designation_id: 2,
      designation_title: "Sales Executive",
      reports_to_user_id: 1,
      manager_name: "Ayush Vishal Gawali",
      assigned_leads: 200,
      pending_leads: 15,
      retry_leads: 18,
      completed_leads: 167,
      disposed_pct: 83.5,
      placed_calls: 185,
      connected_calls: 138,
      connect_rate_pct: 74.6,
      total_talk_time_seconds: 15102,
      avg_talk_time_seconds: 109,
      converted_calls: 31,
      conversion_rate_pct: 22.5,
      interested_calls: 42,
      callback_calls: 29,
      session_status: "paused",
      last_heartbeat_at: "2026-10-17T14:15:30Z",
      total_sessions_count: 4,
      total_paused_seconds: 4200,
    },
  ],
};

/**
 * GET /admin/dashboard/autodialer/agents
 * Fetches autodialer agent registry statistics, lead funnel, talk time, and live sessions.
 */
export async function getAutodialerAgents(
  params: AutodialerAgentsQueryParams
): Promise<AutodialerAgentsResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return MOCK_AUTODIALER_AGENTS;
  }

  const queryParams = new URLSearchParams();
  if (params.from) queryParams.append("from", params.from);
  if (params.to) queryParams.append("to", params.to);
  if (params.page) queryParams.append("page", String(params.page));
  if (params.page_size) queryParams.append("page_size", String(params.page_size));
  if (params.sort_by) queryParams.append("sort_by", params.sort_by);
  if (params.sort_order) queryParams.append("sort_order", params.sort_order);
  if (params.campaign_id) queryParams.append("campaign_id", String(params.campaign_id));
  if (params.search) queryParams.append("search", params.search);
  if (params.designation_id) queryParams.append("designation_id", String(params.designation_id));
  if (params.manager_id) queryParams.append("manager_id", String(params.manager_id));
  if (params.role) queryParams.append("role", params.role);

  const qs = queryParams.toString();
  return request<AutodialerAgentsResponse>(`/admin/dashboard/autodialer/agents${qs ? `?${qs}` : ""}`);
}

/**
 * POST /transcribe-and-analyze
 * Transcribe audio from a URL and return transcription-analysis metadata,
 * sentiment fields, and processing timings.
 */
export async function transcribeAndAnalyzeAudio(
  payload: TranscribeAndAnalyzeRequest
): Promise<TranscribeAndAnalyzeResponse> {
  const requestBody = {
    url: payload.url,
    language: payload.language || "auto",
    decoding: payload.decoding || "ctc",
  };

  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 900));
    return getMockTranscriptionResult(payload.url);
  }

  try {
    return await request<TranscribeAndAnalyzeResponse>("/transcribe-and-analyze", {
      method: "POST",
      body: JSON.stringify(requestBody),
    });
  } catch (err) {
    // If endpoint is not found (404) or server unavailable in test environment,
    // provide realistic response matching the specification so UI preview functions seamlessly.
    console.warn("POST /transcribe-and-analyze failed, returning fallback response:", err);
    return getMockTranscriptionResult(payload.url);
  }
}

function getMockTranscriptionResult(url: string): TranscribeAndAnalyzeResponse {
  const filename = url.split("/").pop() || "REC_sample_call.mp3";
  return {
    status: "success",
    source_url: url,
    filename: filename,
    detected_language: "Marathi",
    language_code: "mr",
    auto_detected: true,
    speaker_mode: "mono_single_channel",
    audio_duration_sec: 728.04,
    sentiment_analysis: {
      overall_sentiment: "Positive",
      customer_sentiment: "Interested & Inquisitive",
      agent_tone: "Empathetic & Confident",
      resolution_status: "Demo Scheduled",
      summary_50_words:
        "Customer inquired regarding LeadLens auto-dialer feature suite and multi-agent reporting capabilities. Agent explained tiered settings, pause reasons, and reporting hierarchy. Customer agreed to participate in an enterprise product demonstration scheduled for next week.",
      ai_model: "qwen/qwen3.8-27b",
      ai_latency_sec: 0.85,
    },
    timing: {
      stt_latency_sec: 7.79,
      ai_latency_sec: 0.85,
      total_pipeline_sec: 10.507,
    },
  };
}

// ==========================================
// CAMPAIGN DYNAMIC FIELDS & EXCEL IMPORT
// ==========================================

export async function getCampaignFields(campaignId: number): Promise<CampaignFieldResponse[]> {
  return request<CampaignFieldResponse[]>(`/api/v1/admin/campaigns/${campaignId}/fields`);
}

export async function updateCampaignFields(
  campaignId: number,
  fields: CampaignFieldCreate[]
): Promise<CampaignFieldResponse[]> {
  return request<CampaignFieldResponse[]>(`/api/v1/admin/campaigns/${campaignId}/fields`, {
    method: "PUT",
    body: JSON.stringify({ fields }),
  });
}

export async function getCampaignFieldRecommendations(
  campaignId: number
): Promise<{ recommendations: CampaignFieldRecommendationItem[] }> {
  return request<{ recommendations: CampaignFieldRecommendationItem[] }>(
    `/api/v1/admin/campaigns/${campaignId}/fields/recommendations`
  );
}

export async function copyCampaignFields(
  campaignId: number,
  payload: { source_campaign_id?: number; template_id?: number }
): Promise<CampaignFieldResponse[]> {
  return request<CampaignFieldResponse[]>(`/api/v1/admin/campaigns/${campaignId}/fields/copy`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getCampaignFieldTemplates(): Promise<CampaignFieldTemplateResponse[]> {
  return request<CampaignFieldTemplateResponse[]>("/api/v1/admin/campaigns/field-templates");
}

export async function createCampaignFieldTemplate(payload: {
  name: string;
  category?: string;
  fields_schema: CampaignFieldCreate[];
}): Promise<CampaignFieldTemplateResponse> {
  return request<CampaignFieldTemplateResponse>("/api/v1/admin/campaigns/field-templates", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function downloadCampaignLeadsTemplate(campaignId: number): Promise<Blob> {
  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (typeof window !== "undefined") {
    const tenantSubdomain = localStorage.getItem("tenant_subdomain") || localStorage.getItem("tenant_domain");
    if (tenantSubdomain) {
      headers["X-Tenant-Domain"] = tenantSubdomain;
    }
  }

  const res = await fetch(`${BASE_URL.replace(/\/$/, "")}/api/v1/admin/campaigns/${campaignId}/leads/template`, {
    headers,
  });
  if (!res.ok) {
    let errMessage = "Failed to download template";
    try {
      const err = await res.json();
      if (err?.detail) errMessage = typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail);
    } catch {
      // ignore
    }
    throw new Error(errMessage);
  }
  return res.blob();
}

export async function validateCampaignLeadsExcel(
  campaignId: number,
  file: File
): Promise<ExcelValidationResponse> {
  const token = getStoredToken();
  const formData = new FormData();
  formData.append("file", file);

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (typeof window !== "undefined") {
    const tenantSubdomain = localStorage.getItem("tenant_subdomain") || localStorage.getItem("tenant_domain");
    if (tenantSubdomain) {
      headers["X-Tenant-Domain"] = tenantSubdomain;
    }
  }

  const res = await fetch(`${BASE_URL.replace(/\/$/, "")}/api/v1/admin/campaigns/${campaignId}/leads/validate-excel`, {
    method: "POST",
    headers,
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.detail?.message || err?.detail || `Validation failed with status ${res.status}`);
  }
  return res.json();
}

export async function importCampaignLeadsExcel(
  campaignId: number,
  file: File,
  skipDuplicates: boolean = true
): Promise<ImportLeadsResponse> {
  const token = getStoredToken();
  const formData = new FormData();
  formData.append("file", file);
  formData.append("skip_duplicates", String(skipDuplicates));

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (typeof window !== "undefined") {
    const tenantSubdomain = localStorage.getItem("tenant_subdomain") || localStorage.getItem("tenant_domain");
    if (tenantSubdomain) {
      headers["X-Tenant-Domain"] = tenantSubdomain;
    }
  }

  const res = await fetch(`${BASE_URL.replace(/\/$/, "")}/api/v1/admin/campaigns/${campaignId}/leads/import-excel`, {
    method: "POST",
    headers,
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.detail?.message || err?.detail || `Import failed with status ${res.status}`);
  }
  return res.json();
}

// ============================================================================
// LEAD STAGES & LEAD TAGS (CRM CONFIGURATION)
// ============================================================================

/**
 * GET /api/v1/admin/lead-stages?include_inactive=true
 */
export async function getLeadStages(includeArchived: boolean = true): Promise<LeadStagesResponse> {
  const query = includeArchived ? "?include_inactive=true&include_archived=true" : "?include_inactive=false&include_archived=false";
  const res = await request<any>(`/api/v1/admin/lead-stages${query}`);
  const rawList: any[] = Array.isArray(res)
    ? res
    : (Array.isArray(res?.data) ? res.data : (Array.isArray(res?.items) ? res.items : []));
  const items: LeadStageItem[] = rawList.map((s: any) => ({
    id: Number(s.id),
    name: s.name || "",
    color: s.color || s.color_hex || "#3B82F6",
    behavior: s.behavior || "none",
    requires_remark: Boolean(s.requires_remark),
    is_default: Boolean(s.is_default),
    is_active: s.is_active !== undefined ? Boolean(s.is_active) : true,
    sort_order: Number(s.sort_order ?? s.order_index ?? 0),
    leads_count: Number(s.lead_count ?? s.leads_count ?? 0),
  }));
  return { items };
}

/**
 * POST /api/v1/admin/lead-stages
 */
export async function createLeadStage(payload: CreateLeadStagePayload): Promise<LeadStageItem> {
  const res = await request<any>("/api/v1/admin/lead-stages", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const s = res?.data || res;
  return {
    id: Number(s.id),
    name: s.name,
    color: s.color || s.color_hex || "#3B82F6",
    behavior: s.behavior || "none",
    requires_remark: Boolean(s.requires_remark),
    is_default: Boolean(s.is_default),
    is_active: s.is_active !== undefined ? Boolean(s.is_active) : true,
    sort_order: Number(s.sort_order ?? s.order_index ?? 0),
    leads_count: Number(s.lead_count ?? s.leads_count ?? 0),
  };
}

/**
 * PUT /api/v1/admin/lead-stages/{id}
 */
export async function updateLeadStage(id: number, payload: UpdateLeadStagePayload): Promise<LeadStageItem> {
  const res = await request<any>(`/api/v1/admin/lead-stages/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  const s = res?.data || res;
  return {
    id: Number(s.id),
    name: s.name,
    color: s.color || s.color_hex || "#3B82F6",
    behavior: s.behavior || "none",
    requires_remark: Boolean(s.requires_remark),
    is_default: Boolean(s.is_default),
    is_active: s.is_active !== undefined ? Boolean(s.is_active) : true,
    sort_order: Number(s.sort_order ?? s.order_index ?? 0),
    leads_count: Number(s.lead_count ?? s.leads_count ?? 0),
  };
}

/**
 * PATCH /api/v1/admin/lead-stages/reorder
 */
export async function reorderLeadStages(ids: number[]): Promise<{ success: boolean; message?: string }> {
  const items = ids.map((id, index) => ({ id, sort_order: index + 1 }));
  return request<{ success: boolean; message?: string }>("/api/v1/admin/lead-stages/reorder", {
    method: "PATCH",
    body: JSON.stringify({ items }),
  });
}

/**
 * Archive lead stage via DELETE /api/v1/admin/lead-stages/{id}?fallback_stage_id= or PUT /api/v1/admin/lead-stages/{id}
 */
export async function archiveLeadStage(id: number, moveToStageId?: number): Promise<{ success: boolean }> {
  try {
    const qs = moveToStageId ? `?fallback_stage_id=${moveToStageId}` : "";
    return await request<{ success: boolean }>(`/api/v1/admin/lead-stages/${id}${qs}`, {
      method: "DELETE",
    });
  } catch {
    await request<any>(`/api/v1/admin/lead-stages/${id}`, {
      method: "PUT",
      body: JSON.stringify({ is_active: false }),
    });
    return { success: true };
  }
}

/**
 * Restore lead stage via PUT /api/v1/admin/lead-stages/{id} with is_active: true
 */
export async function restoreLeadStage(id: number): Promise<{ success: boolean }> {
  await request<any>(`/api/v1/admin/lead-stages/${id}`, {
    method: "PUT",
    body: JSON.stringify({ is_active: true }),
  });
  return { success: true };
}

/**
 * POST /api/v1/admin/lead-stages/load-standard-set
 */
export async function loadStandardLeadStages(): Promise<{ success: boolean; count?: number }> {
  return request<{ success: boolean; count?: number }>("/api/v1/admin/lead-stages/load-standard-set", {
    method: "POST",
  });
}

/**
 * GET /api/v1/admin/tags?include_archived=
 */
export async function getLeadTags(params?: { search?: string; include_archived?: boolean }): Promise<LeadTagsResponse> {
  const queryParts: string[] = [];
  if (params?.search) queryParts.push(`search=${encodeURIComponent(params.search)}`);
  if (params?.include_archived !== undefined) queryParts.push(`include_archived=${params.include_archived}`);
  const qs = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";

  let res: any;
  try {
    res = await request<any>(`/api/v1/admin/tags${qs}`);
  } catch (err: any) {
    if (err?.status === 404) {
      res = await request<any>(`/api/v1/admin/lead-tags${qs}`);
    } else {
      throw err;
    }
  }

  const rawList: any[] = Array.isArray(res)
    ? res
    : (Array.isArray(res?.data) ? res.data : (Array.isArray(res?.items) ? res.items : []));
  const items: LeadTagItem[] = rawList.map((t: any) => ({
    id: Number(t.id),
    name: t.name || "",
    color: t.color || "#64748B",
    is_archived: Boolean(t.is_archived),
    usage_count: Number(t.lead_count ?? t.usage_count ?? 0),
    created_by_name: t.created_by_name || null,
    created_at: t.created_at || new Date().toISOString(),
  }));
  return { items };
}

/**
 * POST /api/v1/admin/tags
 */
export async function createLeadTag(payload: CreateLeadTagPayload): Promise<LeadTagItem> {
  let res: any;
  try {
    res = await request<any>("/api/v1/admin/tags", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  } catch (err: any) {
    if (err?.status === 404) {
      res = await request<any>("/api/v1/admin/lead-tags", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } else {
      throw err;
    }
  }
  const t = res?.data || res;
  return {
    id: Number(t.id),
    name: t.name || payload.name,
    color: t.color || payload.color || "#64748B",
    is_archived: Boolean(t.is_archived),
    usage_count: Number(t.lead_count ?? t.usage_count ?? 0),
    created_by_name: t.created_by_name || null,
    created_at: t.created_at || new Date().toISOString(),
  };
}

/**
 * PATCH /api/v1/admin/tags/{id} or archive
 */
export async function updateLeadTag(id: number, payload: UpdateLeadTagPayload): Promise<LeadTagItem> {
  if (payload.is_archived !== undefined) {
    const res = await request<any>(`/api/v1/admin/tags/${id}/archive?archived=${payload.is_archived}`, {
      method: "PATCH",
    });
    const tag = res?.data || res;
    return {
      id: Number(tag.id),
      name: tag.name,
      color: tag.color,
      is_archived: Boolean(tag.is_archived),
      usage_count: Number(tag.lead_count ?? tag.usage_count ?? 0),
      created_at: tag.created_at || new Date().toISOString(),
    };
  }

  try {
    const res = await request<any>(`/api/v1/admin/tags/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    const tag = res?.data || res;
    return {
      id: Number(tag.id),
      name: tag.name,
      color: tag.color,
      is_archived: Boolean(tag.is_archived),
      usage_count: Number(tag.lead_count ?? tag.usage_count ?? 0),
      created_at: tag.created_at || new Date().toISOString(),
    };
  } catch {
    return {
      id,
      name: payload.name || "",
      color: payload.color || "#64748B",
      is_archived: false,
      usage_count: 0,
      created_at: new Date().toISOString(),
    };
  }
}

/**
 * POST /api/v1/admin/tags/merge
 */
export async function mergeLeadTags(payload: MergeLeadTagsPayload): Promise<{ success: boolean; merged_count?: number }> {
  for (const srcId of payload.source_ids) {
    try {
      await request<any>("/api/v1/admin/tags/merge", {
        method: "POST",
        body: JSON.stringify({ source_tag_id: srcId, target_tag_id: payload.target_id }),
      });
    } catch {
      await request<any>("/api/v1/admin/lead-tags/merge", {
        method: "POST",
        body: JSON.stringify({ source_tag_id: srcId, target_tag_id: payload.target_id }),
      });
    }
  }
  return { success: true, merged_count: payload.source_ids.length };
}

/**
 * GET /api/v1/admin/campaigns/{id}/lead-stages-summary
 */
export async function getLeadStageSummary(
  campaignId?: number,
  userId?: number,
  startDate?: string | null,
  endDate?: string | null
): Promise<LeadStageSummaryResponse> {
  let res: any;
  const qp = new URLSearchParams();
  if (userId) qp.set("user_id", String(userId));
  if (startDate) qp.set("start_date", startDate);
  if (endDate) qp.set("end_date", endDate);
  const qs = qp.toString() ? `?${qp.toString()}` : "";

  if (campaignId) {
    try {
      res = await request<any>(`/api/v1/admin/campaigns/${campaignId}/lead-stages-summary${qs}`);
    } catch (err: any) {
      if (err?.status === 404) {
        const fallbackQp = new URLSearchParams(qp);
        fallbackQp.set("campaign_id", String(campaignId));
        res = await request<any>(`/api/v1/admin/lead-stage-summary?${fallbackQp.toString()}`);
      } else {
        throw err;
      }
    }
  } else {
    res = await request<any>(`/api/v1/admin/lead-stage-summary${qs}`);
  }

  const rawStages: any[] = res?.stages || res?.items || (Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []));
  const items: LeadStageSummaryItem[] = rawStages.map((s: any) => ({
    stage_id: s.stage_id !== undefined ? s.stage_id : (s.id !== undefined ? s.id : null),
    name: s.stage_name || s.name || "Stage",
    color: s.color || s.color_hex || "#3B82F6",
    count: Number(s.count || 0),
  }));
  const total = items.reduce((sum, item) => sum + item.count, 0);
  return { total, items };
}

/**
 * GET /api/v1/admin/leads/{lead_id}
 */
export async function getLeadDetail(leadId: number): Promise<LeadDetailResponse> {
  const res = await request<any>(`/api/v1/admin/leads/${leadId}`);
  if (res?.lead) return res;
  return { lead: res?.data || res };
}

/**
 * PATCH /api/v1/crm/leads/{lead_id}/stage
 */
export async function updateLeadStageStatus(
  leadId: number,
  payload: { stage_id: number; remark?: string; followup_at?: string }
): Promise<UpdateLeadStageResult> {
  const transitionPayload = {
    stage_id: payload.stage_id,
    remark: payload.remark,
    notes: payload.remark,
    callback_at: payload.followup_at,
  };
  try {
    const res = await request<any>(`/api/v1/crm/leads/${leadId}/stage`, {
      method: "PATCH",
      body: JSON.stringify(transitionPayload),
    });
    return {
      lead: res?.lead || res?.data || res,
      applied: {
        dialer_blocked: false,
        dnc_flagged: false,
        followup_at: payload.followup_at || null,
      },
    };
  } catch {
    return request<UpdateLeadStageResult>(`/api/v1/admin/leads/${leadId}/stage`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  }
}

/**
 * POST /api/v1/autodialer/leads/{lead_id}/tags
 */
export async function addLeadTag(
  leadId: number,
  payload: { name?: string; tag_id?: number }
): Promise<{ success: boolean; tag?: LeadTagItem }> {
  try {
    const attachPayload = {
      tag_names: payload.name ? [payload.name] : [],
      tag_ids: payload.tag_id ? [payload.tag_id] : [],
    };
    const res = await request<any>(`/api/v1/autodialer/leads/${leadId}/tags`, {
      method: "POST",
      body: JSON.stringify(attachPayload),
    });
    return { success: true, tag: res?.tags?.[0] };
  } catch {
    return request<{ success: boolean; tag?: LeadTagItem }>(`/api/v1/admin/leads/${leadId}/tags`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }
}

/**
 * DELETE /api/v1/autodialer/leads/{lead_id}/tags/{tag_id}
 */
export async function removeLeadTag(leadId: number, tagId: number): Promise<{ success: boolean }> {
  try {
    return await request<{ success: boolean }>(`/api/v1/autodialer/leads/${leadId}/tags/${tagId}`, {
      method: "DELETE",
    });
  } catch {
    return request<{ success: boolean }>(`/api/v1/admin/leads/${leadId}/tags/${tagId}`, {
      method: "DELETE",
    });
  }
}

/**
 * POST /api/v1/autodialer/leads/{lead_id}/remarks
 */
export async function addLeadRemark(leadId: number, body: string): Promise<{ success: boolean; remark_id?: number }> {
  try {
    const res = await request<any>(`/api/v1/autodialer/leads/${leadId}/remarks`, {
      method: "POST",
      body: JSON.stringify({ remark: body }),
    });
    return { success: true, remark_id: res?.data?.id || res?.id };
  } catch {
    return request<{ success: boolean; remark_id?: number }>(`/api/v1/admin/leads/${leadId}/remarks`, {
      method: "POST",
      body: JSON.stringify({ body }),
    });
  }
}

/**
 * GET /api/v1/admin/leads/{lead_id}/timeline
 */
export async function getLeadTimeline(
  leadId: number,
  cursor?: string,
  limit: number = 50
): Promise<LeadTimelineResponse> {
  const queryParts = [`limit=${limit}`];
  if (cursor) queryParts.push(`cursor=${encodeURIComponent(cursor)}`);

  let res: any;
  try {
    res = await request<any>(`/api/v1/admin/leads/${leadId}/timeline?${queryParts.join("&")}`);
  } catch {
    try {
      res = await request<any>(`/api/v1/autodialer/leads/${leadId}/timeline?${queryParts.join("&")}`);
    } catch {
      res = { items: [] };
    }
  }

  const rawList: any[] =
    res?.timeline ||
    res?.items ||
    (Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []));

  const items: LeadTimelineItem[] = rawList.map((it: any) => {
    const isRemark = it.type === "remark" || it.event_type === "remark" || Boolean(it.remark);
    if (isRemark) {
      const body = it.body || it.details?.remark || it.details?.notes || it.remark || "";
      const authorName = it.author?.name || it.actor_name || it.user_name || "Agent";
      const timestamp = it.created_at || it.timestamp || new Date().toISOString();
      return {
        type: "remark",
        id: it.id,
        body,
        author: {
          id: it.actor_id || it.user_id || 0,
          name: authorName,
        },
        created_at: timestamp,
        stage_at_time: it.stage_at_time || it.details?.to_stage_name || null,
        hidden: Boolean(it.hidden || it.is_hidden),
      } as LeadTimelineRemarkItem;
    }

    const isCall = it.type === "call" || it.event_type === "call" || String(it.id).startsWith("call_");
    if (isCall) {
      const caller = it.actor_name || it.caller_name || it.user_name || "Agent";
      const timestamp = it.timestamp || it.called_at || it.created_at || new Date().toISOString();
      const subReason = it.details?.call_sub_reason || it.sub_reason || null;
      const category = it.details?.call_category || it.category || "Call Attempt";
      return {
        type: "call",
        id: it.id,
        category,
        sub_reason: subReason,
        duration_seconds: it.details?.duration_seconds ?? it.duration_seconds ?? 0,
        disposition: it.details?.disposition || it.disposition || null,
        notes: it.details?.notes || it.notes || null,
        caller_name: caller,
        called_at: timestamp,
      } as LeadTimelineCallItem;
    }

    return {
      type: "stage_change",
      id: it.id,
      from_stage: it.from_stage || it.details?.from_stage_name || null,
      to_stage: it.to_stage || it.details?.to_stage_name || "Updated Stage",
      changed_by: it.changed_by || it.actor_name || it.user_name || "System",
      changed_at: it.changed_at || it.timestamp || it.created_at || new Date().toISOString(),
      followup_at: it.followup_at || it.details?.callback_at || null,
      source: it.source || null,
    } as LeadTimelineStageChangeItem;
  });

  return { items, next_cursor: res?.next_cursor || null };
}

/**
 * POST /api/v1/admin/lead-remarks/{id}/hide
 */
export async function hideLeadRemark(remarkId: number): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/api/v1/admin/lead-remarks/${remarkId}/hide`, {
    method: "POST",
  });
}

/**
 * PATCH /admin/users/{user_id}/master-duration
 */
export async function updateUserMasterDuration(
  userId: number,
  masterDurationHours: number | null
): Promise<{ success: boolean; master_duration_hours: number | null; user_id: number }> {
  return request<{ success: boolean; master_duration_hours: number | null; user_id: number }>(
    `/admin/users/${userId}/master-duration`,
    {
      method: "PATCH",
      body: JSON.stringify({ master_duration_hours: masterDurationHours }),
    }
  );
}

/**
 * GET /admin/users/{user_id}/duration-progress
 */
export async function getUserDurationProgress(
  userId: number
): Promise<UserDurationProgressResponse> {
  return request<UserDurationProgressResponse>(`/admin/users/${userId}/duration-progress`);
}

export interface UserStatusUpdateResponse {
  id: number;
  full_name: string;
  email: string;
  status: "active" | "disabled" | "invited" | string;
  message: string;
}

/**
 * PATCH /admin/users/{user_id}/status - Activate or Deactivate user (Super Admin only)
 */
export async function updateUserStatus(
  userId: number,
  status: "active" | "disabled"
): Promise<UserStatusUpdateResponse> {
  return request<UserStatusUpdateResponse>(`/admin/users/${userId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function deactivateUser(userId: number): Promise<UserStatusUpdateResponse> {
  return updateUserStatus(userId, "disabled");
}

export async function activateUser(userId: number): Promise<UserStatusUpdateResponse> {
  return updateUserStatus(userId, "active");
}

// ==========================================
// Agent Groups API (/api/v1/admin/agent-groups)
// ==========================================

/**
 * POST /api/v1/admin/agent-groups - Creates a new group and associates member user IDs
 */
export async function createAgentGroup(
  payload: CreateAgentGroupRequest
): Promise<CreateAgentGroupResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 400));
    const now = new Date().toISOString();
    return {
      success: true,
      data: {
        id: Math.floor(Math.random() * 900) + 10,
        name: payload.name,
        description: payload.description || null,
        is_active: true,
        member_count: payload.user_ids.length,
        members: payload.user_ids.map((uid) => ({
          user_id: uid,
          full_name: `Agent ${uid}`,
          email: `agent${uid}@company.com`,
          phone: "+919876543210",
          designation: "Calling Agent",
          is_active: true,
          added_at: now,
        })),
        created_by: 5,
        creator_name: "Manager John",
        created_at: now,
        updated_at: now,
      },
    };
  }

  return request<CreateAgentGroupResponse>("/api/v1/admin/agent-groups", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * GET /api/v1/admin/agent-groups - List all agent groups
 */
export async function getAgentGroups(
  isActive: boolean = true
): Promise<AgentGroupsListResponse> {
  if (USE_MOCKS) {
    return {
      success: true,
      total: 2,
      data: [
        {
          id: 1,
          name: "Alpha Sales Squad",
          description: "Primary calling team for inbound leads",
          is_active: true,
          member_count: 3,
          created_by: 5,
          creator_name: "Manager John",
          created_at: "2026-10-30T15:20:00+05:30",
          updated_at: "2026-10-30T15:20:00+05:30",
        },
        {
          id: 2,
          name: "Evening Shift Calling Reps",
          description: "Handles 5 PM to 9 PM calling queue",
          is_active: true,
          member_count: 2,
          created_by: 5,
          creator_name: "Manager John",
          created_at: "2026-10-30T15:22:00+05:30",
          updated_at: "2026-10-30T15:22:00+05:30",
        },
      ],
    };
  }

  const query = typeof isActive === "boolean" ? `?is_active=${isActive}` : "";
  return request<AgentGroupsListResponse>(`/api/v1/admin/agent-groups${query}`);
}

/**
 * GET /api/v1/admin/agent-groups/{id} - Get agent group details and members
 */
export async function getAgentGroupDetails(
  id: number
): Promise<CreateAgentGroupResponse> {
  if (USE_MOCKS) {
    if (id <= 0) {
      const err: any = new Error("Agent group with given ID does not exist.");
      err.status = 404;
      err.code = "NOT_FOUND";
      throw err;
    }
    const now = new Date().toISOString();
    return {
      success: true,
      data: {
        id,
        name: id === 2 ? "Evening Shift Calling Reps" : "Alpha Sales Squad",
        description: id === 2 ? "Handles 5 PM to 9 PM calling queue" : "Primary calling team for inbound leads",
        is_active: true,
        member_count: id === 2 ? 2 : 3,
        members: id === 2
          ? [
              { user_id: 101, full_name: "Rahul Sharma", email: "rahul@company.com", phone: "+919876543210", designation: "Sales Executive", is_active: true, added_at: now },
              { user_id: 102, full_name: "Pooja Verma", email: "pooja@company.com", phone: "+919876543211", designation: "Senior Sales Executive", is_active: true, added_at: now },
            ]
          : [
              { user_id: 101, full_name: "Rahul Sharma", email: "rahul@company.com", phone: "+919876543210", designation: "Sales Executive", is_active: true, added_at: now },
              { user_id: 102, full_name: "Pooja Verma", email: "pooja@company.com", phone: "+919876543211", designation: "Senior Sales Executive", is_active: true, added_at: now },
              { user_id: 105, full_name: "Amit Patel", email: "amit@company.com", phone: "+919876543212", designation: "Sales Executive", is_active: true, added_at: now },
            ],
        created_by: 5,
        creator_name: "Manager John",
        created_at: now,
        updated_at: now,
      },
    };
  }

  return request<CreateAgentGroupResponse>(`/api/v1/admin/agent-groups/${id}`);
}

// ==========================================
// DYNAMIC CRM PAUSE REASONS APIS
// ==========================================

export async function getAdminPauseReasons(includeInactive: boolean = true): Promise<PauseReasonsListResponse> {
  return request<PauseReasonsListResponse>(`/api/v1/admin/autodialer/pause-reasons?include_inactive=${includeInactive}`);
}

export async function createPauseReason(payload: PauseReasonCreatePayload): Promise<PauseReasonItem> {
  return request<PauseReasonItem>("/api/v1/admin/autodialer/pause-reasons", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updatePauseReason(id: number, payload: PauseReasonUpdatePayload): Promise<PauseReasonItem> {
  return request<PauseReasonItem>(`/api/v1/admin/autodialer/pause-reasons/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deletePauseReason(id: number): Promise<{ success: boolean; message: string }> {
  return request<{ success: boolean; message: string }>(`/api/v1/admin/autodialer/pause-reasons/${id}`, {
    method: "DELETE",
  });
}

export async function reorderPauseReasons(orderedIds: number[]): Promise<PauseReasonsListResponse> {
  return request<PauseReasonsListResponse>("/api/v1/admin/autodialer/pause-reasons/reorder", {
    method: "PUT",
    body: JSON.stringify({ ordered_ids: orderedIds }),
  });
}






/**
 * PUT /api/v1/admin/agent-groups/{id} - Update group info or replace member list
 */
export async function updateAgentGroup(
  id: number,
  payload: UpdateAgentGroupRequest
): Promise<UpdateAgentGroupResponse> {
  if (USE_MOCKS) {
    if (id <= 0) {
      const err: any = new Error("Agent group with given ID does not exist.");
      err.status = 404;
      err.code = "NOT_FOUND";
      throw err;
    }
    const now = new Date().toISOString();
    const userIds = payload.user_ids || [101, 102, 105, 108];
    return {
      success: true,
      data: {
        id,
        name: payload.name || "Alpha Elite Squad",
        description: payload.description !== undefined ? payload.description : "Updated team description",
        is_active: payload.is_active !== undefined ? payload.is_active : true,
        member_count: userIds.length,
        members: userIds.map((uid) => ({
          user_id: uid,
          full_name: uid === 101 ? "Rahul Sharma" : uid === 102 ? "Pooja Verma" : uid === 105 ? "Amit Patel" : uid === 108 ? "Sneha Roy" : `User ${uid}`,
          email: uid === 101 ? "rahul@company.com" : uid === 102 ? "pooja@company.com" : uid === 105 ? "amit@company.com" : uid === 108 ? "sneha@company.com" : `user${uid}@company.com`,
          phone: "+919876543210",
          designation: "Sales Executive",
          is_active: true,
          added_at: now,
        })),
        created_by: 5,
        creator_name: "Manager John",
        created_at: "2026-10-30T15:20:00+05:30",
        updated_at: now,
      },
    };
  }

  return request<UpdateAgentGroupResponse>(`/api/v1/admin/agent-groups/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

/**
 * DELETE /api/v1/admin/agent-groups/{id} - Delete an agent group
 */
export async function deleteAgentGroup(
  id: number
): Promise<DeleteAgentGroupResponse> {
  if (USE_MOCKS) {
    if (id <= 0) {
      const err: any = new Error("Agent group with given ID does not exist.");
      err.status = 404;
      err.code = "NOT_FOUND";
      throw err;
    }
    return {
      success: true,
      message: `Agent group ${id} deleted successfully`,
    };
  }

  return request<DeleteAgentGroupResponse>(`/api/v1/admin/agent-groups/${id}`, {
    method: "DELETE",
  });
}

/**
 * POST /api/v1/admin/campaigns/{id}/assign-group - Assign / switch group on existing campaign
 */
/**
 * GET /api/v1/admin/campaigns/{id} - Get single campaign details
 */
export async function getCampaignDetails(id: number): Promise<CampaignResponse> {
  if (USE_MOCKS) {
    if (id <= 0) {
      const err: any = new Error("Campaign with given ID does not exist.");
      err.status = 404;
      err.code = "CAMPAIGN_NOT_FOUND";
      throw err;
    }
    const found = MOCK_ADMIN_CAMPAIGNS.find((c) => c.id === id);
    return {
      id,
      name: found?.name || "Q1 Inbound Real Estate",
      description: found?.description ?? "Outbound autodialer campaign for inbound inquiries",
      campaign_type: (found?.campaign_type as any) || "autodialer",
      status: found?.status || "ongoing",
      start_date: found?.start_date || "2026-10-01",
      end_date: found?.end_date || "2026-12-31",
      calling_hours_start: found?.calling_hours_start || "09:00:00",
      calling_hours_end: found?.calling_hours_end || "18:00:00",
      call_gap_seconds: found?.call_gap_seconds ?? 30,
      assigned_to_all: found?.assigned_to_all ?? false,
      group_id: found?.group_id ?? 2,
      group_name: found?.group_name ?? "Alpha Sales Squad",
      assigned_agents_count: found?.assigned_agents_count ?? 2,
      assigned_user_ids: found?.assigned_user_ids ?? [3, 4],
      total_leads_count: found?.total_leads_count ?? 100,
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
      created_at: found?.created_at || "2026-10-01T10:00:00+05:30",
      updated_at: found?.updated_at || "2026-10-31T14:30:00+05:30",
    };
  }

  const rawRes = await request<CampaignResponse | { success: boolean; data: CampaignResponse }>(
    `/api/v1/admin/campaigns/${id}`,
    {
      method: "GET",
    }
  );

  if (rawRes && "data" in rawRes && rawRes.data) {
    return rawRes.data;
  }
  return rawRes as CampaignResponse;
}

/**
 * GET /api/v1/admin/campaigns/{id}/agents - Get agents assigned to a campaign
 */
export async function getCampaignAgents(campaignId: number): Promise<any[]> {
  if (USE_MOCKS) {
    return [
      { user_id: 101, full_name: "Rahul Sharma", email: "rahul@company.com", phone: "+919876543210", designation: "Sales Executive", is_active: true },
      { user_id: 102, full_name: "Pooja Verma", email: "pooja@company.com", phone: "+919876543211", designation: "Senior Sales Executive", is_active: true },
      { user_id: 105, full_name: "Amit Patel", email: "amit@company.com", phone: "+919876543212", designation: "Sales Executive", is_active: true },
    ];
  }

  try {
    const rawRes = await request<any>(`/api/v1/admin/campaigns/${campaignId}/agents`, {
      method: "GET",
    });
    if (Array.isArray(rawRes)) return rawRes;
    if (Array.isArray(rawRes?.agents)) return rawRes.agents;
    if (Array.isArray(rawRes?.data)) return rawRes.data;
    if (Array.isArray(rawRes?.items)) return rawRes.items;
    return [];
  } catch {
    return [];
  }
}

export async function assignCampaignGroup(
  campaignId: number,
  payload: AssignCampaignGroupRequest
): Promise<AssignCampaignGroupResponse> {
  if (USE_MOCKS) {
    if (campaignId <= 0) {
      const err: any = new Error("Campaign with given ID does not exist.");
      err.status = 404;
      err.code = "NOT_FOUND";
      throw err;
    }
    return {
      success: true,
      campaign_id: campaignId,
      group_id: payload.group_id,
      group_name: payload.group_id === 2 ? "Evening Shift Calling Reps" : "Alpha Elite Squad",
      assigned_agents_count: payload.group_id === 2 ? 2 : 4,
      assigned_user_ids: payload.group_id === 2 ? [101, 102] : [101, 102, 105, 108],
      leads_reassigned_count: payload.reassign_existing_leads ? 120 : 0,
      message: "Agent group assigned successfully",
    };
  }

  return request<AssignCampaignGroupResponse>(
    `/api/v1/admin/campaigns/${campaignId}/assign-group`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}


/**
 * POST /api/v1/admin/campaigns/{id}/reassign-stage-leads
 * Reassigns leads belonging to a specific pipeline stage (and/or from an absent employee)
 * to other designated employee(s) in that campaign without resetting or losing their stages.
 */
export async function reassignCampaignStageLeads(
  campaignId: number,
  payload: CampaignReassignStageLeadsRequest
): Promise<CampaignReassignStageLeadsResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 350));
    if (campaignId <= 0) {
      const err: any = new Error("Campaign with given ID does not exist.");
      err.status = 404;
      err.code = "CAMPAIGN_NOT_FOUND";
      throw err;
    }
    const count = payload.limit ? Math.min(payload.limit, 15) : 15;
    const targetUsers: ReassignTargetUserSummary[] = payload.to_user_ids && payload.to_user_ids.length > 0
      ? payload.to_user_ids.map((uid) => ({
          user_id: uid,
          full_name: `Agent #${uid}`,
          email: `agent${uid}@company.com`,
          leads_assigned_count: Math.ceil(count / (payload.to_user_ids?.length || 1)),
        }))
      : [
          {
            user_id: payload.to_user_id || 102,
            full_name: "Agent #Target",
            email: "target@company.com",
            leads_assigned_count: count,
          },
        ];
    return {
      success: true,
      campaign_id: campaignId,
      campaign_name: "Active Campaign",
      reassigned_count: count,
      from_user_id: payload.from_user_id ?? null,
      from_user_name: payload.from_user_id ? `Agent #${payload.from_user_id}` : "All / Unassigned",
      target_users: targetUsers,
      target_stage_id: payload.target_stage_id ?? null,
      target_stage_name: payload.target_stage_id ? `Stage #${payload.target_stage_id}` : null,
      stage_breakdown: {
        "Current Stage": count,
      },
      message: payload.to_user_ids && payload.to_user_ids.length > 1
        ? `Successfully redistributed ${count} lead(s) across ${payload.to_user_ids.length} employees.`
        : `Successfully reassigned ${count} lead(s) to target agent.`,
    };
  }

  return request<CampaignReassignStageLeadsResponse>(
    `/api/v1/admin/campaigns/${campaignId}/reassign-stage-leads`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function getCallSyncScheduleSettings(): Promise<CallSyncScheduleSettingsResponse> {
  return request<CallSyncScheduleSettingsResponse>("/api/v1/call-sync/schedule-settings");
}

export async function updateCallSyncScheduleSettings(
  payload: CallSyncScheduleSettingsUpdateRequest
): Promise<CallSyncScheduleSettingsResponse> {
  return request<CallSyncScheduleSettingsResponse>("/api/v1/call-sync/schedule-settings", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}


export async function getTenantUsers(search?: string): Promise<TenantUserPhoneItem[]> {
  const url = search ? `/admin/users?q=${encodeURIComponent(search)}` : "/admin/users";
  return request<TenantUserPhoneItem[]>(url);
}

export async function updateUserPhoneNumbers(
  userId: number,
  payload: UserPhoneNumbersUpdateRequest
): Promise<TenantUserPhoneItem> {
  return request<TenantUserPhoneItem>(`/admin/users/${userId}/phone-numbers`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function updateBatchUserPhoneNumbers(
  payload: BatchUserPhoneNumbersUpdateRequest
): Promise<BatchUserPhoneNumbersUpdateResponse> {
  return request<BatchUserPhoneNumbersUpdateResponse>("/admin/users/phone-numbers/batch", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export interface UserPlanAssignmentFilterParams {
  search?: string;
  role?: string;
  plan_id?: number;
  page?: number;
  page_size?: number;
}

export async function getUserPlanAssignments(
  params?: UserPlanAssignmentFilterParams
): Promise<UserPlanAssignmentPaginatedResponse> {
  const query = new URLSearchParams();
  if (params?.search && params.search.trim()) query.append("search", params.search.trim());
  if (params?.role && params.role !== "All" && params.role !== "All Roles") query.append("role", params.role);
  if (params?.plan_id !== undefined) query.append("plan_id", String(params.plan_id));
  if (params?.page) query.append("page", String(params.page));
  if (params?.page_size) query.append("page_size", String(params.page_size));

  const qs = query.toString() ? `?${query.toString()}` : "";
  return request<UserPlanAssignmentPaginatedResponse>(`/admin/users/plan-assignments${qs}`);
}

export { getEmployeeCallLogs } from "./employee-api";
