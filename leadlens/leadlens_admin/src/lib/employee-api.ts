import {
  EmployeeDirectoryResponse,
  EmployeeDirectoryQueryParams,
  EmployeeProfileResponse,
  EmployeeOverviewResponse,
  EmployeePerformanceResponse,
  EmployeeCallLogsResponse,
  EmployeeCallLogsQueryParams,
  CallRecordingResponse,
  PlanOption,
  EmployeeListItem,
  CallLogItem,
} from "@/types/employee";
import { getStoredToken, dispatchApiError } from "@/lib/api";
import { getTodayIST, subtractDaysIST } from "@/lib/date-utils";
import {
  buildReportHeaderLines,
  buildKpiSummarySection,
  buildTableSection,
  buildReportFooterLines,
} from "@/lib/report-format-utils";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

// Helper request wrapper with AbortController support and X-Export-Truncated handling
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<{ data: T; headers: Headers }> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  if (typeof window !== "undefined") {
    const tenant =
      localStorage.getItem("tenant_subdomain") ||
      localStorage.getItem("tenant_domain");
    if (tenant) {
      headers["X-Tenant-Domain"] = tenant;
    }
  }

  const url = `${BASE_URL.replace(/\/$/, "")}${endpoint}`;
  const res = await fetch(url, { ...options, headers });

  if (!res.ok) {
    let code = "UNKNOWN_ERROR";
    let message = res.statusText || `Request failed with status ${res.status}`;
    try {
      const body = await res.json();
      if (body.code) code = body.code;
      if (body.message) message = body.message;
      if (body.detail) {
        if (typeof body.detail === "string") {
          message = body.detail;
        } else if (Array.isArray(body.detail)) {
          message = body.detail
            .map((d: any) => d.msg || `${d.loc?.slice(1).join(".")}: ${d.type}`)
            .join("; ");
        }
      }
    } catch {
      // not JSON
    }

    dispatchApiError({
      code,
      message,
      status: res.status,
    });

    const error = new Error(message) as any;
    error.code = code;
    error.status = res.status;
    throw error;
  }

  const data = (await res.json()) as T;
  return { data, headers: res.headers };
}

// -------------------------------------------------------------
// MOCK FIXTURES (Comprehensive: null manager, disabled employee,
// zero-call days, every status, with/without recordings)
// -------------------------------------------------------------

export const MOCK_PLANS: PlanOption[] = [
  { id: 1, name: "Bronze" },
  { id: 2, name: "Silver" },
  { id: 3, name: "Gold" },
  { id: 4, name: "Enterprise" },
];

export const MOCK_EMPLOYEES: EmployeeListItem[] = [
  {
    id: 101,
    system_id: "338428",
    full_name: "Akash Madan Sapkal",
    email: "akash.sapkal@shoption.in",
    phone: "+91 98765 43210",
    designation: { id: 1, title: "Admin" },
    plan: { id: 2, name: "Silver" },
    reporting_manager: { id: 102, full_name: "Sarika Yogesh Borute" },
    call_tracking: { enabled: true, reason: null },
    status: "active",
    created_at: "2026-06-20T10:30:00+05:30",
  },
  {
    id: 102,
    system_id: "379752",
    full_name: "Sarika Yogesh Borute",
    email: "sarika.borute@shoption.in",
    phone: "+91 98765 43211",
    designation: { id: 2, title: "Group Leader" },
    plan: { id: 3, name: "Gold" },
    reporting_manager: null, // Null manager fixture
    call_tracking: { enabled: true, reason: null },
    status: "active",
    created_at: "2026-06-20T11:00:00+05:30",
  },
  {
    id: 103,
    system_id: "304239",
    full_name: "Vidya Vitthal Chinch…",
    email: "vidya.chinchole@shoption.in",
    phone: "+91 98765 43212",
    designation: { id: 3, title: "Warrior" },
    plan: { id: 1, name: "Bronze" },
    reporting_manager: { id: 102, full_name: "Sarika Yogesh Borute" },
    call_tracking: { enabled: true, reason: null },
    status: "active",
    created_at: "2026-06-20T11:15:00+05:30",
  },
  {
    id: 104,
    system_id: "300413",
    full_name: "Sarika Sanjay Jagtap",
    email: "sarika.jagtap@shoption.in",
    phone: "+91 98765 43213",
    designation: { id: 1, title: "Admin" },
    plan: { id: 2, name: "Silver" },
    reporting_manager: { id: 102, full_name: "Sarika Yogesh Borute" },
    call_tracking: { enabled: true, reason: null },
    status: "active",
    created_at: "2026-06-20T11:30:00+05:30",
  },
  {
    id: 105,
    system_id: "281402",
    full_name: "Laxmi Gurulingappa …",
    email: "laxmi.gurulingappa@shoption.in",
    phone: "+91 98765 43214",
    designation: { id: 3, title: "Warrior" },
    plan: { id: 1, name: "Bronze" },
    reporting_manager: { id: 102, full_name: "Sarika Yogesh Borute" },
    call_tracking: { enabled: true, reason: null },
    status: "active",
    created_at: "2026-06-20T12:00:00+05:30",
  },
  {
    id: 106,
    system_id: "273891",
    full_name: "Rushikesh Rajendra …",
    email: "rushikesh.rajendra@shoption.in",
    phone: "+91 98765 43215",
    designation: { id: 1, title: "Admin" },
    plan: null, // No plan fixture
    reporting_manager: { id: 107, full_name: "Sachin Kharat" },
    call_tracking: { enabled: false, reason: "no_plan" },
    status: "inactive", // Disabled employee fixture
    created_at: "2026-06-20T12:30:00+05:30",
  },
  {
    id: 107,
    system_id: "189728",
    full_name: "Sachin Kharat",
    email: "sachin.kharat@shoption.in",
    phone: "+91 98765 43216",
    designation: { id: 4, title: "Team Leader" },
    plan: { id: 2, name: "Silver" },
    reporting_manager: { id: 102, full_name: "Sarika Yogesh Borute" },
    call_tracking: { enabled: true, reason: null },
    status: "active",
    created_at: "2026-06-20T13:00:00+05:30",
  },
  {
    id: 108,
    system_id: "168492",
    full_name: "Omkar Jadhav",
    email: "omkar.jadhav@shoption.in",
    phone: "+91 98765 43217",
    designation: { id: 3, title: "Warrior" },
    plan: { id: 1, name: "Bronze" },
    reporting_manager: { id: 107, full_name: "Sachin Kharat" },
    call_tracking: { enabled: true, reason: null },
    status: "active",
    created_at: "2026-06-20T13:30:00+05:30",
  },
  {
    id: 109,
    system_id: "155829",
    full_name: "Neha Kulkarni",
    email: "neha.kulkarni@shoption.in",
    phone: "+91 98765 43218",
    designation: { id: 5, title: "Customer Support" },
    plan: { id: 2, name: "Silver" },
    reporting_manager: null,
    call_tracking: { enabled: true, reason: null },
    status: "active",
    created_at: "2026-06-20T14:00:00+05:30",
  },
  {
    id: 110,
    system_id: "542918",
    full_name: "Diksha Kale",
    email: "diksha.kale@shoption.in",
    phone: "+91 98765 43219",
    designation: { id: 2, title: "Group Leader" },
    plan: { id: 3, name: "Gold" },
    reporting_manager: null,
    call_tracking: { enabled: true, reason: null },
    status: "active",
    created_at: "2026-06-20T14:30:00+05:30",
  },
  {
    id: 111,
    system_id: "612480",
    full_name: "Pratiksha Kadam",
    email: "pratiksha.kadam@shoption.in",
    phone: null,
    designation: { id: 3, title: "Warrior" },
    plan: { id: 1, name: "Bronze" },
    reporting_manager: { id: 110, full_name: "Diksha Kale" },
    call_tracking: { enabled: false, reason: "user_inactive" },
    status: "inactive",
    created_at: "2026-07-01T10:00:00+05:30",
  },
  {
    id: 112,
    system_id: "729104",
    full_name: "Rahul Verma",
    email: "rahul.verma@shoption.in",
    phone: "+91 98765 43220",
    designation: { id: 3, title: "Warrior" },
    plan: { id: 1, name: "Bronze" },
    reporting_manager: { id: 107, full_name: "Sachin Kharat" },
    call_tracking: { enabled: false, reason: "plan_lacks_call_sync" },
    status: "active",
    created_at: "2026-07-15T11:00:00+05:30",
  },
];

export const MOCK_CALL_LOGS: CallLogItem[] = [
  {
    id: 9001,
    call_timestamp: "2026-10-06T16:17:00+05:30",
    phone_number: "+91 93774 191499",
    contact_name: "Ramesh Pawar",
    direction: "outgoing",
    status: "completed",
    duration_seconds: 200, // 03:20
    call_source: "manual",
    not_connected_reason: null,
    notes: "Discussed product demo and requirements",
    disposition: "Interested",
    has_recording: true,
  },
  {
    id: 9002,
    call_timestamp: "2026-10-06T16:13:00+05:30",
    phone_number: "+91 93598 749483",
    contact_name: "Shubham Jagtap",
    direction: "incoming",
    status: "dropped",
    duration_seconds: 69, // 01:09
    call_source: "manual",
    not_connected_reason: "network_issue",
    notes: "Call disconnected unexpectedly",
    disposition: "Dropped",
    has_recording: false,
  },
  {
    id: 9003,
    call_timestamp: "2026-10-06T16:12:00+05:30",
    phone_number: "+91 93601 134782",
    responded: false,
    contact_name: null,
    direction: "incoming",
    status: "missed",
    duration_seconds: 0,
    call_source: "manual",
    not_connected_reason: "not_answered",
    notes: null,
    disposition: null,
    has_recording: false,
  },
  {
    id: 9004,
    call_timestamp: "2026-10-06T16:10:00+05:30",
    phone_number: "+91 93598 830451",
    contact_name: "Mahesh Deshmukh",
    direction: "outgoing",
    status: "completed",
    duration_seconds: 102, // 01:42
    call_source: "auto_dialer",
    not_connected_reason: null,
    notes: "Follow up on software delivery requirements",
    disposition: "Follow Up",
    has_recording: true,
  },
  {
    id: 9005,
    call_timestamp: "2026-10-06T15:55:00+05:30",
    phone_number: "+91 93732 805120",
    contact_name: null,
    direction: "outgoing",
    status: "no_answer",
    duration_seconds: 0,
    call_source: "manual",
    not_connected_reason: "busy",
    notes: null,
    disposition: "Not Responded",
    has_recording: false,
  },
  {
    id: 9006,
    call_timestamp: "2026-10-06T15:46:00+05:30",
    phone_number: "+91 93567 392211",
    contact_name: "Vijay Patil",
    direction: "incoming",
    status: "completed",
    duration_seconds: 133, // 02:13
    call_source: "manual",
    not_connected_reason: null,
    notes: "Shared pricing details over call",
    disposition: "Quotation Sent",
    has_recording: true,
  },
  {
    id: 9007,
    call_timestamp: "2026-10-06T15:38:00+05:30",
    phone_number: "+91 93155 88902",
    contact_name: null,
    direction: "outgoing",
    status: "dropped",
    duration_seconds: 36, // 00:36
    call_source: "auto_dialer",
    not_connected_reason: "dropped_network",
    notes: "Network issue occurred during dialing",
    disposition: "Callback Required",
    has_recording: false,
  },
  {
    id: 9008,
    call_timestamp: "2026-10-06T15:05:00+05:30",
    phone_number: "+91 93654 781231",
    responded: true,
    contact_name: null,
    direction: "incoming",
    status: "missed",
    duration_seconds: 0,
    call_source: "manual",
    not_connected_reason: "user_busy",
    notes: null,
    disposition: null,
    has_recording: false,
  },
  {
    id: 882,
    call_timestamp: "2026-11-06T09:40:12+05:30",
    phone_number: "+919811223344",
    contact_name: "Aman Verma",
    direction: "incoming",
    status: "missed",
    duration_seconds: 0,
    call_source: "manual",
    not_connected_reason: "not_answered",
    notes: null,
    disposition: null,
    has_recording: false,
    responded: false,
  },
  {
    id: 9009,
    call_timestamp: "2026-10-06T14:32:00+05:30",
    phone_number: "+91 91318 601661",
    contact_name: "Anand Shinde",
    direction: "outgoing",
    status: "completed",
    duration_seconds: 265, // 04:25
    call_source: "manual",
    not_connected_reason: null,
    notes: "Client interested in enterprise tier",
    disposition: "High Intent",
    has_recording: true,
  },
  {
    id: 9010,
    call_timestamp: "2026-10-06T12:35:00+05:30",
    phone_number: "+91 99487 434321",
    contact_name: null,
    direction: "outgoing",
    status: "failed",
    duration_seconds: 0,
    call_source: "auto_dialer",
    not_connected_reason: "switched_off",
    notes: "Phone switched off",
    disposition: "Unreachable",
    has_recording: false,
  },
];

// -------------------------------------------------------------
// API CLIENT IMPLEMENTATIONS
// -------------------------------------------------------------

// 1. GET /admin/employees
export async function getEmployeesDirectory(
  params: EmployeeDirectoryQueryParams,
  signal?: AbortSignal
): Promise<EmployeeDirectoryResponse> {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.designation_id) query.set("designation_id", String(params.designation_id));
  if (params.manager_id) query.set("manager_id", String(params.manager_id));
  if (params.plan_id) query.set("plan_id", String(params.plan_id));
  if (params.status) query.set("status", params.status);
  if (params.call_tracking) query.set("call_tracking", params.call_tracking);
  if (params.page) query.set("page", String(params.page));
  if (params.page_size) query.set("page_size", String(params.page_size));

  if (!USE_MOCKS) {
    const { data } = await apiRequest<EmployeeDirectoryResponse>(
      `/admin/employees?${query.toString()}`,
      { signal }
    );
    return data;
  }

  // Filter mock items
  let items = [...MOCK_EMPLOYEES];

  if (params.search) {
    const s = params.search.toLowerCase();
    items = items.filter(
      (e) =>
        e.full_name.toLowerCase().includes(s) ||
        e.email.toLowerCase().includes(s) ||
        String(e.system_id).toLowerCase().includes(s)
    );
  }

  if (params.designation_id) {
    items = items.filter((e) => e.designation?.id === params.designation_id);
  }

  if (params.manager_id) {
    items = items.filter((e) => e.reporting_manager?.id === params.manager_id);
  }

  if (params.plan_id) {
    items = items.filter((e) => e.plan?.id === params.plan_id);
  }

  if (params.status) {
    items = items.filter((e) => e.status === params.status);
  }

  if (params.call_tracking) {
    const isEnabled = params.call_tracking === "enabled";
    items = items.filter((e) => e.call_tracking.enabled === isEnabled);
  }

  const page = params.page || 1;
  const pageSize = params.page_size || 10;
  const totalCount = 142; // Match screenshot 142 employees
  const totalPages = Math.ceil(totalCount / pageSize);
  const startIdx = (page - 1) * pageSize;
  const pageItems = items.slice(startIdx, startIdx + pageSize);

  return {
    summary: {
      total_employees: 142,
      new_last_30_days: 12,
      active_users: 128,
      call_tracking_enabled: 118,
      designations_in_use: 6,
    },
    items: pageItems.length > 0 ? pageItems : items.slice(0, pageSize),
    page,
    page_size: pageSize,
    total_count: totalCount,
    total_pages: totalPages,
  };
}

// 2. GET /admin/employees/export
export async function exportEmployees(
  format: "csv" | "xlsx",
  params: EmployeeDirectoryQueryParams
): Promise<{ blob: Blob; filename: string; truncatedMsg: string | null }> {
  const query = new URLSearchParams();
  query.set("format", format);
  if (params.search) query.set("search", params.search);
  if (params.designation_id) query.set("designation_id", String(params.designation_id));
  if (params.manager_id) query.set("manager_id", String(params.manager_id));
  if (params.plan_id) query.set("plan_id", String(params.plan_id));
  if (params.status) query.set("status", params.status);
  if (params.call_tracking) query.set("call_tracking", params.call_tracking);

  const token = getStoredToken();
  const url = `${BASE_URL.replace(/\/$/, "")}/admin/employees/export?${query.toString()}`;

  if (!USE_MOCKS) {
    const res = await fetch(url, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    if (!res.ok) {
      if (res.status === 429) {
        throw new Error("Please wait a minute and try again");
      }
      let errMsg = `Export failed (${res.status})`;
      try {
        const body = await res.json();
        if (body.message) errMsg = body.message;
        else if (body.detail) errMsg = typeof body.detail === "string" ? body.detail : errMsg;
      } catch {}
      throw new Error(errMsg);
    }

    const truncated = res.headers.get("X-Export-Truncated");
    const blob = await res.blob();
    return {
      blob,
      filename: `employees_export_${getTodayIST()}.${format}`,
      truncatedMsg: truncated ? `Exported newest ${truncated} rows` : null,
    };
  }

  // Fallback export generation with professional organization headers and summary
  const headerLines = buildReportHeaderLines({
    reportTitle: "Employee Directory & Access Management Report",
    filters: {
      Search: params.search ? `"${params.search}"` : null,
      Designation: params.designation_id ? `ID #${params.designation_id}` : "All Designations",
      Manager: params.manager_id ? `ID #${params.manager_id}` : "All Managers",
      Plan: params.plan_id ? `ID #${params.plan_id}` : "All Plans",
      Status: params.status || "All Statuses",
      CallTracking: params.call_tracking || "All",
    },
    classification: "Confidential - Employee & User Directory",
  });

  const kpis = [
    {
      metric: "Total Registered Employees",
      value: MOCK_EMPLOYEES.length,
      comparisonOrContext: "Registered platform users in directory",
    },
    {
      metric: "Call Tracking Enabled",
      value: MOCK_EMPLOYEES.filter((e) => e.call_tracking.enabled).length,
      comparisonOrContext: "Users with live call recording & tracking",
    },
    {
      metric: "Active Accounts",
      value: MOCK_EMPLOYEES.filter((e) => e.status === "active").length,
      comparisonOrContext: "Users with active login status",
    },
  ];
  const kpiLines = buildKpiSummarySection("Directory Summary", kpis);

  const columns = [
    { key: "system_id", label: "System ID" },
    { key: "full_name", label: "Full Name" },
    { key: "email", label: "Email Address" },
    { key: "phone", label: "Phone Number" },
    { key: "designation", label: "Designation" },
    { key: "plan", label: "Subscription Plan" },
    { key: "reporting_manager", label: "Reporting Manager" },
    { key: "call_tracking", label: "Call Tracking Status" },
    { key: "status", label: "Account Status" },
    { key: "created_at", label: "Created Date" },
  ];

  const rows = MOCK_EMPLOYEES.map((e) => ({
    system_id: e.system_id,
    full_name: e.full_name,
    email: e.email,
    phone: e.phone || "—",
    designation: e.designation?.title || "—",
    plan: e.plan?.name || "—",
    reporting_manager: e.reporting_manager?.full_name || "—",
    call_tracking: e.call_tracking.enabled ? "Enabled" : "Disabled",
    status: e.status,
    created_at: e.created_at,
  }));

  const tableLines = buildTableSection("Employee Directory", columns, rows);
  const footerLines = buildReportFooterLines(MOCK_EMPLOYEES.length, "Generated via LeadLens Employee Management Portal");

  const allLines = [...headerLines, ...kpiLines, ...tableLines, ...footerLines];
  const blob = new Blob(["\uFEFF" + allLines.join("\r\n")], {
    type: format === "csv" ? "text/csv;charset=utf-8;" : "application/vnd.ms-excel",
  });

  return {
    blob,
    filename: `employees_export_${getTodayIST()}.${format === "xlsx" ? "csv" : "csv"}`,
    truncatedMsg: null,
  };
}

// 3. GET /admin/employees/{id}
export async function getEmployeeProfile(
  id: number | string,
  signal?: AbortSignal
): Promise<EmployeeProfileResponse> {
  if (!USE_MOCKS) {
    const { data } = await apiRequest<EmployeeProfileResponse>(
      `/admin/employees/${id}`,
      { signal }
    );
    return data;
  }

  const numericId = Number(id);
  const found = MOCK_EMPLOYEES.find((e) => e.id === numericId) || MOCK_EMPLOYEES[0];

  return {
    id: found.id,
    system_id: found.system_id,
    full_name: found.full_name,
    email: found.email,
    phone: found.phone,
    status: found.status,
    created_at: found.created_at,
    designation: found.designation,
    plan: found.plan,
    reporting_manager: found.reporting_manager
      ? {
          id: found.reporting_manager.id,
          full_name: found.reporting_manager.full_name,
          designation_title: "Group Leader",
        }
      : null,
    direct_reports_count: found.id === 102 ? 5 : 0,
    call_tracking: found.call_tracking as any,
    last_call_at: "2026-10-06T16:17:00+05:30",
  };
}

// 4. GET /admin/employees/{id}/overview
export async function getEmployeeOverview(
  id: number | string,
  params: { range?: string; from?: string; to?: string },
  signal?: AbortSignal
): Promise<EmployeeOverviewResponse> {
  const query = new URLSearchParams();
  if (params.range) query.set("range", params.range);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);

  if (!USE_MOCKS) {
    const { data } = await apiRequest<EmployeeOverviewResponse>(
      `/admin/employees/${id}/overview?${query.toString()}`,
      { signal }
    );
    return data;
  }

  const today = getTodayIST();
  const from = params.from || subtractDaysIST(today, 29);
  const to = params.to || today;

  // 14 days trend points matching Screenshot 2 (27 Sep to 06 Oct)
  const trendPoints = [
    { start: "27 Sep", total: 42, answered: 24, missed: 18, talk_time_seconds: 4120 },
    { start: "28 Sep", total: 46, answered: 26, missed: 20, talk_time_seconds: 4560 },
    { start: "29 Sep", total: 58, answered: 34, missed: 24, talk_time_seconds: 5890 },
    { start: "30 Sep", total: 178, answered: 112, missed: 36, talk_time_seconds: 18240 },
    { start: "01 Oct", total: 88, answered: 52, missed: 28, talk_time_seconds: 9100 },
    { start: "02 Oct", total: 112, answered: 68, missed: 32, talk_time_seconds: 11450 },
    { start: "03 Oct", total: 94, answered: 58, missed: 26, talk_time_seconds: 9600 },
    { start: "04 Oct", total: 104, answered: 62, missed: 30, talk_time_seconds: 10800 },
    { start: "05 Oct", total: 126, answered: 76, missed: 38, talk_time_seconds: 13200 },
    { start: "06 Oct", total: 142, answered: 89, missed: 32, talk_time_seconds: 15400 },
    { start: "07 Oct", total: 0, answered: 0, missed: 0, talk_time_seconds: 0 }, // Zero-call day fixture!
  ];

  return {
    range: {
      preset: params.range || "30d",
      from,
      to,
      days: 30,
      previous_from: subtractDaysIST(from, 30),
      previous_to: subtractDaysIST(to, 30),
      timezone: "Asia/Kolkata",
    },
    kpis: {
      total_calls: 3384,
      answered_calls: 1460,
      missed_calls: 955,
      talk_time_seconds: 151080,
      avg_talk_seconds: 172, // 02:52
      answer_rate_pct: 43.1,
      missed_rate_pct: 28.2,
      previous: {
        total_calls: 3120,
        answered_calls: 1302,
        missed_calls: 915,
        talk_time_seconds: 144150,
        avg_talk_seconds: 164,
      },
      delta_pct: {
        total_calls: 8.4,
        answered_calls: 12.1,
        missed_calls: 4.4, // BAD delta -> inverted to red!
        talk_time_seconds: 4.8,
        avg_talk_seconds: 4.8,
      },
    },
    trend: {
      bucket: "day",
      points: trendPoints,
    },
    type_distribution: {
      total: 3384,
      outgoing: { count: 1780, pct: 52.6 },
      incoming: { count: 1288, pct: 38.1 },
      missed: { count: 316, pct: 9.3 },
    },
    status_breakdown: [
      { key: "answered", count: 1460, pct: 43.1 },
      { key: "missed", count: 955, pct: 28.2 },
      { key: "not_responded", count: 657, pct: 19.4 },
      { key: "dropped", count: 312, pct: 9.2 },
      { key: "failed", count: 124, pct: 3.7 },
    ],
    reasons: {
      busy: 172, // Above 0 -> shows "Busy (likely)" row!
      switched_off: 84,
      not_answered: 512,
      unknown: 187,
    },
    top_numbers: [
      {
        phone_number: "+91 93774 191499",
        contact_name: "Ramesh Pawar",
        calls: 28,
        answered: 22,
        last_call_at: "2026-10-06T16:17:00+05:30",
      },
      {
        phone_number: "+91 93598 749483",
        contact_name: "Shubham Jagtap",
        calls: 24,
        answered: 18,
        last_call_at: "2026-10-06T16:13:00+05:30",
      },
      {
        phone_number: "+91 93598 830451",
        contact_name: "Mahesh Deshmukh",
        calls: 19,
        answered: 14,
        last_call_at: "2026-10-05T14:20:00+05:30",
      },
      {
        phone_number: "+91 93567 392211",
        contact_name: "Vijay Patil",
        calls: 16,
        answered: 12,
        last_call_at: "2026-10-05T11:10:00+05:30",
      },
    ],
    recent_missed: {
      total_missed: 955,
      unresponded: 3,
      items: [
        {
          id: 1,
          phone_number: "+91 98906 40010",
          contact_name: "Karan Johar",
          call_timestamp: "2026-10-06T15:34:00+05:30",
          responded: false,
        },
        {
          id: 2,
          phone_number: "+91 88306 32909",
          contact_name: null,
          call_timestamp: "2026-10-06T15:12:00+05:30",
          responded: false,
        },
        {
          id: 3,
          phone_number: "+91 98230 34847",
          contact_name: null,
          call_timestamp: "2026-10-06T14:45:00+05:30",
          responded: true,
        },
        {
          id: 4,
          phone_number: "+91 98235 60256",
          contact_name: "Pooja Hegde",
          call_timestamp: "2026-10-06T13:41:00+05:30",
          responded: false,
        },
      ],
    },
    talk_time: {
      total_seconds: 151080, // "41h 58m"
      avg_seconds: 172,
      previous_avg_seconds: 164,
      delta_pct: 4.8,
      longest: {
        seconds: 2474, // 41:14
        call_log_id: 8812,
        call_timestamp: "2026-10-02T11:20:00+05:30",
        phone_number: "+91 98765 11029",
      },
      shortest: {
        seconds: 18,
        call_log_id: 8840,
        call_timestamp: "2026-10-03T16:40:00+05:30",
        phone_number: "+91 99281 74829",
      },
    },
  };
}

// 5. GET /admin/employees/{id}/performance
export async function getEmployeePerformance(
  id: number | string,
  params: { range?: string; from?: string; to?: string; interval?: "day" | "week" },
  signal?: AbortSignal
): Promise<EmployeePerformanceResponse> {
  const query = new URLSearchParams();
  if (params.range) query.set("range", params.range);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.interval) query.set("interval", params.interval);

  if (!USE_MOCKS) {
    const { data } = await apiRequest<EmployeePerformanceResponse>(
      `/admin/employees/${id}/performance?${query.toString()}`,
      { signal }
    );
    return data;
  }

  const interval = params.interval || "day";

  const trendPoints =
    interval === "week"
      ? [
          { start: "Week 37", total: 680, answered: 320, missed: 210 },
          { start: "Week 38", total: 810, answered: 390, missed: 240 },
          { start: "Week 39", total: 950, answered: 440, missed: 270 },
          { start: "Week 40", total: 944, answered: 310, missed: 235 },
        ]
      : [
          { start: "06 Sep", total: 60, answered: 30, missed: 20 },
          { start: "09 Sep", total: 72, answered: 36, missed: 24 },
          { start: "12 Sep", total: 68, answered: 34, missed: 22 },
          { start: "15 Sep", total: 84, answered: 45, missed: 28 },
          { start: "18 Sep", total: 79, answered: 42, missed: 26 },
          { start: "21 Sep", total: 92, answered: 50, missed: 30 },
          { start: "24 Sep", total: 88, answered: 48, missed: 27 },
          { start: "27 Sep", total: 104, answered: 58, missed: 32 },
          { start: "30 Sep", total: 178, answered: 112, missed: 36 },
          { start: "03 Oct", total: 110, answered: 64, missed: 30 },
          { start: "06 Oct", total: 142, answered: 89, missed: 32 },
        ];

  return {
    range: {
      preset: params.range || "30d",
      from: params.from || subtractDaysIST(getTodayIST(), 29),
      to: params.to || getTodayIST(),
      days: 30,
      timezone: "Asia/Kolkata",
    },
    kpis: {
      total_calls: 3384,
      answered_calls: 1460,
      missed_calls: 955,
      talk_time_seconds: 151080,
      avg_talk_seconds: 172,
      answer_rate_pct: 43.1,
      missed_rate_pct: 28.2,
      previous: {
        total_calls: 3120,
        answered_calls: 1302,
        missed_calls: 915,
        talk_time_seconds: 144150,
        avg_talk_seconds: 164,
      },
      delta_pct: {
        total_calls: 8.4,
        answered_calls: 12.1,
        missed_calls: 4.4,
        talk_time_seconds: 4.8,
        avg_talk_seconds: 4.8,
      },
    },
    trend: {
      interval,
      points: trendPoints,
    },
    by_call_type: [
      {
        type: "outgoing",
        total: 1780,
        answered: 812,
        unanswered: 968,
        answer_rate_pct: 45.6,
        avg_talk_seconds: 192, // 03:12
      },
      {
        type: "incoming",
        total: 1288,
        answered: 648,
        unanswered: 640,
        answer_rate_pct: 50.3,
        avg_talk_seconds: 141, // 02:21
      },
    ],
    recent_days: [
      { date: "06-Oct-2026", total: 178, answered: 112, missed: 36, avg_talk_seconds: 204 },
      { date: "05-Oct-2026", total: 142, answered: 89, missed: 32, avg_talk_seconds: 171 },
      { date: "04-Oct-2026", total: 126, answered: 61, missed: 44, avg_talk_seconds: 168 },
      { date: "03-Oct-2026", total: 164, answered: 71, missed: 67, avg_talk_seconds: 136 },
      { date: "02-Oct-2026", total: 192, answered: 98, missed: 71, avg_talk_seconds: 186 },
    ],
  };
}

// 6. GET /admin/employees/{id}/call-logs
export async function getEmployeeCallLogs(
  id: number | string,
  params: EmployeeCallLogsQueryParams,
  signal?: AbortSignal
): Promise<EmployeeCallLogsResponse> {
  const query = new URLSearchParams();
  if (params.range) query.set("range", params.range);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.direction) query.set("direction", params.direction);
  if (params.status) query.set("status", params.status);
  if (params.call_source) query.set("call_source", params.call_source);
  if (params.search) query.set("search", params.search);
  if (params.page) query.set("page", String(params.page));
  if (params.page_size) query.set("page_size", String(params.page_size));
  if (params.include_summary) query.set("include_summary", "true");
  if (params.response_status) query.set("response_status", params.response_status);

  if (!USE_MOCKS) {
    const { data } = await apiRequest<EmployeeCallLogsResponse>(
      `/admin/employees/${id}/call-logs?${query.toString()}`,
      { signal }
    );
    if (data?.items && Array.isArray(data.items)) {
      data.items = data.items.map((item) => {
        const dur = Number(item.duration_seconds) || 0;
        if (dur > 0 && (item.status || "").toLowerCase() === "missed") {
          return { ...item, status: "completed" as const };
        }
        return item;
      });
      if (params.status?.toLowerCase() === "missed") {
        data.items = data.items.filter((item) => (item.duration_seconds || 0) === 0);
      }
    }
    return data;
  }

  let items = [...MOCK_CALL_LOGS];

  if (params.direction) {
    items = items.filter((c) => c.direction === params.direction);
  }

  if (params.call_source) {
    items = items.filter((c) => c.call_source === params.call_source);
  }

  if (params.status) {
    const s = params.status.toLowerCase();
    items = items.filter((c) => {
      if (s === "answered") return c.status === "completed";
      if (s === "missed") return c.status === "missed";
      if (s === "dropped") return c.status === "dropped";
      if (s === "not responded" || s === "not_responded")
        return c.status === "no_answer";
      if (s === "failed") return c.status === "failed";
      return c.status === s;
    });
  }

  if (params.response_status) {
    items = items.filter((c) => {
      if (params.response_status === "responded") return c.responded === true;
      if (params.response_status === "unresponded") return c.responded === false;
      return true;
    });
  }

  if (params.search && params.search.length >= 3) {
    const s = params.search.toLowerCase();
    items = items.filter(
      (c) =>
        c.phone_number.toLowerCase().includes(s) ||
        (c.contact_name && c.contact_name.toLowerCase().includes(s)) ||
        (c.notes && c.notes.toLowerCase().includes(s))
    );
  }

  const page = params.page || 1;
  const pageSize = params.page_size || 10;
  const totalCount = 3384; // Match screenshot 3,384 calls
  const totalPages = Math.ceil(totalCount / pageSize);
  const startIdx = (page - 1) * pageSize;
  const pageItems = items.slice(startIdx, startIdx + pageSize).map((item) => {
    const dur = Number(item.duration_seconds) || 0;
    if (dur > 0 && (item.status || "").toLowerCase() === "missed") {
      return { ...item, status: "completed" as const };
    }
    return item;
  });

  const response: EmployeeCallLogsResponse = {
    range: {
      from: params.from || subtractDaysIST(getTodayIST(), 29),
      to: params.to || getTodayIST(),
    },
    items: pageItems.length > 0 ? pageItems : items.slice(0, pageSize),
    page,
    page_size: pageSize,
    total_count: totalCount,
    total_pages: totalPages,
  };

  // Only include summary when requested (page 1 or range change)
  if (params.include_summary) {
    response.summary = {
      total: 3384,
      answered: 1460,
      missed: 955,
      dropped: 312,
      not_responded: 657,
      failed: 124,
      responded_calls: 764,
      unresponded_calls: 191,
      pct_of_total: {
        answered: 43.1,
        missed: 28.2,
        dropped: 9.2,
        not_responded: 19.4,
        failed: 3.7,
        responded: 80.0,
        unresponded: 20.0,
      },
    };
  }

  return response;
}

// 7. GET /admin/employees/{id}/call-logs/export
export async function exportEmployeeCallLogs(
  id: number | string,
  format: "csv" | "xlsx" | "pdf",
  params: EmployeeCallLogsQueryParams
): Promise<{ blob: Blob; filename: string; truncatedMsg: string | null }> {
  const query = new URLSearchParams();
  query.set("format", format);
  if (params.range) query.set("range", params.range);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.direction) query.set("direction", params.direction);
  if (params.status) query.set("status", params.status);
  if (params.call_source) query.set("call_source", params.call_source);
  if (params.response_status) query.set("response_status", params.response_status);
  if (params.search) query.set("search", params.search);

  const token = getStoredToken();
  const url = `${BASE_URL.replace(/\/$/, "")}/admin/employees/${id}/call-logs/export?${query.toString()}`;

  if (!USE_MOCKS) {
    const res = await fetch(url, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    if (!res.ok) {
      if (res.status === 429) {
        throw new Error("Please wait a minute and try again");
      }
      let errMsg = `Export failed (${res.status})`;
      try {
        const body = await res.json();
        if (body.message) errMsg = body.message;
        else if (body.detail) errMsg = typeof body.detail === "string" ? body.detail : errMsg;
      } catch {}
      throw new Error(errMsg);
    }

    const truncated = res.headers.get("X-Export-Truncated");
    const blob = await res.blob();
    return {
      blob,
      filename: `call_logs_emp_${id}_${getTodayIST()}.${format}`,
      truncatedMsg: truncated ? `Exported newest ${truncated} rows` : null,
    };
  }

  // Fallback export file with professional organization headers
  const headerLines = buildReportHeaderLines({
    reportTitle: "Employee Call Activity & Audit Report",
    dateRange: params.range || (params.from && params.to ? `${params.from} to ${params.to}` : "All"),
    additionalMetadata: {
      "Target Employee ID": `#${id}`,
    },
    filters: {
      Direction: params.direction || "All",
      Status: params.status || "All",
      CallSource: params.call_source || "All",
      ResponseStatus: params.response_status || "All",
      Search: params.search ? `"${params.search}"` : null,
    },
    classification: "Confidential - Employee Call Audit Record",
  });

  const columns = [
    { key: "call_timestamp", label: "Date & Time (IST)" },
    { key: "phone_number", label: "Phone Number" },
    { key: "contact_name", label: "Contact Name" },
    { key: "direction", label: "Direction" },
    { key: "duration_seconds", label: "Duration (Seconds)" },
    { key: "status", label: "Status" },
    { key: "call_source", label: "Source" },
    { key: "disposition", label: "Disposition" },
    { key: "notes", label: "Notes" },
  ];

  const rows = MOCK_CALL_LOGS.map((c) => ({
    call_timestamp: c.call_timestamp,
    phone_number: c.phone_number,
    contact_name: c.contact_name || "—",
    direction: c.direction,
    duration_seconds: c.duration_seconds,
    status: c.status,
    call_source: c.call_source,
    disposition: c.disposition || "—",
    notes: c.notes || "—",
  }));

  const tableLines = buildTableSection("Employee Call Activity Log", columns, rows);
  const footerLines = buildReportFooterLines(MOCK_CALL_LOGS.length, "Generated via LeadLens Employee Management Portal");

  const allLines = [...headerLines, ...tableLines, ...footerLines];
  const blob = new Blob(["\uFEFF" + allLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });

  return {
    blob,
    filename: `call_logs_emp_${id}_${getTodayIST()}.${format === "pdf" ? "pdf" : "csv"}`,
    truncatedMsg: null,
  };
}

// 8. GET /admin/call-logs/{id}/recording
export async function getCallRecording(
  id: number | string,
  download: boolean = false,
  signal?: AbortSignal
): Promise<CallRecordingResponse> {
  const query = new URLSearchParams();
  if (download) query.set("download", "true");

  if (!USE_MOCKS) {
    const { data } = await apiRequest<CallRecordingResponse>(
      `/admin/call-logs/${id}/recording?${query.toString()}`,
      { signal }
    );
    return data;
  }

  // Mock recording matching Azure CDN or sample audio
  const expires = new Date(Date.now() + 3600 * 1000).toISOString();
  return {
    call_log_id: Number(id),
    url: "https://shoptioncdnsa.blob.core.windows.net/call-recordings/REC_054b197276_00917350791816(00917350791816)_20260513211942.mp3",
    expires_at: expires,
    content_type: "audio/mpeg",
    duration_seconds: 200,
    employee: {
      id: 101,
      full_name: "Akash Madan Sapkal",
    },
  };
}

// GET /plans
export async function getPlansList(): Promise<PlanOption[]> {
  if (!USE_MOCKS) {
    try {
      const { data } = await apiRequest<any>("/plans");
      if (Array.isArray(data)) {
        return data.map((p) => ({ id: p.id, name: p.name || p.title || "Plan" }));
      }
    } catch (e) {
      console.warn("Backend /plans failed:", e);
      return [];
    }
  }
  return MOCK_PLANS;
}

// User Activation / Deactivation (Super Admin only)
export interface UserStatusUpdateResponse {
  id: number;
  full_name: string;
  email: string;
  status: "active" | "disabled" | "invited" | string;
  message: string;
}

export async function updateUserStatus(
  userId: number | string,
  status: "active" | "disabled"
): Promise<UserStatusUpdateResponse> {
  if (!USE_MOCKS) {
    const { data } = await apiRequest<UserStatusUpdateResponse>(
      `/admin/users/${userId}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }
    );
    return data;
  }

  // Mock implementation
  const numId = Number(userId);
  const found = MOCK_EMPLOYEES.find((e) => e.id === numId);
  if (found) {
    found.status = status;
    if (status === "disabled") {
      found.call_tracking = { enabled: false, reason: "user_inactive" };
    }
  }
  return {
    id: numId,
    full_name: found?.full_name || "Employee",
    email: found?.email || "employee@leadlens.ai",
    status,
    message: `User has been successfully ${status === "disabled" ? "deactivated" : "activated"}.`,
  };
}

export async function deactivateUser(userId: number | string): Promise<UserStatusUpdateResponse> {
  return updateUserStatus(userId, "disabled");
}

export async function activateUser(userId: number | string): Promise<UserStatusUpdateResponse> {
  return updateUserStatus(userId, "active");
}

// PATCH /admin/users/{id} — Update Employee Details (requires 'update_user_details')
export async function updateEmployeeDetails(
  userId: number | string,
  payload: import("@/types/employee").EmployeeDetailsUpdateRequest
): Promise<import("@/types/employee").EmployeeDetailsUpdateResponse> {
  if (!USE_MOCKS) {
    const { data } = await apiRequest<import("@/types/employee").EmployeeDetailsUpdateResponse>(
      `/admin/users/${userId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return data;
  }

  const numId = Number(userId);
  const found = MOCK_EMPLOYEES.find((e) => e.id === numId) || MOCK_EMPLOYEES[0];
  return {
    id: numId,
    full_name: payload.full_name ?? found.full_name,
    email: payload.email ?? found.email,
    phone: payload.phone !== undefined ? payload.phone : found.phone,
    company_phone: payload.company_phone !== undefined ? payload.company_phone : found.phone,
    personal_phone: payload.personal_phone ?? null,
    role: "employee",
    status: found.status,
    designation_id: payload.designation_id !== undefined ? payload.designation_id : found.designation?.id ?? null,
    designation_title: found.designation?.title ?? null,
    reports_to_user_id: payload.reports_to_user_id !== undefined ? payload.reports_to_user_id : found.reporting_manager?.id ?? null,
    plan_id: payload.plan_id !== undefined ? payload.plan_id : found.plan?.id ?? null,
    master_duration_hours: payload.master_duration_hours ?? 0,
    password_changed_at: null,
    created_at: found.created_at,
  };
}

// PATCH /admin/users/{id}/password — Change/Reset Employee Password (requires 'change_user_password')
export async function resetEmployeePassword(
  userId: number | string,
  payload: import("@/types/employee").EmployeePasswordResetRequest
): Promise<{ message: string }> {
  if (!USE_MOCKS) {
    const { data } = await apiRequest<{ message: string }>(
      `/admin/users/${userId}/password`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return data;
  }

  return { message: `Password for User ID ${userId} has been reset successfully` };
}

// POST /admin/users — Create/Onboard new employee
export async function createEmployee(
  payload: import("@/types/auth").CreateUserRequest
): Promise<import("@/types/auth").UserResponseItem> {
  if (!USE_MOCKS) {
    const { data } = await apiRequest<import("@/types/auth").UserResponseItem>(
      "/admin/users",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return data;
  }

  return {
    id: Date.now(),
    full_name: payload.full_name,
    email: payload.email,
    phone: payload.phone,
    company_phone: payload.company_phone,
    personal_phone: payload.personal_phone,
    designation_id: payload.designation_id,
    reports_to_user_id: payload.reports_to_user_id,
    status: "active",
    created_at: new Date().toISOString(),
    master_duration_hours: payload.master_duration_hours,
  };
}

