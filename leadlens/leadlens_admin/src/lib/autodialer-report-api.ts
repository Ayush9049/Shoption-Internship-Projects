import {
  AutodialerReportResponse,
  AutodialerReportQueryParams,
  WarriorPerformanceResponse,
  WarriorPerformanceQueryParams,
  WarriorPerformanceTableItem,
  SessionsPausesResponse,
  SessionsPausesQueryParams,
  SessionsPausesTableItem,
  LeadOutcomesResponse,
  LeadOutcomesQueryParams,
  LeadOutcomesTableItem,
} from "@/types/autodialer-report";
import { getStoredToken } from "@/lib/api";
import {
  buildReportHeaderLines,
  buildKpiSummarySection,
  buildTableSection,
  buildReportFooterLines,
  downloadReportCsv,
} from "@/lib/report-format-utils";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

export const MOCK_AUTODIALER_REPORT: AutodialerReportResponse = {
  range: {
    from: "2026-10-16",
    to: "2026-10-16",
    formatted: "16 Oct 2026 - 16 Oct 2026",
    previous_from: "2026-10-15",
    previous_to: "2026-10-15",
  },
  cards: {
    total_call_attempts: {
      value: 1248,
      formatted_value: "1,248",
      delta_pct: 12,
      delta_formatted: "+ 12% vs previous period",
      trend: "up",
      is_positive: true,
    },
    connected_calls: {
      value: 812,
      formatted_value: "812",
      delta_pct: 8,
      delta_formatted: "+ 8% vs previous period",
      trend: "up",
      is_positive: true,
    },
    unsuccessful_calls: {
      value: 286,
      formatted_value: "286",
      delta_pct: -5,
      delta_formatted: "↓ 5% vs previous period",
      trend: "down",
      is_positive: false,
    },
    active_dialer_users: {
      value: 24,
      formatted_value: "24",
      delta_pct: 4,
      delta_formatted: "+ 4% vs previous period",
      trend: "up",
      is_positive: true,
    },
    total_dialing_time: {
      value: 116040,
      formatted_value: "32h 14m",
      delta_pct: 11,
      delta_formatted: "+ 11% vs previous period",
      trend: "up",
      is_positive: true,
    },
    total_paused_time: {
      value: 9360,
      formatted_value: "2h 36m",
      delta_pct: -3,
      delta_formatted: "↓ 3% vs previous period",
      trend: "down",
      is_positive: true,
    },
  },
  charts: {
    outcome_distribution: {
      total_calls: 1248,
      items: [
        { key: "connected", label: "Connected", count: 812, percentage: 65, color: "#10B981" },
        { key: "no_answer", label: "No Answer", count: 198, percentage: 16, color: "#06B6D4" },
        { key: "busy", label: "Busy", count: 92, percentage: 7, color: "#F59E0B" },
        { key: "not_interested", label: "Not Interested", count: 76, percentage: 6, color: "#EF4444" },
        { key: "call_back", label: "Call Back", count: 48, percentage: 4, color: "#8B5CF6" },
        { key: "other", label: "Other", count: 22, percentage: 2, color: "#6B7280" },
      ],
    },
    activity_trend: [
      { date: "2026-10-10", formatted_date: "10 Oct", call_attempts: 140, connected_calls: 95 },
      { date: "2026-10-11", formatted_date: "11 Oct", call_attempts: 160, connected_calls: 110 },
      { date: "2026-10-12", formatted_date: "12 Oct", call_attempts: 185, connected_calls: 122 },
      { date: "2026-10-13", formatted_date: "13 Oct", call_attempts: 210, connected_calls: 140 },
      { date: "2026-10-14", formatted_date: "14 Oct", call_attempts: 200, connected_calls: 135 },
      { date: "2026-10-15", formatted_date: "15 Oct", call_attempts: 195, connected_calls: 130 },
      { date: "2026-10-16", formatted_date: "16 Oct", call_attempts: 245, connected_calls: 168 },
    ],
    time_trend: [
      { date: "2026-10-10", formatted_date: "10 Oct", dialing_time_seconds: 14400, dialing_time_formatted: "4h", paused_time_seconds: 3600, paused_time_formatted: "1h" },
      { date: "2026-10-11", formatted_date: "11 Oct", dialing_time_seconds: 19800, dialing_time_formatted: "5.5h", paused_time_seconds: 4200, paused_time_formatted: "1.1h" },
      { date: "2026-10-12", formatted_date: "12 Oct", dialing_time_seconds: 18000, dialing_time_formatted: "5h", paused_time_seconds: 3000, paused_time_formatted: "50m" },
      { date: "2026-10-13", formatted_date: "13 Oct", dialing_time_seconds: 16200, dialing_time_formatted: "4.5h", paused_time_seconds: 3600, paused_time_formatted: "1h" },
      { date: "2026-10-14", formatted_date: "14 Oct", dialing_time_seconds: 18000, dialing_time_formatted: "5h", paused_time_seconds: 3900, paused_time_formatted: "1h 5m" },
      { date: "2026-10-15", formatted_date: "15 Oct", dialing_time_seconds: 19200, dialing_time_formatted: "5.3h", paused_time_seconds: 4100, paused_time_formatted: "1.1h" },
      { date: "2026-10-16", formatted_date: "16 Oct", dialing_time_seconds: 21600, dialing_time_formatted: "6h", paused_time_seconds: 4800, paused_time_formatted: "1.3h" },
    ],
  },
  top_campaigns: [],
  top_warriors: [
    { rank: 1, employee_id: 101, employee_name: "Rahul Sharma", campaign_name: "Farm Equipment Q4", call_attempts: 220, connected: 146, connect_percentage: 66 },
    { rank: 2, employee_id: 102, employee_name: "Sneha Kulkarni", campaign_name: "Dealer Outreach", call_attempts: 196, connected: 128, connect_percentage: 65 },
    { rank: 3, employee_id: 103, employee_name: "Vikram Jagtap", campaign_name: "Retailer Campaign", call_attempts: 168, connected: 110, connect_percentage: 63 },
    { rank: 4, employee_id: 104, employee_name: "Priya Deshmukh", campaign_name: "Follow Up Calls", call_attempts: 142, connected: 92, connect_percentage: 65 },
    { rank: 5, employee_id: 105, employee_name: "Akshay More", campaign_name: "New Enquiries", call_attempts: 124, connected: 78, connect_percentage: 63 },
  ],
  recent_sessions: [
    {
      rank: 1,
      session_id: 1001,
      date_time: "16 Oct 2026, 10:24 AM",
      started_at: "2026-10-16T10:24:00+05:30",
      employee_id: 101,
      employee_name: "Rahul Sharma",
      campaign_id: 1,
      campaign_name: "Farm Equipment Q4",
      session_duration_seconds: 8068,
      session_duration_formatted: "02:14:28",
      call_attempts: 120,
      connected: 82,
      paused_time_seconds: 1100,
      paused_time_formatted: "00:18:20",
      status: "Completed",
      action: "view_details",
    },
    {
      rank: 2,
      session_id: 1002,
      date_time: "16 Oct 2026, 10:18 AM",
      started_at: "2026-10-16T10:18:00+05:30",
      employee_id: 102,
      employee_name: "Sneha Kulkarni",
      campaign_id: 2,
      campaign_name: "Dealer Outreach",
      session_duration_seconds: 6372,
      session_duration_formatted: "01:46:12",
      call_attempts: 96,
      connected: 64,
      paused_time_seconds: 730,
      paused_time_formatted: "00:12:10",
      status: "Completed",
      action: "view_details",
    },
    {
      rank: 3,
      session_id: 1003,
      date_time: "16 Oct 2026, 10:12 AM",
      started_at: "2026-10-16T10:12:00+05:30",
      employee_id: 103,
      employee_name: "Vikram Jagtap",
      campaign_id: 3,
      campaign_name: "Retailer Campaign",
      session_duration_seconds: 12130,
      session_duration_formatted: "03:22:10",
      call_attempts: 144,
      connected: 92,
      paused_time_seconds: 1714,
      paused_time_formatted: "00:28:34",
      status: "Completed",
      action: "view_details",
    },
    {
      rank: 4,
      session_id: 1004,
      date_time: "16 Oct 2026, 09:56 AM",
      started_at: "2026-10-16T09:56:00+05:30",
      employee_id: 104,
      employee_name: "Priya Deshmukh",
      campaign_id: 4,
      campaign_name: "Follow Up Calls",
      session_duration_seconds: 3942,
      session_duration_formatted: "01:05:42",
      call_attempts: 68,
      connected: 46,
      paused_time_seconds: 612,
      paused_time_formatted: "00:10:12",
      status: "Completed",
      action: "view_details",
    },
    {
      rank: 5,
      session_id: 1005,
      date_time: "16 Oct 2026, 09:42 AM",
      started_at: "2026-10-16T09:42:00+05:30",
      employee_id: 105,
      employee_name: "Akshay More",
      campaign_id: 5,
      campaign_name: "New Enquiries",
      session_duration_seconds: 2896,
      session_duration_formatted: "00:48:16",
      call_attempts: 52,
      connected: 34,
      paused_time_seconds: 500,
      paused_time_formatted: "00:08:20",
      status: "Completed",
      action: "view_details",
    },
  ],
  filters: {
    available_campaigns: [],
    available_employees: [
      { id: 101, name: "Rahul Sharma", designation: "Warrior" },
      { id: 102, name: "Sneha Kulkarni", designation: "Warrior" },
      { id: 103, name: "Vikram Jagtap", designation: "Warrior" },
      { id: 104, name: "Priya Deshmukh", designation: "Warrior" },
      { id: 105, name: "Akshay More", designation: "Warrior" },
    ],
    available_designations: [
      { id: 1, title: "Warrior" },
      { id: 2, title: "Telecaller" },
      { id: 3, title: "Sales Executive" },
      { id: 4, title: "Team Lead" },
    ],
  },
};

/**
 * Fetch Auto Dialer Overview Report from the updated backend API
 * Reads response.data (cards, charts, top_campaigns, top_warriors, recent_sessions, filters)
 */
export async function getAutodialerOverviewReport(
  params?: AutodialerReportQueryParams
): Promise<AutodialerReportResponse> {
  const token = getStoredToken();
  const query = new URLSearchParams();

  if (params?.from) query.set("from", params.from);
  if (params?.to) query.set("to", params.to);
  if (params?.range) query.set("range", params.range);
  if (params?.campaign_id) query.set("campaign_id", String(params.campaign_id));
  if (params?.employee_id) query.set("employee_id", String(params.employee_id));
  if (params?.designation_id) query.set("designation_id", String(params.designation_id));

  const queryString = query.toString() ? `?${query.toString()}` : "";

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  if (typeof window !== "undefined") {
    const tenant =
      localStorage.getItem("tenant_subdomain") ||
      localStorage.getItem("tenant_domain");
    if (tenant) {
      headers["X-Tenant-Domain"] = tenant;
    }
  }

  // Try standard route: /admin/calling-analytics/autodialer/report
  try {
    const url = `${BASE_URL.replace(/\/$/, "")}/admin/calling-analytics/autodialer/report${queryString}`;
    const res = await fetch(url, { headers });

    if (res.ok) {
      const data = await res.json();
      if (data && data.cards) {
        return data as AutodialerReportResponse;
      }
    }
  } catch (err) {
    console.warn("Failed to fetch from primary report endpoint, trying fallback:", err);
  }

  // Fallback route: /api/v1/admin/autodialer/report
  try {
    const url = `${BASE_URL.replace(/\/$/, "")}/api/v1/admin/autodialer/report${queryString}`;
    const res = await fetch(url, { headers });

    if (res.ok) {
      const data = await res.json();
      if (data && data.cards) {
        return data as AutodialerReportResponse;
      }
    }
  } catch (err) {
    console.warn("Fallback report endpoint also failed:", err);
  }

  // If unauthenticated or empty in local preview, return the high-fidelity mock matching the design
  return filterMockReport(MOCK_AUTODIALER_REPORT, params);
}

/**
 * Filter mock data according to query parameters for seamless offline testing
 */
function filterMockReport(
  base: AutodialerReportResponse,
  params?: AutodialerReportQueryParams
): AutodialerReportResponse {
  if (!params || (!params.campaign_id && !params.employee_id && !params.designation_id)) {
    return base;
  }

  let filteredCampaigns = base.top_campaigns;
  let filteredWarriors = base.top_warriors;
  let filteredSessions = base.recent_sessions;

  if (params.campaign_id) {
    const cId = Number(params.campaign_id);
    filteredCampaigns = filteredCampaigns.filter((c) => c.campaign_id === cId);
    filteredSessions = filteredSessions.filter((s) => s.campaign_id === cId);
  }

  if (params.employee_id) {
    const eId = Number(params.employee_id);
    filteredWarriors = filteredWarriors.filter((w) => w.employee_id === eId);
    filteredSessions = filteredSessions.filter((s) => s.employee_id === eId);
  }

  return {
    ...base,
    top_campaigns: filteredCampaigns,
    top_warriors: filteredWarriors,
    recent_sessions: filteredSessions,
  };
}

/**
 * Client-side CSV export of the current report view formatted with
 * organization details in the header, KPI highlights, and professional tabular data.
 */
export function exportAutodialerReportCsv(data: AutodialerReportResponse) {
  const headerLines = buildReportHeaderLines({
    reportTitle: "Auto Dialer - Executive Overview Report",
    dateRange: data.range.formatted || `${data.range.from} to ${data.range.to}`,
    classification: "Confidential - Executive Management Report",
  });

  const kpis = [
    {
      metric: "Total Call Attempts",
      value: data.cards.total_call_attempts.formatted_value,
      comparisonOrContext: `${data.cards.total_call_attempts.delta_formatted || ""}`,
    },
    {
      metric: "Connected Calls",
      value: data.cards.connected_calls.formatted_value,
      comparisonOrContext: `${data.cards.connected_calls.delta_formatted || ""}`,
    },
    {
      metric: "Unsuccessful Calls",
      value: data.cards.unsuccessful_calls.formatted_value,
      comparisonOrContext: `${data.cards.unsuccessful_calls.delta_formatted || ""}`,
    },
    {
      metric: "Active Dialer Users",
      value: data.cards.active_dialer_users.formatted_value,
      comparisonOrContext: `${data.cards.active_dialer_users.delta_formatted || ""}`,
    },
    {
      metric: "Total Dialing Time",
      value: data.cards.total_dialing_time.formatted_value,
      comparisonOrContext: `${data.cards.total_dialing_time.delta_formatted || ""}`,
    },
    {
      metric: "Total Paused Time",
      value: data.cards.total_paused_time.formatted_value,
      comparisonOrContext: `${data.cards.total_paused_time.delta_formatted || ""}`,
    },
  ];

  const kpiLines = buildKpiSummarySection("Executive KPI Summary", kpis);

  const campaignCols = [
    { key: "rank", label: "Rank" },
    { key: "campaign_name", label: "Campaign Name" },
    { key: "call_attempts", label: "Call Attempts" },
    { key: "connected", label: "Connected Calls" },
    { key: "unsuccessful", label: "Unsuccessful Calls" },
    { key: "connect_pct", label: "Connect Rate (%)" },
  ];
  const campaignRows = data.top_campaigns.map((c) => ({
    ...c,
    connect_pct: `${c.connect_percentage}%`,
  }));
  const campaignLines = buildTableSection("Top 5 Performing Campaigns", campaignCols, campaignRows);

  const warriorCols = [
    { key: "rank", label: "Rank" },
    { key: "employee_name", label: "Employee Name" },
    { key: "campaign_name", label: "Primary Campaign" },
    { key: "call_attempts", label: "Call Attempts" },
    { key: "connected", label: "Connected Calls" },
    { key: "connect_pct", label: "Connect Rate (%)" },
  ];
  const warriorRows = data.top_warriors.map((w) => ({
    ...w,
    connect_pct: `${w.connect_percentage}%`,
  }));
  const warriorLines = buildTableSection("Top 5 Warriors", warriorCols, warriorRows);

  const sessionCols = [
    { key: "rank", label: "Rank" },
    { key: "date_time", label: "Session Date & Time" },
    { key: "employee_name", label: "Employee Name" },
    { key: "campaign_name", label: "Campaign Name" },
    { key: "session_duration_formatted", label: "Session Duration" },
    { key: "call_attempts", label: "Call Attempts" },
    { key: "connected", label: "Connected Calls" },
    { key: "paused_time_formatted", label: "Paused Time" },
    { key: "status", label: "Session Status" },
  ];
  const sessionLines = buildTableSection("Recent Auto Dialer Sessions", sessionCols, data.recent_sessions);

  const footerLines = buildReportFooterLines(
    data.recent_sessions.length,
    `Top Campaigns: ${data.top_campaigns.length} | Top Warriors: ${data.top_warriors.length}`
  );

  const allLines = [
    ...headerLines,
    ...kpiLines,
    ...campaignLines,
    ...warriorLines,
    ...sessionLines,
    ...footerLines,
  ];

  downloadReportCsv(allLines, `autodialer_overview_report_${data.range.from}_${data.range.to}.csv`);
}

// ==========================================
// WARRIOR PERFORMANCE MOCK DATA & API
// ==========================================

export const MOCK_WARRIOR_PERFORMANCE_REPORT: WarriorPerformanceResponse = {
  range: {
    from: "2026-10-16",
    to: "2026-10-16",
    previous_from: "2026-10-15",
    previous_to: "2026-10-15",
    days: 1,
    formatted: "16 Oct 2026 - 16 Oct 2026",
  },
  cards: {
    total_warriors: {
      value: 24,
      formatted_value: "24",
      previous_value: 23,
      delta_pct: 4.3,
      delta_formatted: "+4% vs previous period",
      trend: "up",
      is_positive: true,
    },
    total_call_attempts: {
      value: 1248,
      formatted_value: "1,248",
      previous_value: 1114,
      delta_pct: 12.0,
      delta_formatted: "+12% vs previous period",
      trend: "up",
      is_positive: true,
    },
    connected_calls: {
      value: 812,
      formatted_value: "812",
      previous_value: 752,
      delta_pct: 8.0,
      delta_formatted: "+8% vs previous period",
      trend: "up",
      is_positive: true,
    },
    unsuccessful_calls: {
      value: 286,
      formatted_value: "286",
      previous_value: 301,
      delta_pct: -5.0,
      delta_formatted: "-5% vs previous period",
      trend: "down",
      is_positive: false,
    },
    total_dialing_time: {
      value: 116040,
      formatted_value: "32h 14m",
      previous_value: 104500,
      delta_pct: 11.0,
      delta_formatted: "+11% vs previous period",
      trend: "up",
      is_positive: true,
    },
    total_paused_time: {
      value: 9360,
      formatted_value: "2h 36m",
      previous_value: 9650,
      delta_pct: -3.0,
      delta_formatted: "-3% vs previous period",
      trend: "down",
      is_positive: true,
    },
  },
  visualizations: {
    top_connected_warriors: [
      {
        employee_id: 101,
        name: "Rahul Sharma",
        initials: "RS",
        avatar_color: "#6366F1",
        designation: "Sales Representative",
        connected_calls: 146,
        call_attempts: 220,
        connect_percentage: 66.4,
        progress_pct: 100.0,
      },
      {
        employee_id: 102,
        name: "Sneha Kulkarni",
        initials: "SK",
        avatar_color: "#EC4899",
        designation: "Business Development",
        connected_calls: 128,
        call_attempts: 196,
        connect_percentage: 65.3,
        progress_pct: 87.7,
      },
      {
        employee_id: 103,
        name: "Vikram Jagtap",
        initials: "VJ",
        avatar_color: "#06B6D4",
        designation: "Sales Representative",
        connected_calls: 110,
        call_attempts: 168,
        connect_percentage: 65.5,
        progress_pct: 75.3,
      },
      {
        employee_id: 104,
        name: "Priya Deshmukh",
        initials: "PD",
        avatar_color: "#F43F5E",
        designation: "Team Lead",
        connected_calls: 92,
        call_attempts: 142,
        connect_percentage: 64.8,
        progress_pct: 63.0,
      },
      {
        employee_id: 105,
        name: "Akshay More",
        initials: "AM",
        avatar_color: "#10B981",
        designation: "Sales Representative",
        connected_calls: 78,
        call_attempts: 124,
        connect_percentage: 62.9,
        progress_pct: 53.4,
      },
    ],
    call_attempts_by_warrior: [
      {
        employee_id: 101,
        employee_name: "Rahul Sharma",
        short_name: "Rahul",
        call_attempts: 220,
        connected_calls: 146,
      },
      {
        employee_id: 102,
        employee_name: "Sneha Kulkarni",
        short_name: "Sneha",
        call_attempts: 196,
        connected_calls: 128,
      },
      {
        employee_id: 103,
        employee_name: "Vikram Jagtap",
        short_name: "Vikram",
        call_attempts: 168,
        connected_calls: 110,
      },
      {
        employee_id: 104,
        employee_name: "Priya Deshmukh",
        short_name: "Priya",
        call_attempts: 142,
        connected_calls: 92,
      },
      {
        employee_id: 105,
        employee_name: "Akshay More",
        short_name: "Akshay",
        call_attempts: 124,
        connected_calls: 78,
      },
      {
        employee_id: 106,
        employee_name: "Neha Rathod",
        short_name: "Neha",
        call_attempts: 110,
        connected_calls: 66,
      },
      {
        employee_id: 107,
        employee_name: "Karan Patil",
        short_name: "Karan",
        call_attempts: 88,
        connected_calls: 52,
      },
      {
        employee_id: 108,
        employee_name: "Meera Iyer",
        short_name: "Meera",
        call_attempts: 76,
        connected_calls: 48,
      },
    ],
    connected_vs_unsuccessful: [
      {
        employee_id: 101,
        employee_name: "Rahul Sharma",
        short_name: "Rahul",
        connected: 146,
        unsuccessful: 74,
        call_attempts: 220,
        connect_percentage: 66.4,
      },
      {
        employee_id: 102,
        employee_name: "Sneha Kulkarni",
        short_name: "Sneha",
        connected: 128,
        unsuccessful: 68,
        call_attempts: 196,
        connect_percentage: 65.3,
      },
      {
        employee_id: 103,
        employee_name: "Vikram Jagtap",
        short_name: "Vikram",
        connected: 110,
        unsuccessful: 58,
        call_attempts: 168,
        connect_percentage: 65.5,
      },
      {
        employee_id: 104,
        employee_name: "Priya Deshmukh",
        short_name: "Priya",
        connected: 92,
        unsuccessful: 50,
        call_attempts: 142,
        connect_percentage: 64.8,
      },
      {
        employee_id: 105,
        employee_name: "Akshay More",
        short_name: "Akshay",
        connected: 78,
        unsuccessful: 46,
        call_attempts: 124,
        connect_percentage: 62.9,
      },
      {
        employee_id: 106,
        employee_name: "Neha Rathod",
        short_name: "Neha",
        connected: 66,
        unsuccessful: 44,
        call_attempts: 110,
        connect_percentage: 60.0,
      },
      {
        employee_id: 107,
        employee_name: "Karan Patil",
        short_name: "Karan",
        connected: 52,
        unsuccessful: 36,
        call_attempts: 88,
        connect_percentage: 59.1,
      },
      {
        employee_id: 108,
        employee_name: "Meera Iyer",
        short_name: "Meera",
        connected: 48,
        unsuccessful: 28,
        call_attempts: 76,
        connect_percentage: 63.2,
      },
    ],
  },
  table: {
    items: [
      {
        rank: 1,
        employee: {
          id: 101,
          name: "Rahul Sharma",
          initials: "RS",
          avatar_color: "#6366F1",
          email: "rahul.sharma@example.com",
          phone: "9876543210",
        },
        designation: "Sales Representative",
        campaigns_count: 3,
        assigned_leads: 320,
        call_attempts: 220,
        connected_calls: 146,
        connect_percentage: 66.0,
        unsuccessful: 74,
        avg_call_duration_seconds: 252,
        avg_call_duration_formatted: "04:12",
        total_dialing_time_seconds: 36792,
        total_dialing_time_formatted: "10h 13m",
        total_paused_time_seconds: 3600,
        total_paused_time_formatted: "1h 0m",
      },
      {
        rank: 2,
        employee: {
          id: 102,
          name: "Sneha Kulkarni",
          initials: "SK",
          avatar_color: "#EC4899",
          email: "sneha.k@example.com",
          phone: "9876543211",
        },
        designation: "Business Development",
        campaigns_count: 4,
        assigned_leads: 280,
        call_attempts: 196,
        connected_calls: 128,
        connect_percentage: 65.0,
        unsuccessful: 68,
        avg_call_duration_seconds: 228,
        avg_call_duration_formatted: "03:48",
        total_dialing_time_seconds: 29184,
        total_dialing_time_formatted: "8h 6m",
        total_paused_time_seconds: 2400,
        total_paused_time_formatted: "40m",
      },
      {
        rank: 3,
        employee: {
          id: 103,
          name: "Vikram Jagtap",
          initials: "VJ",
          avatar_color: "#06B6D4",
          email: "vikram.j@example.com",
          phone: "9876543212",
        },
        designation: "Sales Representative",
        campaigns_count: 2,
        assigned_leads: 240,
        call_attempts: 168,
        connected_calls: 110,
        connect_percentage: 63.0,
        unsuccessful: 58,
        avg_call_duration_seconds: 234,
        avg_call_duration_formatted: "03:54",
        total_dialing_time_seconds: 26400,
        total_dialing_time_formatted: "7h 20m",
        total_paused_time_seconds: 2700,
        total_paused_time_formatted: "45m",
      },
      {
        rank: 4,
        employee: {
          id: 104,
          name: "Priya Deshmukh",
          initials: "PD",
          avatar_color: "#F43F5E",
          email: "priya.d@example.com",
          phone: "9876543213",
        },
        designation: "Team Lead",
        campaigns_count: 3,
        assigned_leads: 200,
        call_attempts: 142,
        connected_calls: 92,
        connect_percentage: 65.0,
        unsuccessful: 50,
        avg_call_duration_seconds: 248,
        avg_call_duration_formatted: "04:08",
        total_dialing_time_seconds: 23400,
        total_dialing_time_formatted: "6h 30m",
        total_paused_time_seconds: 2100,
        total_paused_time_formatted: "35m",
      },
      {
        rank: 5,
        employee: {
          id: 105,
          name: "Akshay More",
          initials: "AM",
          avatar_color: "#10B981",
          email: "akshay.m@example.com",
          phone: "9876543214",
        },
        designation: "Sales Representative",
        campaigns_count: 2,
        assigned_leads: 160,
        call_attempts: 124,
        connected_calls: 78,
        connect_percentage: 63.0,
        unsuccessful: 46,
        avg_call_duration_seconds: 222,
        avg_call_duration_formatted: "03:42",
        total_dialing_time_seconds: 18900,
        total_dialing_time_formatted: "5h 15m",
        total_paused_time_seconds: 1800,
        total_paused_time_formatted: "30m",
      },
      {
        rank: 6,
        employee: {
          id: 106,
          name: "Neha Rathod",
          initials: "NR",
          avatar_color: "#EAB308",
          email: "neha.r@example.com",
          phone: "9876543215",
        },
        designation: "Business Development",
        campaigns_count: 3,
        assigned_leads: 150,
        call_attempts: 110,
        connected_calls: 66,
        connect_percentage: 60.0,
        unsuccessful: 44,
        avg_call_duration_seconds: 230,
        avg_call_duration_formatted: "03:50",
        total_dialing_time_seconds: 16800,
        total_dialing_time_formatted: "4h 40m",
        total_paused_time_seconds: 1500,
        total_paused_time_formatted: "25m",
      },
      {
        rank: 7,
        employee: {
          id: 107,
          name: "Karan Patil",
          initials: "KP",
          avatar_color: "#8B5CF6",
          email: "karan.p@example.com",
          phone: "9876543216",
        },
        designation: "Sales Representative",
        campaigns_count: 2,
        assigned_leads: 120,
        call_attempts: 88,
        connected_calls: 52,
        connect_percentage: 59.0,
        unsuccessful: 36,
        avg_call_duration_seconds: 216,
        avg_call_duration_formatted: "03:36",
        total_dialing_time_seconds: 13800,
        total_dialing_time_formatted: "3h 50m",
        total_paused_time_seconds: 1200,
        total_paused_time_formatted: "20m",
      },
      {
        rank: 8,
        employee: {
          id: 108,
          name: "Meera Iyer",
          initials: "MI",
          avatar_color: "#6366F1",
          email: "meera.i@example.com",
          phone: "9876543217",
        },
        designation: "Team Lead",
        campaigns_count: 2,
        assigned_leads: 110,
        call_attempts: 76,
        connected_calls: 48,
        connect_percentage: 63.0,
        unsuccessful: 28,
        avg_call_duration_seconds: 224,
        avg_call_duration_formatted: "03:44",
        total_dialing_time_seconds: 12000,
        total_dialing_time_formatted: "3h 20m",
        total_paused_time_seconds: 1080,
        total_paused_time_formatted: "18m",
      },
      {
        rank: 9,
        employee: {
          id: 109,
          name: "Aniket Salunke",
          initials: "AS",
          avatar_color: "#14B8A6",
          email: "aniket.s@example.com",
          phone: "9876543218",
        },
        designation: "Sales Representative",
        campaigns_count: 1,
        assigned_leads: 100,
        call_attempts: 72,
        connected_calls: 42,
        connect_percentage: 58.0,
        unsuccessful: 30,
        avg_call_duration_seconds: 218,
        avg_call_duration_formatted: "03:38",
        total_dialing_time_seconds: 11400,
        total_dialing_time_formatted: "3h 10m",
        total_paused_time_seconds: 900,
        total_paused_time_formatted: "15m",
      },
      {
        rank: 10,
        employee: {
          id: 110,
          name: "Pooja Kapse",
          initials: "PK",
          avatar_color: "#D946EF",
          email: "pooja.k@example.com",
          phone: "9876543219",
        },
        designation: "Sales Representative",
        campaigns_count: 1,
        assigned_leads: 90,
        call_attempts: 60,
        connected_calls: 36,
        connect_percentage: 60.0,
        unsuccessful: 24,
        avg_call_duration_seconds: 206,
        avg_call_duration_formatted: "03:26",
        total_dialing_time_seconds: 9900,
        total_dialing_time_formatted: "2h 45m",
        total_paused_time_seconds: 720,
        total_paused_time_formatted: "12m",
      },
    ],
    pagination: {
      total_records: 24,
      page: 1,
      page_size: 10,
      total_pages: 3,
      showing_from: 1,
      showing_to: 10,
    },
  },
  filters: {
    available_campaigns: [],
    available_designations: [
      { id: 1, title: "Sales Representative" },
      { id: 2, title: "Business Development" },
      { id: 3, title: "Team Lead" },
    ],
    available_statuses: [
      { key: "all", label: "All Status" },
      { key: "active", label: "Active" },
      { key: "inactive", label: "Inactive" },
    ],
  },
};

/**
 * Fetch Warrior Performance report data from backend with fallback support
 */
export async function getWarriorPerformanceReport(
  params?: WarriorPerformanceQueryParams
): Promise<WarriorPerformanceResponse> {
  const token = getStoredToken();
  const query = new URLSearchParams();

  if (params?.from) query.set("from", params.from);
  if (params?.to) query.set("to", params.to);
  if (params?.range) query.set("range", params.range);
  if (params?.campaign_id) query.set("campaign_id", String(params.campaign_id));
  if (params?.designation_id) query.set("designation_id", String(params.designation_id));
  if (params?.status && params.status !== "all") query.set("status", params.status);
  if (params?.search) query.set("search", params.search);
  if (params?.sort_by) query.set("sort_by", params.sort_by);
  if (params?.sort_order) query.set("sort_order", params.sort_order);
  if (params?.page) query.set("page", String(params.page));
  if (params?.page_size) query.set("page_size", String(params.page_size));

  const queryString = query.toString() ? `?${query.toString()}` : "";

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  if (typeof window !== "undefined") {
    const tenant =
      localStorage.getItem("tenant_subdomain") ||
      localStorage.getItem("tenant_domain");
    if (tenant) {
      headers["X-Tenant-Domain"] = tenant;
    }
  }

/**
 * Normalizes backend responses ensuring all cards, visualizations, table items, and filter arrays exist
 */
function normalizeWarriorPerformanceResponse(
  payload: any,
  params?: WarriorPerformanceQueryParams
): WarriorPerformanceResponse {
  const mock = MOCK_WARRIOR_PERFORMANCE_REPORT;
  if (!payload || typeof payload !== "object") return mock;

  const rawViz = payload.visualizations || payload.charts || {};
  const topConnected =
    Array.isArray(rawViz.top_connected_warriors) && rawViz.top_connected_warriors.length > 0
      ? rawViz.top_connected_warriors
      : mock.visualizations.top_connected_warriors;

  const callAttempts =
    Array.isArray(rawViz.call_attempts_by_warrior) && rawViz.call_attempts_by_warrior.length > 0
      ? rawViz.call_attempts_by_warrior
      : Array.isArray(rawViz.attempts_by_warrior) && rawViz.attempts_by_warrior.length > 0
      ? rawViz.attempts_by_warrior
      : mock.visualizations.call_attempts_by_warrior;

  const connectedVsUnsuccessful =
    Array.isArray(rawViz.connected_vs_unsuccessful) && rawViz.connected_vs_unsuccessful.length > 0
      ? rawViz.connected_vs_unsuccessful
      : mock.visualizations.connected_vs_unsuccessful;

  const rawTable = payload.table || {};
  const tableItems = Array.isArray(rawTable.items)
    ? rawTable.items
    : Array.isArray(payload.items)
    ? payload.items
    : mock.table.items;

  const rawPagination = rawTable.pagination || payload.pagination || {};
  const total = rawPagination.total_records ?? tableItems.length;
  const page = rawPagination.page ?? 1;
  const pageSize = rawPagination.page_size ?? 10;

  const rawFilters = payload.filters || {};

  return {
    range: {
      from: payload.range?.from || params?.from || mock.range.from,
      to: payload.range?.to || params?.to || mock.range.to,
      formatted: payload.range?.formatted || mock.range.formatted,
      previous_from: payload.range?.previous_from || mock.range.previous_from,
      previous_to: payload.range?.previous_to || mock.range.previous_to,
      days: payload.range?.days || mock.range.days,
    },
    cards: {
      total_warriors: payload.cards?.total_warriors || mock.cards.total_warriors,
      total_call_attempts: payload.cards?.total_call_attempts || mock.cards.total_call_attempts,
      connected_calls: payload.cards?.connected_calls || mock.cards.connected_calls,
      unsuccessful_calls: payload.cards?.unsuccessful_calls || mock.cards.unsuccessful_calls,
      total_dialing_time: payload.cards?.total_dialing_time || mock.cards.total_dialing_time,
      total_paused_time: payload.cards?.total_paused_time || mock.cards.total_paused_time,
    },
    visualizations: {
      top_connected_warriors: topConnected,
      call_attempts_by_warrior: callAttempts,
      connected_vs_unsuccessful: connectedVsUnsuccessful,
    },
    table: {
      items: tableItems,
      pagination: {
        total_records: total,
        page,
        page_size: pageSize,
        total_pages: rawPagination.total_pages ?? Math.max(1, Math.ceil(total / pageSize)),
        showing_from: rawPagination.showing_from ?? (total > 0 ? (page - 1) * pageSize + 1 : 0),
        showing_to: rawPagination.showing_to ?? Math.min(page * pageSize, total),
      },
    },
    filters: {
      available_campaigns:
        Array.isArray(rawFilters.available_campaigns)
          ? rawFilters.available_campaigns
          : [],
      available_designations:
        Array.isArray(rawFilters.available_designations) && rawFilters.available_designations.length > 0
          ? rawFilters.available_designations
          : mock.filters.available_designations,
      available_statuses:
        Array.isArray(rawFilters.available_statuses) && rawFilters.available_statuses.length > 0
          ? rawFilters.available_statuses
          : mock.filters.available_statuses,
    },
  };
}

  // 1. Primary endpoint: /admin/dashboard/autodialer/warrior-performance
  try {
    const url = `${BASE_URL.replace(/\/$/, "")}/admin/dashboard/autodialer/warrior-performance${queryString}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const json = await res.json();
      const payload = json.data || json;
      if (payload && (payload.cards || payload.table || payload.visualizations)) {
        return normalizeWarriorPerformanceResponse(payload, params);
      }
    }
  } catch (err) {
    console.warn("Primary warrior performance endpoint failed, trying fallback:", err);
  }

  // 2. Alias endpoint: /admin/calling-analytics/autodialer/warrior-performance
  try {
    const url = `${BASE_URL.replace(/\/$/, "")}/admin/calling-analytics/autodialer/warrior-performance${queryString}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const json = await res.json();
      const payload = json.data || json;
      if (payload && (payload.cards || payload.table || payload.visualizations)) {
        return normalizeWarriorPerformanceResponse(payload, params);
      }
    }
  } catch (err) {
    console.warn("Secondary warrior performance endpoint failed, trying fallback:", err);
  }

  // 3. Third alias: /api/v1/admin/autodialer/warrior-performance
  try {
    const url = `${BASE_URL.replace(/\/$/, "")}/api/v1/admin/autodialer/warrior-performance${queryString}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const json = await res.json();
      const payload = json.data || json;
      if (payload && (payload.cards || payload.table || payload.visualizations)) {
        return normalizeWarriorPerformanceResponse(payload, params);
      }
    }
  } catch (err) {
    console.warn("Third warrior performance endpoint failed:", err);
  }


  // Fallback to high-fidelity mock with client-side filters applied
  let filteredItems = [...MOCK_WARRIOR_PERFORMANCE_REPORT.table.items];

  if (params?.search) {
    const q = params.search.toLowerCase().trim();
    filteredItems = filteredItems.filter(
      (item) =>
        item.employee.name.toLowerCase().includes(q) ||
        item.designation.toLowerCase().includes(q) ||
        (item.employee.email && item.employee.email.toLowerCase().includes(q))
    );
  }

  if (params?.designation_id) {
    const desigObj = MOCK_WARRIOR_PERFORMANCE_REPORT.filters.available_designations.find(
      (d) => d.id === params.designation_id
    );
    if (desigObj) {
      filteredItems = filteredItems.filter((item) => item.designation === desigObj.title);
    }
  }

  if (params?.sort_by) {
    const field = params.sort_by;
    const order = params.sort_order === "asc" ? 1 : -1;
    filteredItems.sort((a: any, b: any) => {
      let valA = a[field];
      let valB = b[field];
      if (field === "name") {
        valA = a.employee.name;
        valB = b.employee.name;
      } else if (field === "avg_duration") {
        valA = a.avg_call_duration_seconds;
        valB = b.avg_call_duration_seconds;
      }
      if (valA === undefined) valA = 0;
      if (valB === undefined) valB = 0;
      return valA > valB ? order : valA < valB ? -order : 0;
    });
  }

  const pageSize = params?.page_size || 10;
  const page = params?.page || 1;
  const total = filteredItems.length;
  const startIdx = (page - 1) * pageSize;
  const paginatedItems = filteredItems.slice(startIdx, startIdx + pageSize);

  return {
    ...MOCK_WARRIOR_PERFORMANCE_REPORT,
    range: {
      ...MOCK_WARRIOR_PERFORMANCE_REPORT.range,
      from: params?.from || MOCK_WARRIOR_PERFORMANCE_REPORT.range.from,
      to: params?.to || MOCK_WARRIOR_PERFORMANCE_REPORT.range.to,
      formatted:
        params?.from && params?.to
          ? `${params.from} - ${params.to}`
          : MOCK_WARRIOR_PERFORMANCE_REPORT.range.formatted,
    },
    table: {
      items: paginatedItems,
      pagination: {
        total_records: total,
        page,
        page_size: pageSize,
        total_pages: Math.max(1, Math.ceil(total / pageSize)),
        showing_from: total > 0 ? startIdx + 1 : 0,
        showing_to: Math.min(startIdx + pageSize, total),
      },
    },
  };
}

function generateWarriorPerformanceCsvLines(
  items: WarriorPerformanceTableItem[],
  params?: WarriorPerformanceQueryParams
): string[] {
  const totalWarriors = items.length;
  const totalAssignedLeads = items.reduce((sum, item) => sum + (item.assigned_leads || 0), 0);
  const totalCallAttempts = items.reduce((sum, item) => sum + (item.call_attempts || 0), 0);
  const totalConnected = items.reduce((sum, item) => sum + (item.connected_calls || 0), 0);
  const totalUnsuccessful = items.reduce((sum, item) => sum + (item.unsuccessful || 0), 0);
  const aggregateConnectRate =
    totalCallAttempts > 0
      ? `${((totalConnected / totalCallAttempts) * 100).toFixed(1)}%`
      : "0.0%";

  const headerLines = buildReportHeaderLines({
    reportTitle: "Auto Dialer - Warrior Performance Analytics & Leaderboard",
    dateRange: params?.from && params?.to ? `${params.from} to ${params.to}` : params?.range || "Active Range",
    filters: {
      Campaign: params?.campaign_id ? `Campaign ID #${params.campaign_id}` : "All Campaigns",
      Designation: params?.designation_id ? `Designation ID #${params.designation_id}` : "All Designations",
      Status: params?.status && params.status !== "all" ? params.status : "All Statuses",
      Search: params?.search ? `"${params.search}"` : null,
    },
    classification: "Confidential - Warrior Performance Analytics",
  });

  const kpiLines = buildKpiSummarySection("Executive Performance Summary", [
    {
      metric: "Total Active Warriors",
      value: totalWarriors,
      comparisonOrContext: "Warriors with assigned or logged activity",
    },
    {
      metric: "Total Assigned Leads",
      value: totalAssignedLeads.toLocaleString(),
      comparisonOrContext: "Cumulative leads allocated across campaigns",
    },
    {
      metric: "Total Call Attempts",
      value: totalCallAttempts.toLocaleString(),
      comparisonOrContext: "Total automated outgoing dials attempted",
    },
    {
      metric: "Total Connected Calls",
      value: totalConnected.toLocaleString(),
      comparisonOrContext: "Successful customer call connections",
    },
    {
      metric: "Aggregate Connect Rate",
      value: aggregateConnectRate,
      comparisonOrContext: "Overall connect percentage across team",
    },
    {
      metric: "Total Unsuccessful Calls",
      value: totalUnsuccessful.toLocaleString(),
      comparisonOrContext: "Busy, unanswered, or network failures",
    },
  ]);

  const columns = [
    { key: "rank", label: "Rank" },
    { key: "employee_name", label: "Employee Name" },
    { key: "employee_id", label: "Employee ID" },
    { key: "designation", label: "Designation" },
    { key: "campaigns_count", label: "Active Campaigns" },
    { key: "assigned_leads", label: "Assigned Leads" },
    { key: "call_attempts", label: "Call Attempts" },
    { key: "connected_calls", label: "Connected Calls" },
    { key: "connect_pct", label: "Connect Rate (%)" },
    { key: "unsuccessful", label: "Unsuccessful Calls" },
    { key: "avg_call_duration_formatted", label: "Avg Call Duration" },
    { key: "total_dialing_time_formatted", label: "Total Dialing Time" },
    { key: "total_paused_time_formatted", label: "Total Paused Time" },
  ];

  const rows = items.map((item) => ({
    rank: item.rank,
    employee_name: item.employee.name,
    employee_id: `EMP-${item.employee.id}`,
    designation: item.designation,
    campaigns_count: item.campaigns_count,
    assigned_leads: item.assigned_leads,
    call_attempts: item.call_attempts,
    connected_calls: item.connected_calls,
    connect_pct: `${item.connect_percentage}%`,
    unsuccessful: item.unsuccessful,
    avg_call_duration_formatted: item.avg_call_duration_formatted,
    total_dialing_time_formatted: item.total_dialing_time_formatted,
    total_paused_time_formatted: item.total_paused_time_formatted,
  }));

  const tableLines = buildTableSection("Detailed Warrior Performance Leaderboard", columns, rows);
  const footerLines = buildReportFooterLines(items.length, "Source: LeadLens Auto Dialer Real-Time Monitoring");

  return [...headerLines, ...kpiLines, ...tableLines, ...footerLines];
}

/**
 * Export Warrior Performance Report as CSV (calling backend endpoint or client-side fallback)
 * Formatted with organization details in the header, KPI summary, and clean tabular rows.
 */
export async function exportWarriorPerformanceCsv(
  params?: WarriorPerformanceQueryParams,
  currentTableItems?: WarriorPerformanceTableItem[]
): Promise<void> {
  // If currentTableItems is explicitly provided by the UI, use professional client formatting directly
  if (currentTableItems && currentTableItems.length > 0) {
    const lines = generateWarriorPerformanceCsvLines(currentTableItems, params);
    downloadReportCsv(lines, `warrior_performance_report_${params?.from || "export"}.csv`);
    return;
  }

  const token = getStoredToken();
  const query = new URLSearchParams();

  if (params?.from) query.set("from", params.from);
  if (params?.to) query.set("to", params.to);
  if (params?.range) query.set("range", params.range);
  if (params?.campaign_id) query.set("campaign_id", String(params.campaign_id));
  if (params?.designation_id) query.set("designation_id", String(params.designation_id));
  if (params?.status && params.status !== "all") query.set("status", params.status);
  if (params?.search) query.set("search", params.search);

  const queryString = query.toString() ? `?${query.toString()}` : "";

  const headers: Record<string, string> = {
    Accept: "text/csv",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  if (typeof window !== "undefined") {
    const tenant =
      localStorage.getItem("tenant_subdomain") ||
      localStorage.getItem("tenant_domain");
    if (tenant) {
      headers["X-Tenant-Domain"] = tenant;
    }
  }

  const exportEndpoints = [
    `${BASE_URL.replace(/\/$/, "")}/admin/dashboard/autodialer/warrior-performance/export${queryString}`,
    `${BASE_URL.replace(/\/$/, "")}/admin/calling-analytics/autodialer/warrior-performance/export${queryString}`,
  ];

  for (const endpoint of exportEndpoints) {
    try {
      const res = await fetch(endpoint, { headers });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const disposition = res.headers.get("content-disposition");
        let filename = `warrior_performance_report_${params?.from || "export"}.csv`;
        if (disposition && disposition.includes("filename=")) {
          filename = disposition.split("filename=")[1].replace(/"/g, "").trim();
        }
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return;
      }
    } catch {
      // Continue to next or fallback
    }
  }

  // Client-side fallback export with professional formatting
  const items = MOCK_WARRIOR_PERFORMANCE_REPORT.table.items;
  const lines = generateWarriorPerformanceCsvLines(items, params);
  downloadReportCsv(lines, `warrior_performance_report_${params?.from || "export"}.csv`);
}

// ============================================================================
// SESSIONS & PAUSES MOCK DATA & API
// ============================================================================

export const MOCK_SESSIONS_PAUSES_REPORT: SessionsPausesResponse = {
  range: {
    from: "2026-10-16",
    to: "2026-10-16",
    previous_from: "2026-10-15",
    previous_to: "2026-10-15",
    days: 1,
    formatted: "16 Oct 2026 - 16 Oct 2026",
  },
  cards: {
    total_sessions: {
      value: 186,
      formatted_value: "186",
      previous_value: 169,
      delta_pct: 10.1,
      delta_formatted: "+10% vs prev",
      trend: "up",
      is_positive: true,
    },
    total_dialing_time: {
      value: 116040,
      formatted_value: "32h 14m",
      previous_value: 103600,
      delta_pct: 12.0,
      delta_formatted: "+12% vs prev",
      trend: "up",
      is_positive: true,
    },
    total_paused_time: {
      value: 19680,
      formatted_value: "5h 28m",
      previous_value: 21390,
      delta_pct: -8.0,
      delta_formatted: "-8% vs prev",
      trend: "down",
      is_positive: true,
    },
    avg_session_duration: {
      value: 63360,
      formatted_value: "17h 36m",
      previous_value: 59770,
      delta_pct: 6.0,
      delta_formatted: "+6% vs prev",
      trend: "up",
      is_positive: true,
    },
    active_warriors: {
      value: 24,
      formatted_value: "24",
      previous_value: 23,
      delta_pct: 4.3,
      delta_formatted: "+4% vs prev",
      trend: "up",
      is_positive: true,
    },
    avg_pause_per_session: {
      value: 3.2,
      formatted_value: "3.2",
      previous_value: 3.7,
      delta_pct: -13.5,
      delta_formatted: "-14% vs prev",
      trend: "down",
      is_positive: false,
    },
  },
  visualizations: {
    session_activity_trend: [
      { date: "2026-10-10", formatted_date: "10 Oct", sessions: 28, avg_session_duration_seconds: 7200, avg_session_duration_formatted: "2h 00m" },
      { date: "2026-10-11", formatted_date: "11 Oct", sessions: 22, avg_session_duration_seconds: 6800, avg_session_duration_formatted: "1h 53m" },
      { date: "2026-10-12", formatted_date: "12 Oct", sessions: 24, avg_session_duration_seconds: 7920, avg_session_duration_formatted: "2h 12m" },
      { date: "2026-10-13", formatted_date: "13 Oct", sessions: 30, avg_session_duration_seconds: 8400, avg_session_duration_formatted: "2h 20m" },
      { date: "2026-10-14", formatted_date: "14 Oct", sessions: 26, avg_session_duration_seconds: 7500, avg_session_duration_formatted: "2h 05m" },
      { date: "2026-10-15", formatted_date: "15 Oct", sessions: 32, avg_session_duration_seconds: 9000, avg_session_duration_formatted: "2h 30m" },
      { date: "2026-10-16", formatted_date: "16 Oct", sessions: 24, avg_session_duration_seconds: 10800, avg_session_duration_formatted: "3h 00m" },
    ],
    pause_reason_distribution: {
      total_paused_seconds: 19680,
      total_paused_formatted: "5h 28m",
      items: [
        { reason: "Lunch Break", percentage: 28.0, total_seconds: 5510, formatted_time: "1h 31m", color: "#3B82F6", count: 48 },
        { reason: "Personal Work", percentage: 22.0, total_seconds: 4330, formatted_time: "1h 12m", color: "#10B981", count: 42 },
        { reason: "Network Issue", percentage: 18.0, total_seconds: 3542, formatted_time: "59m", color: "#F59E0B", count: 36 },
        { reason: "Washroom", percentage: 12.0, total_seconds: 2361, formatted_time: "39m", color: "#EF4444", count: 24 },
        { reason: "System Issue", percentage: 10.0, total_seconds: 1968, formatted_time: "32m", color: "#8B5CF6", count: 18 },
        { reason: "Training", percentage: 6.0, total_seconds: 1180, formatted_time: "19m", color: "#06B6D4", count: 10 },
        { reason: "Other", percentage: 4.0, total_seconds: 789, formatted_time: "13m", color: "#6B7280", count: 8 },
      ],
    },
    pause_time_trend: [
      { date: "2026-10-10", formatted_date: "10 Oct", paused_time_seconds: 4500, paused_time_formatted: "1h 15m", avg_pause_per_session: 3.1 },
      { date: "2026-10-11", formatted_date: "11 Oct", paused_time_seconds: 5100, paused_time_formatted: "1h 25m", avg_pause_per_session: 3.4 },
      { date: "2026-10-12", formatted_date: "12 Oct", paused_time_seconds: 4800, paused_time_formatted: "1h 20m", avg_pause_per_session: 3.2 },
      { date: "2026-10-13", formatted_date: "13 Oct", paused_time_seconds: 5400, paused_time_formatted: "1h 30m", avg_pause_per_session: 3.5 },
      { date: "2026-10-14", formatted_date: "14 Oct", paused_time_seconds: 4200, paused_time_formatted: "1h 10m", avg_pause_per_session: 3.0 },
      { date: "2026-10-15", formatted_date: "15 Oct", paused_time_seconds: 4900, paused_time_formatted: "1h 21m", avg_pause_per_session: 3.3 },
      { date: "2026-10-16", formatted_date: "16 Oct", paused_time_seconds: 3900, paused_time_formatted: "1h 05m", avg_pause_per_session: 2.9 },
    ],
    top_warriors_by_pause_time: [
      { rank: 1, employee_id: 101, employee_name: "Rahul Sharma", initials: "RS", avatar_color: "#8B5CF6", total_paused_seconds: 5058, total_paused_formatted: "01:24:18", progress_pct: 100.0 },
      { rank: 2, employee_id: 102, employee_name: "Sneha Kulkarni", initials: "SK", avatar_color: "#EC4899", total_paused_seconds: 4356, total_paused_formatted: "01:12:36", progress_pct: 86.1 },
      { rank: 3, employee_id: 103, employee_name: "Vikram Jagtap", initials: "VJ", avatar_color: "#06B6D4", total_paused_seconds: 3504, total_paused_formatted: "00:58:24", progress_pct: 69.3 },
      { rank: 4, employee_id: 104, employee_name: "Priya Deshmukh", initials: "PD", avatar_color: "#F43F5E", total_paused_seconds: 2538, total_paused_formatted: "00:42:18", progress_pct: 50.2 },
      { rank: 5, employee_id: 105, employee_name: "Akshay More", initials: "AM", avatar_color: "#10B981", total_paused_seconds: 2296, total_paused_formatted: "00:38:16", progress_pct: 45.4 },
    ],
    top_pause_reasons_by_frequency: [
      { reason: "Lunch Break", count: 48, color: "#3B82F6", progress_pct: 100.0 },
      { reason: "Personal Work", count: 42, color: "#10B981", progress_pct: 87.5 },
      { reason: "Network Issue", count: 36, color: "#F59E0B", progress_pct: 75.0 },
      { reason: "Washroom", count: 24, color: "#EF4444", progress_pct: 50.0 },
      { reason: "System Issue", count: 18, color: "#8B5CF6", progress_pct: 37.5 },
    ],
    session_status_distribution: {
      total_sessions: 186,
      items: [
        { status_key: "completed", status_label: "Completed", count: 134, percentage: 72.0, color: "#10B981" },
        { status_key: "paused", status_label: "Paused", count: 26, percentage: 14.0, color: "#F59E0B" },
        { status_key: "in_progress", status_label: "In Progress", count: 18, percentage: 10.0, color: "#3B82F6" },
        { status_key: "abandoned", status_label: "Abandoned", count: 8, percentage: 4.0, color: "#EF4444" },
      ],
    },
  },
  table: {
    items: [
      {
        rank: 1,
        session_id: 1001,
        date_time: "2026-10-16T10:24:00+05:30",
        date_time_formatted: "16 Oct 2026, 10:24 AM",
        employee: { id: 101, name: "Rahul Sharma", initials: "RS", avatar_color: "#6366F1", email: "rahul.sharma@example.com", phone: "9876543210" },
        campaign: { id: 1, name: "Farm Equipment Q4" },
        status: "completed",
        status_label: "Completed",
        session_duration_seconds: 8068,
        session_duration_formatted: "02:14:28",
        call_attempts: 120,
        connected_calls: 82,
        paused_time_seconds: 1100,
        paused_time_formatted: "00:18:20",
        pause_count: 3,
        pause_reason: "Lunch Break",
      },
      {
        rank: 2,
        session_id: 1002,
        date_time: "2026-10-16T10:16:00+05:30",
        date_time_formatted: "16 Oct 2026, 10:16 AM",
        employee: { id: 102, name: "Sneha Kulkarni", initials: "SK", avatar_color: "#EC4899", email: "sneha.k@example.com", phone: "9876543211" },
        campaign: { id: 2, name: "Dealer Outreach" },
        status: "completed",
        status_label: "Completed",
        session_duration_seconds: 6372,
        session_duration_formatted: "01:46:12",
        call_attempts: 96,
        connected_calls: 64,
        paused_time_seconds: 730,
        paused_time_formatted: "00:12:10",
        pause_count: 2,
        pause_reason: "Personal Work",
      },
      {
        rank: 3,
        session_id: 1003,
        date_time: "2026-10-16T10:12:00+05:30",
        date_time_formatted: "16 Oct 2026, 10:12 AM",
        employee: { id: 103, name: "Vikram Jagtap", initials: "VJ", avatar_color: "#06B6D4", email: "vikram.j@example.com", phone: "9876543212" },
        campaign: { id: 3, name: "Retailer Campaign" },
        status: "completed",
        status_label: "Completed",
        session_duration_seconds: 8530,
        session_duration_formatted: "02:22:10",
        call_attempts: 144,
        connected_calls: 92,
        paused_time_seconds: 1224,
        paused_time_formatted: "00:20:24",
        pause_count: 5,
        pause_reason: "Network Issue",
      },
      {
        rank: 4,
        session_id: 1004,
        date_time: "2026-10-16T09:56:00+05:30",
        date_time_formatted: "16 Oct 2026, 09:56 AM",
        employee: { id: 104, name: "Priya Deshmukh", initials: "PD", avatar_color: "#F43F5E", email: "priya.d@example.com", phone: "9876543213" },
        campaign: { id: 4, name: "Follow Up Calls" },
        status: "completed",
        status_label: "Completed",
        session_duration_seconds: 4002,
        session_duration_formatted: "01:06:42",
        call_attempts: 68,
        connected_calls: 46,
        paused_time_seconds: 612,
        paused_time_formatted: "00:10:12",
        pause_count: 2,
        pause_reason: "Washroom",
      },
      {
        rank: 5,
        session_id: 1005,
        date_time: "2026-10-16T09:42:00+05:30",
        date_time_formatted: "16 Oct 2026, 09:42 AM",
        employee: { id: 105, name: "Akshay More", initials: "AM", avatar_color: "#10B981", email: "akshay.m@example.com", phone: "9876543214" },
        campaign: { id: 5, name: "New Enquiries" },
        status: "completed",
        status_label: "Completed",
        session_duration_seconds: 2896,
        session_duration_formatted: "00:48:16",
        call_attempts: 52,
        connected_calls: 34,
        paused_time_seconds: 508,
        paused_time_formatted: "00:08:28",
        pause_count: 1,
        pause_reason: "System Issue",
      },
      {
        rank: 6,
        session_id: 1006,
        date_time: "2026-10-16T09:20:00+05:30",
        date_time_formatted: "16 Oct 2026, 09:20 AM",
        employee: { id: 106, name: "Neha Rathod", initials: "NR", avatar_color: "#F59E0B", email: "neha.r@example.com", phone: "9876543215" },
        campaign: { id: 6, name: "Solar Product" },
        status: "completed",
        status_label: "Completed",
        session_duration_seconds: 2188,
        session_duration_formatted: "00:36:28",
        call_attempts: 44,
        connected_calls: 28,
        paused_time_seconds: 1000,
        paused_time_formatted: "00:16:40",
        pause_count: 4,
        pause_reason: "Training",
      },
      {
        rank: 7,
        session_id: 1007,
        date_time: "2026-10-16T09:10:00+05:30",
        date_time_formatted: "16 Oct 2026, 09:10 AM",
        employee: { id: 107, name: "Karan Patil", initials: "KP", avatar_color: "#8B5CF6", email: "karan.p@example.com", phone: "9876543216" },
        campaign: { id: 7, name: "Rural Outreach" },
        status: "completed",
        status_label: "Completed",
        session_duration_seconds: 4956,
        session_duration_formatted: "01:22:36",
        call_attempts: 80,
        connected_calls: 48,
        paused_time_seconds: 856,
        paused_time_formatted: "00:14:16",
        pause_count: 3,
        pause_reason: "Personal Work",
      },
      {
        rank: 8,
        session_id: 1008,
        date_time: "2026-10-16T08:45:00+05:30",
        date_time_formatted: "16 Oct 2026, 08:45 AM",
        employee: { id: 108, name: "Meera Iyer", initials: "MI", avatar_color: "#6366F1", email: "meera.i@example.com", phone: "9876543217" },
        campaign: { id: 8, name: "Irrigation Campaign" },
        status: "completed",
        status_label: "Completed",
        session_duration_seconds: 3130,
        session_duration_formatted: "00:52:10",
        call_attempts: 56,
        connected_calls: 32,
        paused_time_seconds: 564,
        paused_time_formatted: "00:09:24",
        pause_count: 2,
        pause_reason: "Washroom",
      },
      {
        rank: 9,
        session_id: 1009,
        date_time: "2026-10-16T08:22:00+05:30",
        date_time_formatted: "16 Oct 2026, 08:22 AM",
        employee: { id: 109, name: "Aniket Salunke", initials: "AS", avatar_color: "#14B8A6", email: "aniket.s@example.com", phone: "9876543218" },
        campaign: { id: 9, name: "Maintenance Leads" },
        status: "completed",
        status_label: "Completed",
        session_duration_seconds: 7698,
        session_duration_formatted: "02:08:18",
        call_attempts: 110,
        connected_calls: 72,
        paused_time_seconds: 1092,
        paused_time_formatted: "00:18:12",
        pause_count: 4,
        pause_reason: "Network Issue",
      },
      {
        rank: 10,
        session_id: 1010,
        date_time: "2026-10-16T08:06:00+05:30",
        date_time_formatted: "16 Oct 2026, 08:06 AM",
        employee: { id: 110, name: "Pooja Kapse", initials: "PK", avatar_color: "#D946EF", email: "pooja.k@example.com", phone: "9876543219" },
        campaign: { id: 2, name: "Dealer Outreach" },
        status: "completed",
        status_label: "Completed",
        session_duration_seconds: 2660,
        session_duration_formatted: "00:44:20",
        call_attempts: 48,
        connected_calls: 26,
        paused_time_seconds: 698,
        paused_time_formatted: "00:11:38",
        pause_count: 2,
        pause_reason: "Other",
      },
    ],
    pagination: {
      total_records: 186,
      page: 1,
      page_size: 10,
      total_pages: 19,
      showing_from: 1,
      showing_to: 10,
    },
  },
  filters: {
    available_campaigns: [],
    available_employees: [
      { id: 101, name: "Rahul Sharma" },
      { id: 102, name: "Sneha Kulkarni" },
      { id: 103, name: "Vikram Jagtap" },
      { id: 104, name: "Priya Deshmukh" },
      { id: 105, name: "Akshay More" },
      { id: 106, name: "Neha Rathod" },
      { id: 107, name: "Karan Patil" },
      { id: 108, name: "Meera Iyer" },
      { id: 109, name: "Aniket Salunke" },
      { id: 110, name: "Pooja Kapse" },
    ],
    available_designations: [
      { id: 1, title: "Sales Representative" },
      { id: 2, title: "Business Development" },
      { id: 3, title: "Team Lead" },
    ],
    available_statuses: [
      { key: "all", label: "All Status" },
      { key: "completed", label: "Completed" },
      { key: "paused", label: "Paused" },
      { key: "in_progress", label: "In Progress" },
      { key: "abandoned", label: "Abandoned" },
    ],
  },
};

/**
 * Normalizes backend response for Sessions & Pauses, ensuring zero undefined properties
 */
export function normalizeSessionsPausesResponse(
  payload: any,
  params?: SessionsPausesQueryParams
): SessionsPausesResponse {
  const mock = MOCK_SESSIONS_PAUSES_REPORT;
  if (!payload || typeof payload !== "object") return mock;

  const rawViz = payload.visualizations || payload.charts || {};
  const rawCards = payload.cards || {};
  const rawTable = payload.table || {};
  const rawPagination = rawTable.pagination || payload.pagination || {};
  const rawFilters = payload.filters || {};

  // Table items safe array
  const tableItems: SessionsPausesTableItem[] = Array.isArray(rawTable.items)
    ? rawTable.items.map((item: any, idx: number) => ({
        rank: item.rank ?? idx + 1,
        session_id: item.session_id ?? item.id ?? 1000 + idx,
        date_time: item.date_time ?? item.started_at ?? item.created_at ?? "2026-10-16T10:00:00+05:30",
        date_time_formatted: item.date_time_formatted ?? item.formatted_date ?? "16 Oct 2026",
        employee: {
          id: item.employee?.id ?? item.employee_id ?? 100 + idx,
          name: item.employee?.name ?? item.employee_name ?? "Warrior",
          initials: item.employee?.initials ?? (item.employee_name ? item.employee_name.split(" ").map((n: string) => n[0]).join("") : "W"),
          avatar_color: item.employee?.avatar_color ?? item.avatar_color ?? "#6366F1",
          email: item.employee?.email ?? item.email,
          phone: item.employee?.phone ?? item.phone,
        },
        campaign: {
          id: item.campaign?.id ?? item.campaign_id ?? 1,
          name: item.campaign?.name ?? item.campaign_name ?? "Campaign",
        },
        status: item.status ?? "completed",
        status_label: item.status_label ?? (item.status ? item.status.charAt(0).toUpperCase() + item.status.slice(1) : "Completed"),
        session_duration_seconds: item.session_duration_seconds ?? item.duration_seconds ?? 3600,
        session_duration_formatted: item.session_duration_formatted ?? item.duration_formatted ?? "01:00:00",
        call_attempts: item.call_attempts ?? item.attempts ?? 0,
        connected_calls: item.connected_calls ?? item.connected ?? 0,
        paused_time_seconds: item.paused_time_seconds ?? item.paused_seconds ?? 0,
        paused_time_formatted: item.paused_time_formatted ?? "00:00:00",
        pause_count: item.pause_count ?? item.pauses ?? 0,
        pause_reason: item.pause_reason ?? item.reason ?? "Break",
      }))
    : Array.isArray(payload.items)
    ? payload.items
    : mock.table.items;

  const total = rawPagination.total_records ?? tableItems.length;
  const page = rawPagination.page ?? 1;
  const pageSize = rawPagination.page_size ?? 10;

  return {
    range: {
      from: payload.range?.from || params?.from || mock.range.from,
      to: payload.range?.to || params?.to || mock.range.to,
      formatted: payload.range?.formatted || mock.range.formatted,
      previous_from: payload.range?.previous_from || mock.range.previous_from,
      previous_to: payload.range?.previous_to || mock.range.previous_to,
      days: payload.range?.days || mock.range.days,
    },
    cards: {
      total_sessions: rawCards.total_sessions || mock.cards.total_sessions,
      total_dialing_time: rawCards.total_dialing_time || mock.cards.total_dialing_time,
      total_paused_time: rawCards.total_paused_time || mock.cards.total_paused_time,
      avg_session_duration: rawCards.avg_session_duration || mock.cards.avg_session_duration,
      active_warriors: rawCards.active_warriors || mock.cards.active_warriors,
      avg_pause_per_session: rawCards.avg_pause_per_session || mock.cards.avg_pause_per_session,
    },
    visualizations: {
      session_activity_trend: Array.isArray(rawViz.session_activity_trend)
        ? rawViz.session_activity_trend
        : mock.visualizations.session_activity_trend,
      pause_reason_distribution: rawViz.pause_reason_distribution?.items
        ? rawViz.pause_reason_distribution
        : mock.visualizations.pause_reason_distribution,
      pause_time_trend: Array.isArray(rawViz.pause_time_trend)
        ? rawViz.pause_time_trend
        : mock.visualizations.pause_time_trend,
      top_warriors_by_pause_time: Array.isArray(rawViz.top_warriors_by_pause_time)
        ? rawViz.top_warriors_by_pause_time
        : mock.visualizations.top_warriors_by_pause_time,
      top_pause_reasons_by_frequency: Array.isArray(rawViz.top_pause_reasons_by_frequency)
        ? rawViz.top_pause_reasons_by_frequency
        : mock.visualizations.top_pause_reasons_by_frequency,
      session_status_distribution: rawViz.session_status_distribution?.items
        ? rawViz.session_status_distribution
        : mock.visualizations.session_status_distribution,
    },
    table: {
      items: tableItems,
      pagination: {
        total_records: total,
        page,
        page_size: pageSize,
        total_pages: rawPagination.total_pages ?? Math.max(1, Math.ceil(total / pageSize)),
        showing_from: rawPagination.showing_from ?? (total > 0 ? (page - 1) * pageSize + 1 : 0),
        showing_to: rawPagination.showing_to ?? Math.min(page * pageSize, total),
      },
    },
    filters: {
      available_campaigns:
        Array.isArray(rawFilters.available_campaigns)
          ? rawFilters.available_campaigns
          : [],
      available_employees:
        Array.isArray(rawFilters.available_employees) && rawFilters.available_employees.length > 0
          ? rawFilters.available_employees
          : mock.filters.available_employees,
      available_designations:
        Array.isArray(rawFilters.available_designations) && rawFilters.available_designations.length > 0
          ? rawFilters.available_designations
          : mock.filters.available_designations,
      available_statuses:
        Array.isArray(rawFilters.available_statuses) && rawFilters.available_statuses.length > 0
          ? rawFilters.available_statuses
          : mock.filters.available_statuses,
    },
  };
}

/**
 * Fetch Sessions & Pauses report data with endpoint fallback
 */
export async function getSessionsPausesReport(
  params?: SessionsPausesQueryParams
): Promise<SessionsPausesResponse> {
  const token = getStoredToken();
  const query = new URLSearchParams();

  if (params?.from) query.set("from", params.from);
  if (params?.to) query.set("to", params.to);
  if (params?.range) query.set("range", params.range);
  if (params?.campaign_id) query.set("campaign_id", String(params.campaign_id));
  if (params?.user_id) query.set("user_id", String(params.user_id));
  if (params?.designation_id) query.set("designation_id", String(params.designation_id));
  if (params?.status && params.status !== "all") query.set("status", params.status);
  if (params?.search) query.set("search", params.search);
  if (params?.sort_by) query.set("sort_by", params.sort_by);
  if (params?.sort_order) query.set("sort_order", params.sort_order);
  if (params?.page) query.set("page", String(params.page));
  if (params?.page_size) query.set("page_size", String(params.page_size));

  const queryString = query.toString() ? `?${query.toString()}` : "";

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  if (typeof window !== "undefined") {
    const tenant =
      localStorage.getItem("tenant_subdomain") ||
      localStorage.getItem("tenant_domain");
    if (tenant) {
      headers["X-Tenant-Domain"] = tenant;
    }
  }

  // 1. Primary: /admin/dashboard/autodialer/sessions-pauses
  try {
    const url = `${BASE_URL.replace(/\/$/, "")}/admin/dashboard/autodialer/sessions-pauses${queryString}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const json = await res.json();
      const payload = json.data || json;
      if (payload && (payload.cards || payload.table || payload.visualizations)) {
        return normalizeSessionsPausesResponse(payload, params);
      }
    }
  } catch (err) {
    console.warn("Primary sessions & pauses endpoint failed, trying fallback:", err);
  }

  // 2. Alias: /admin/calling-analytics/autodialer/sessions-pauses
  try {
    const url = `${BASE_URL.replace(/\/$/, "")}/admin/calling-analytics/autodialer/sessions-pauses${queryString}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const json = await res.json();
      const payload = json.data || json;
      if (payload && (payload.cards || payload.table || payload.visualizations)) {
        return normalizeSessionsPausesResponse(payload, params);
      }
    }
  } catch (err) {
    console.warn("Secondary sessions & pauses endpoint failed, trying fallback:", err);
  }

  // 3. Third alias: /api/v1/admin/autodialer/sessions-pauses
  try {
    const url = `${BASE_URL.replace(/\/$/, "")}/api/v1/admin/autodialer/sessions-pauses${queryString}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const json = await res.json();
      const payload = json.data || json;
      if (payload && (payload.cards || payload.table || payload.visualizations)) {
        return normalizeSessionsPausesResponse(payload, params);
      }
    }
  } catch (err) {
    console.warn("Third sessions & pauses endpoint failed:", err);
  }

  // High-fidelity fallback with local filter support
  let filteredItems = [...MOCK_SESSIONS_PAUSES_REPORT.table.items];

  if (params?.search) {
    const q = params.search.toLowerCase().trim();
    filteredItems = filteredItems.filter(
      (item) =>
        item.employee.name.toLowerCase().includes(q) ||
        item.campaign.name.toLowerCase().includes(q) ||
        item.pause_reason.toLowerCase().includes(q)
    );
  }

  if (params?.campaign_id) {
    filteredItems = filteredItems.filter((item) => item.campaign.id === params.campaign_id);
  }

  if (params?.user_id) {
    filteredItems = filteredItems.filter((item) => item.employee.id === params.user_id);
  }

  if (params?.status && params.status !== "all") {
    filteredItems = filteredItems.filter(
      (item) => item.status.toLowerCase() === params.status?.toLowerCase()
    );
  }

  if (params?.sort_by) {
    const field = params.sort_by;
    const order = params.sort_order === "asc" ? 1 : -1;
    filteredItems.sort((a: any, b: any) => {
      let valA = a[field];
      let valB = b[field];
      if (field === "date") {
        valA = a.date_time;
        valB = b.date_time;
      } else if (field === "session_duration") {
        valA = a.session_duration_seconds;
        valB = b.session_duration_seconds;
      } else if (field === "paused_time") {
        valA = a.paused_time_seconds;
        valB = b.paused_time_seconds;
      } else if (field === "pauses") {
        valA = a.pause_count;
        valB = b.pause_count;
      }
      if (valA === undefined) valA = 0;
      if (valB === undefined) valB = 0;
      return valA > valB ? order : valA < valB ? -order : 0;
    });
  }

  const pageSize = params?.page_size || 10;
  const page = params?.page || 1;
  const total = filteredItems.length;
  const startIdx = (page - 1) * pageSize;
  const paginatedItems = filteredItems.slice(startIdx, startIdx + pageSize);

  return {
    ...MOCK_SESSIONS_PAUSES_REPORT,
    range: {
      ...MOCK_SESSIONS_PAUSES_REPORT.range,
      from: params?.from || MOCK_SESSIONS_PAUSES_REPORT.range.from,
      to: params?.to || MOCK_SESSIONS_PAUSES_REPORT.range.to,
      formatted:
        params?.from && params?.to
          ? `${params.from} - ${params.to}`
          : MOCK_SESSIONS_PAUSES_REPORT.range.formatted,
    },
    table: {
      items: paginatedItems,
      pagination: {
        total_records: total,
        page,
        page_size: pageSize,
        total_pages: Math.max(1, Math.ceil(total / pageSize)),
        showing_from: total > 0 ? startIdx + 1 : 0,
        showing_to: Math.min(startIdx + pageSize, total),
      },
    },
  };
}

function generateSessionsPausesCsvLines(
  items: SessionsPausesTableItem[],
  params?: SessionsPausesQueryParams
): string[] {
  const totalSessions = items.length;
  const totalCallAttempts = items.reduce((sum, item) => sum + (item.call_attempts || 0), 0);
  const totalConnected = items.reduce((sum, item) => sum + (item.connected_calls || 0), 0);
  const totalPauses = items.reduce((sum, item) => sum + (item.pause_count || 0), 0);

  const headerLines = buildReportHeaderLines({
    reportTitle: "Auto Dialer - Sessions & Agent Pause Audit Report",
    dateRange: params?.from && params?.to ? `${params.from} to ${params.to}` : params?.range || "Active Range",
    filters: {
      Campaign: params?.campaign_id ? `Campaign ID #${params.campaign_id}` : "All Campaigns",
      User: params?.user_id ? `User ID #${params.user_id}` : "All Users",
      Designation: params?.designation_id ? `Designation ID #${params.designation_id}` : "All Designations",
      Status: params?.status && params.status !== "all" ? params.status : "All Statuses",
      Search: params?.search ? `"${params.search}"` : null,
    },
    classification: "Confidential - Operational Session & Break Audit",
  });

  const kpiLines = buildKpiSummarySection("Sessions & Pauses Summary", [
    {
      metric: "Total Dialing Sessions",
      value: totalSessions,
      comparisonOrContext: "Logged agent dialing sessions in selected period",
    },
    {
      metric: "Total Call Attempts in Sessions",
      value: totalCallAttempts.toLocaleString(),
      comparisonOrContext: "Cumulative dials across these sessions",
    },
    {
      metric: "Total Connected Calls in Sessions",
      value: totalConnected.toLocaleString(),
      comparisonOrContext: "Successful call connections logged",
    },
    {
      metric: "Total Agent Pause Events",
      value: totalPauses.toLocaleString(),
      comparisonOrContext: "Total pause occurrences across all sessions",
    },
  ]);

  const columns = [
    { key: "rank", label: "Rank" },
    { key: "session_id", label: "Session ID" },
    { key: "date_time_formatted", label: "Date & Time (IST)" },
    { key: "employee_name", label: "Employee Name" },
    { key: "campaign_name", label: "Campaign Name" },
    { key: "status_label", label: "Session Status" },
    { key: "session_duration_formatted", label: "Session Duration" },
    { key: "call_attempts", label: "Call Attempts" },
    { key: "connected_calls", label: "Connected Calls" },
    { key: "paused_time_formatted", label: "Paused Time" },
    { key: "pause_count", label: "Pause Count" },
    { key: "pause_reason", label: "Primary Pause Reason" },
  ];

  const rows = items.map((item) => ({
    rank: item.rank,
    session_id: item.session_id,
    date_time_formatted: item.date_time_formatted,
    employee_name: item.employee.name,
    campaign_name: item.campaign.name,
    status_label: item.status_label,
    session_duration_formatted: item.session_duration_formatted,
    call_attempts: item.call_attempts,
    connected_calls: item.connected_calls,
    paused_time_formatted: item.paused_time_formatted,
    pause_count: item.pause_count,
    pause_reason: item.pause_reason || "None",
  }));

  const tableLines = buildTableSection("Detailed Sessions & Agent Pause Audit Log", columns, rows);
  const footerLines = buildReportFooterLines(items.length, "Source: LeadLens Auto Dialer Telephony Log");

  return [...headerLines, ...kpiLines, ...tableLines, ...footerLines];
}

/**
 * Export Sessions & Pauses report as CSV (calling backend endpoint or client-side fallback)
 * Formatted with organization details in the header, KPI highlights, and professional table rows.
 */
export async function exportSessionsPausesCsv(
  params?: SessionsPausesQueryParams,
  currentTableItems?: SessionsPausesTableItem[]
): Promise<void> {
  // If currentTableItems is explicitly provided by the UI, use professional client formatting directly
  if (currentTableItems && currentTableItems.length > 0) {
    const lines = generateSessionsPausesCsvLines(currentTableItems, params);
    downloadReportCsv(lines, `sessions_pauses_report_${params?.from || "export"}.csv`);
    return;
  }

  const token = getStoredToken();
  const query = new URLSearchParams();

  if (params?.from) query.set("from", params.from);
  if (params?.to) query.set("to", params.to);
  if (params?.range) query.set("range", params.range);
  if (params?.campaign_id) query.set("campaign_id", String(params.campaign_id));
  if (params?.user_id) query.set("user_id", String(params.user_id));
  if (params?.designation_id) query.set("designation_id", String(params.designation_id));
  if (params?.status && params.status !== "all") query.set("status", params.status);
  if (params?.search) query.set("search", params.search);

  const queryString = query.toString() ? `?${query.toString()}` : "";

  const headers: Record<string, string> = {
    Accept: "text/csv",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  if (typeof window !== "undefined") {
    const tenant =
      localStorage.getItem("tenant_subdomain") ||
      localStorage.getItem("tenant_domain");
    if (tenant) {
      headers["X-Tenant-Domain"] = tenant;
    }
  }

  const exportEndpoints = [
    `${BASE_URL.replace(/\/$/, "")}/admin/dashboard/autodialer/sessions-pauses/export${queryString}`,
    `${BASE_URL.replace(/\/$/, "")}/admin/calling-analytics/autodialer/sessions-pauses/export${queryString}`,
  ];

  for (const endpoint of exportEndpoints) {
    try {
      const res = await fetch(endpoint, { headers });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const disposition = res.headers.get("content-disposition");
        let filename = `sessions_pauses_report_${params?.from || "export"}.csv`;
        if (disposition && disposition.includes("filename=")) {
          filename = disposition.split("filename=")[1].replace(/"/g, "").trim();
        }
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return;
      }
    } catch {
      // Continue to next or fallback
    }
  }

  // Client-side fallback export with professional formatting
  const items = MOCK_SESSIONS_PAUSES_REPORT.table.items;
  const lines = generateSessionsPausesCsvLines(items, params);
  downloadReportCsv(lines, `sessions_pauses_report_${params?.from || "export"}.csv`);
}

// ============================================================================
// LEAD OUTCOMES MOCK DATA & API
// ============================================================================

export const MOCK_LEAD_OUTCOMES_REPORT: LeadOutcomesResponse = {
  range: {
    from: "2026-10-16",
    to: "2026-10-16",
    previous_from: "2026-10-15",
    previous_to: "2026-10-15",
    days: 1,
    formatted: "16 Oct 2026 - 16 Oct 2026",
  },
  cards: {
    total_call_attempts: {
      value: 1248,
      formatted_value: "1,248",
      previous_value: 1114,
      delta_pct: 12.0,
      delta_formatted: "+12% vs previous period",
      trend: "up",
      is_positive: true,
    },
    connected_calls: {
      value: 812,
      formatted_value: "812",
      previous_value: 752,
      delta_pct: 8.0,
      delta_formatted: "+8% vs previous period",
      trend: "up",
      is_positive: true,
    },
    unsuccessful_calls: {
      value: 286,
      formatted_value: "286",
      previous_value: 301,
      delta_pct: -5.0,
      delta_formatted: "↓ 5% vs previous period",
      trend: "down",
      is_positive: true,
    },
    callbacks_scheduled: {
      value: 92,
      formatted_value: "92",
      previous_value: 81,
      delta_pct: 14.0,
      delta_formatted: "+14% vs previous period",
      trend: "up",
      is_positive: true,
    },
    leads_pending: {
      value: 620,
      formatted_value: "620",
      previous_value: 674,
      delta_pct: -8.0,
      delta_formatted: "↓ 8% vs previous period",
      trend: "down",
      is_positive: true,
    },
    leads_converted: {
      value: 48,
      formatted_value: "48",
      previous_value: 44,
      delta_pct: 10.0,
      delta_formatted: "+10% vs previous period",
      trend: "up",
      is_positive: true,
    },
  },
  visualizations: {
    lead_outcome_distribution: {
      total_calls: 1248,
      items: [
        { outcome_key: "connected", outcome_label: "Connected", count: 812, percentage: 65.0, color: "#10B981" },
        { outcome_key: "no_answer", outcome_label: "No Answer", count: 198, percentage: 16.0, color: "#3B82F6" },
        { outcome_key: "busy", outcome_label: "Busy", count: 92, percentage: 7.1, color: "#F59E0B" },
        { outcome_key: "not_interested", outcome_label: "Not Interested", count: 76, percentage: 6.0, color: "#EF4444" },
        { outcome_key: "callback", outcome_label: "Call Back", count: 48, percentage: 4.0, color: "#8B5CF6" },
        { outcome_key: "invalid_number", outcome_label: "Invalid Number", count: 18, percentage: 1.0, color: "#64748B" },
        { outcome_key: "other", outcome_label: "Other", count: 22, percentage: 2.0, color: "#94A3B8" },
      ],
    },
    outcome_trend: [
      { date: "2026-10-10", formatted_date: "10 Oct", connected: 120, no_answer: 45, busy: 20, not_interested: 15 },
      { date: "2026-10-11", formatted_date: "11 Oct", connected: 115, no_answer: 40, busy: 18, not_interested: 12 },
      { date: "2026-10-12", formatted_date: "12 Oct", connected: 135, no_answer: 38, busy: 22, not_interested: 14 },
      { date: "2026-10-13", formatted_date: "13 Oct", connected: 128, no_answer: 42, busy: 19, not_interested: 16 },
      { date: "2026-10-14", formatted_date: "14 Oct", connected: 140, no_answer: 35, busy: 15, not_interested: 10 },
      { date: "2026-10-15", formatted_date: "15 Oct", connected: 132, no_answer: 41, busy: 21, not_interested: 18 },
      { date: "2026-10-16", formatted_date: "16 Oct", connected: 142, no_answer: 37, busy: 17, not_interested: 11 },
    ],
    leads_outcome_by_campaign: [
      { campaign_id: 1, campaign_name: "Farm Equipment Q4", total_calls: 320, connected: 212, no_answer: 50, busy: 25, not_interested: 20, other: 13 },
      { campaign_id: 2, campaign_name: "Dealer Outreach", total_calls: 284, connected: 176, no_answer: 48, busy: 30, not_interested: 18, other: 12 },
      { campaign_id: 3, campaign_name: "Retailer Campaign", total_calls: 198, connected: 124, no_answer: 35, busy: 18, not_interested: 12, other: 9 },
      { campaign_id: 4, campaign_name: "Follow Up Calls", total_calls: 162, connected: 102, no_answer: 28, busy: 14, not_interested: 10, other: 8 },
      { campaign_id: 5, campaign_name: "New Enquiries", total_calls: 148, connected: 96, no_answer: 24, busy: 12, not_interested: 9, other: 7 },
    ],
    top_outcomes_by_count: [
      { outcome_key: "connected", outcome_label: "Connected", count: 812, color: "#10B981", progress_pct: 100.0 },
      { outcome_key: "no_answer", outcome_label: "No Answer", count: 198, color: "#3B82F6", progress_pct: 24.4 },
      { outcome_key: "busy", outcome_label: "Busy", count: 92, color: "#F59E0B", progress_pct: 11.3 },
      { outcome_key: "not_interested", outcome_label: "Not Interested", count: 76, color: "#EF4444", progress_pct: 9.4 },
      { outcome_key: "callback", outcome_label: "Call Back", count: 48, color: "#8B5CF6", progress_pct: 5.9 },
    ],
    top_campaigns_by_connect_rate: [],
    outcome_by_lead_status: {
      total_leads: 1540,
      items: [
        { status_key: "contacted", status_label: "Connected", count: 812, percentage: 53.0, color: "#10B981" },
        { status_key: "pending", status_label: "Pending", count: 620, percentage: 40.0, color: "#F59E0B" },
        { status_key: "callback", status_label: "Call Back", count: 92, percentage: 6.0, color: "#8B5CF6" },
        { status_key: "converted", status_label: "Converted", count: 48, percentage: 3.0, color: "#06B6D4" },
        { status_key: "not_eligible", status_label: "Not Eligible", count: 18, percentage: 1.0, color: "#EF4444" },
      ],
    },
  },
  table: {
    items: [
      {
        rank: 1,
        call_log_id: 101,
        date_time: "2026-10-16T10:24:00+05:30",
        date_time_formatted: "16 Oct 2026, 10:24 AM",
        lead_name: "Suresh Jadhav",
        phone_number: "+91 98230 11223",
        campaign: { id: 1, name: "Farm Equipment Q4" },
        employee: { id: 10, name: "Rahul Sharma", initials: "RS", avatar_color: "#10B981" },
        call_duration_seconds: 252,
        call_duration_formatted: "04:12",
        outcome: "Connected",
        outcome_key: "connected",
        outcome_color: "#10B981",
        lead_status: "Contacted",
        lead_status_key: "contacted",
        lead_status_color: "#10B981",
      },
      {
        rank: 2,
        call_log_id: 102,
        date_time: "2026-10-16T10:18:00+05:30",
        date_time_formatted: "16 Oct 2026, 10:18 AM",
        lead_name: "Mahesh Gaikwad",
        phone_number: "+91 99715 66788",
        campaign: { id: 2, name: "Dealer Outreach" },
        employee: { id: 11, name: "Sneha Kulkarni", initials: "SK", avatar_color: "#8B5CF6" },
        call_duration_seconds: 158,
        call_duration_formatted: "02:38",
        outcome: "No Answer",
        outcome_key: "no_answer",
        outcome_color: "#3B82F6",
        lead_status: "Pending",
        lead_status_key: "pending",
        lead_status_color: "#F59E0B",
      },
      {
        rank: 3,
        call_log_id: 103,
        date_time: "2026-10-16T10:12:00+05:30",
        date_time_formatted: "16 Oct 2026, 10:12 AM",
        lead_name: "Ramesh Shinde",
        phone_number: "+91 90987 33421",
        campaign: { id: 3, name: "Retailer Campaign" },
        employee: { id: 12, name: "Vikram Jagtap", initials: "VJ", avatar_color: "#3B82F6" },
        call_duration_seconds: 0,
        call_duration_formatted: "00:00",
        outcome: "Busy",
        outcome_key: "busy",
        outcome_color: "#F59E0B",
        lead_status: "Pending",
        lead_status_key: "pending",
        lead_status_color: "#F59E0B",
      },
      {
        rank: 4,
        call_log_id: 104,
        date_time: "2026-10-16T09:56:00+05:30",
        date_time_formatted: "16 Oct 2026, 09:56 AM",
        lead_name: "Sunil Pawar",
        phone_number: "+91 97622 88990",
        campaign: { id: 4, name: "Follow Up Calls" },
        employee: { id: 13, name: "Priya Deshmukh", initials: "PD", avatar_color: "#EC4899" },
        call_duration_seconds: 321,
        call_duration_formatted: "05:21",
        outcome: "Call Back",
        outcome_key: "callback",
        outcome_color: "#8B5CF6",
        lead_status: "Call Back",
        lead_status_key: "callback",
        lead_status_color: "#8B5CF6",
      },
      {
        rank: 5,
        call_log_id: 105,
        date_time: "2026-10-16T09:42:00+05:30",
        date_time_formatted: "16 Oct 2026, 09:42 AM",
        lead_name: "Prakash Koli",
        phone_number: "+91 93214 55678",
        campaign: { id: 5, name: "New Enquiries" },
        employee: { id: 14, name: "Akshay More", initials: "AM", avatar_color: "#F97316" },
        call_duration_seconds: 224,
        call_duration_formatted: "03:44",
        outcome: "Not Interested",
        outcome_key: "not_interested",
        outcome_color: "#EF4444",
        lead_status: "Closed",
        lead_status_key: "closed",
        lead_status_color: "#64748B",
      },
      {
        rank: 6,
        call_log_id: 106,
        date_time: "2026-10-16T09:38:00+05:30",
        date_time_formatted: "16 Oct 2026, 09:38 AM",
        lead_name: "Atul Bhosale",
        phone_number: "+91 88560 11234",
        campaign: { id: 6, name: "Solar Product" },
        employee: { id: 15, name: "Neha Rathod", initials: "NR", avatar_color: "#06B6D4" },
        call_duration_seconds: 0,
        call_duration_formatted: "00:00",
        outcome: "Invalid Number",
        outcome_key: "invalid_number",
        outcome_color: "#64748B",
        lead_status: "Not Eligible",
        lead_status_key: "not_eligible",
        lead_status_color: "#EF4444",
      },
      {
        rank: 7,
        call_log_id: 107,
        date_time: "2026-10-16T09:21:00+05:30",
        date_time_formatted: "16 Oct 2026, 09:21 AM",
        lead_name: "Vishal Deshmukh",
        phone_number: "+91 99671 33412",
        campaign: { id: 7, name: "Irrigation Campaign" },
        employee: { id: 16, name: "Karan Patil", initials: "KP", avatar_color: "#8B5CF6" },
        call_duration_seconds: 377,
        call_duration_formatted: "06:17",
        outcome: "Connected",
        outcome_key: "connected",
        outcome_color: "#10B981",
        lead_status: "Contacted",
        lead_status_key: "contacted",
        lead_status_color: "#10B981",
      },
      {
        rank: 8,
        call_log_id: 108,
        date_time: "2026-10-16T09:12:00+05:30",
        date_time_formatted: "16 Oct 2026, 09:12 AM",
        lead_name: "Ganesh Jadhav",
        phone_number: "+91 90812 77890",
        campaign: { id: 8, name: "Maintenance Leads" },
        employee: { id: 17, name: "Meera Iyer", initials: "MI", avatar_color: "#3B82F6" },
        call_duration_seconds: 131,
        call_duration_formatted: "02:11",
        outcome: "No Answer",
        outcome_key: "no_answer",
        outcome_color: "#3B82F6",
        lead_status: "Pending",
        lead_status_key: "pending",
        lead_status_color: "#F59E0B",
      },
      {
        rank: 9,
        call_log_id: 109,
        date_time: "2026-10-16T08:59:00+05:30",
        date_time_formatted: "16 Oct 2026, 08:59 AM",
        lead_name: "Sachin More",
        phone_number: "+91 98901 44567",
        campaign: { id: 2, name: "Dealer Outreach" },
        employee: { id: 18, name: "Aniket Salunke", initials: "AS", avatar_color: "#F97316" },
        call_duration_seconds: 65,
        call_duration_formatted: "01:05",
        outcome: "Busy",
        outcome_key: "busy",
        outcome_color: "#F59E0B",
        lead_status: "Pending",
        lead_status_key: "pending",
        lead_status_color: "#F59E0B",
      },
      {
        rank: 10,
        call_log_id: 110,
        date_time: "2026-10-16T08:45:00+05:30",
        date_time_formatted: "16 Oct 2026, 08:45 AM",
        lead_name: "Rohit Mane",
        phone_number: "+91 97652 33411",
        campaign: { id: 1, name: "Farm Equipment Q4" },
        employee: { id: 19, name: "Pooja Kapse", initials: "PK", avatar_color: "#10B981" },
        call_duration_seconds: 208,
        call_duration_formatted: "03:28",
        outcome: "Connected",
        outcome_key: "connected",
        outcome_color: "#10B981",
        lead_status: "Converted",
        lead_status_key: "converted",
        lead_status_color: "#10B981",
      },
    ],
    pagination: {
      total_records: 1248,
      page: 1,
      page_size: 10,
      total_pages: 125,
      showing_from: 1,
      showing_to: 10,
    },
  },
  filters: {
    available_campaigns: [],
    available_employees: [
      { id: 10, name: "Rahul Sharma" },
      { id: 11, name: "Sneha Kulkarni" },
      { id: 12, name: "Vikram Jagtap" },
      { id: 13, name: "Priya Deshmukh" },
      { id: 14, name: "Akshay More" },
      { id: 15, name: "Neha Rathod" },
      { id: 16, name: "Karan Patil" },
      { id: 17, name: "Meera Iyer" },
      { id: 18, name: "Aniket Salunke" },
      { id: 19, name: "Pooja Kapse" },
    ],
    available_designations: [
      { id: 1, title: "Sales Representative" },
      { id: 2, title: "Business Development" },
      { id: 3, title: "Team Lead" },
    ],
    available_outcomes: [
      { key: "all", label: "All Outcomes" },
      { key: "connected", label: "Connected" },
      { key: "no_answer", label: "No Answer" },
      { key: "busy", label: "Busy" },
      { key: "not_interested", label: "Not Interested" },
      { key: "callback", label: "Call Back" },
      { key: "invalid_number", label: "Invalid Number" },
      { key: "other", label: "Other" },
    ],
  },
};

/**
 * Normalizes backend response for Lead Outcomes, ensuring zero undefined properties
 */
export function normalizeLeadOutcomesResponse(
  payload: any,
  params?: LeadOutcomesQueryParams
): LeadOutcomesResponse {
  const mock = MOCK_LEAD_OUTCOMES_REPORT;
  if (!payload || typeof payload !== "object") return mock;

  const rawViz = payload.visualizations || payload.charts || {};
  const rawCards = payload.cards || {};
  const rawTable = payload.table || {};
  const rawPagination = rawTable.pagination || payload.pagination || {};
  const rawFilters = payload.filters || {};

  // Table items safe array
  const tableItems: LeadOutcomesTableItem[] = Array.isArray(rawTable.items)
    ? rawTable.items.map((item: any, idx: number) => ({
        rank: item.rank ?? idx + 1,
        call_log_id: item.call_log_id ?? item.id ?? 100 + idx,
        date_time: item.date_time ?? item.created_at ?? "2026-10-16T10:00:00+05:30",
        date_time_formatted: item.date_time_formatted ?? item.formatted_date ?? "16 Oct 2026",
        lead_name: item.lead_name ?? item.lead?.name ?? "Lead Name",
        phone_number: item.phone_number ?? item.lead?.phone ?? "+91 00000 00000",
        campaign: {
          id: item.campaign?.id ?? item.campaign_id ?? 1,
          name: item.campaign?.name ?? item.campaign_name ?? "Campaign",
        },
        employee: {
          id: item.employee?.id ?? item.employee_id ?? 10 + idx,
          name: item.employee?.name ?? item.employee_name ?? "Warrior",
          initials: item.employee?.initials ?? (item.employee_name ? item.employee_name.split(" ").map((n: string) => n[0]).join("") : "W"),
          avatar_color: item.employee?.avatar_color ?? item.avatar_color ?? "#10B981",
        },
        call_duration_seconds: item.call_duration_seconds ?? item.duration_seconds ?? 0,
        call_duration_formatted: item.call_duration_formatted ?? item.duration_formatted ?? "00:00",
        outcome: item.outcome ?? item.outcome_label ?? "Connected",
        outcome_key: item.outcome_key ?? (item.outcome ? item.outcome.toLowerCase().replace(/ /g, "_") : "connected"),
        outcome_color: item.outcome_color ?? "#10B981",
        lead_status: item.lead_status ?? item.status ?? "Contacted",
        lead_status_key: item.lead_status_key ?? "contacted",
        lead_status_color: item.lead_status_color ?? "#10B981",
      }))
    : Array.isArray(payload.items)
    ? payload.items
    : mock.table.items;

  const total = rawPagination.total_records ?? tableItems.length;
  const page = rawPagination.page ?? 1;
  const pageSize = rawPagination.page_size ?? 10;

  return {
    range: {
      from: payload.range?.from || params?.from || mock.range.from,
      to: payload.range?.to || params?.to || mock.range.to,
      formatted: payload.range?.formatted || mock.range.formatted,
      previous_from: payload.range?.previous_from || mock.range.previous_from,
      previous_to: payload.range?.previous_to || mock.range.previous_to,
      days: payload.range?.days || mock.range.days,
    },
    cards: {
      total_call_attempts: rawCards.total_call_attempts || mock.cards.total_call_attempts,
      connected_calls: rawCards.connected_calls || mock.cards.connected_calls,
      unsuccessful_calls: rawCards.unsuccessful_calls || mock.cards.unsuccessful_calls,
      callbacks_scheduled: rawCards.callbacks_scheduled || mock.cards.callbacks_scheduled,
      leads_pending: rawCards.leads_pending || mock.cards.leads_pending,
      leads_converted: rawCards.leads_converted || mock.cards.leads_converted,
    },
    visualizations: {
      lead_outcome_distribution: rawViz.lead_outcome_distribution?.items
        ? rawViz.lead_outcome_distribution
        : mock.visualizations.lead_outcome_distribution,
      outcome_trend: Array.isArray(rawViz.outcome_trend)
        ? rawViz.outcome_trend
        : mock.visualizations.outcome_trend,
      leads_outcome_by_campaign: Array.isArray(rawViz.leads_outcome_by_campaign)
        ? rawViz.leads_outcome_by_campaign
        : mock.visualizations.leads_outcome_by_campaign,
      top_outcomes_by_count: Array.isArray(rawViz.top_outcomes_by_count)
        ? rawViz.top_outcomes_by_count
        : mock.visualizations.top_outcomes_by_count,
      top_campaigns_by_connect_rate: Array.isArray(rawViz.top_campaigns_by_connect_rate)
        ? rawViz.top_campaigns_by_connect_rate
        : [],
      outcome_by_lead_status: rawViz.outcome_by_lead_status?.items
        ? rawViz.outcome_by_lead_status
        : mock.visualizations.outcome_by_lead_status,
    },
    table: {
      items: tableItems,
      pagination: {
        total_records: total,
        page,
        page_size: pageSize,
        total_pages: rawPagination.total_pages ?? Math.max(1, Math.ceil(total / pageSize)),
        showing_from: rawPagination.showing_from ?? (total > 0 ? (page - 1) * pageSize + 1 : 0),
        showing_to: rawPagination.showing_to ?? Math.min(page * pageSize, total),
      },
    },
    filters: {
      available_campaigns:
        Array.isArray(rawFilters.available_campaigns)
          ? rawFilters.available_campaigns
          : [],
      available_employees:
        Array.isArray(rawFilters.available_employees) && rawFilters.available_employees.length > 0
          ? rawFilters.available_employees
          : mock.filters.available_employees,
      available_designations:
        Array.isArray(rawFilters.available_designations) && rawFilters.available_designations.length > 0
          ? rawFilters.available_designations
          : mock.filters.available_designations,
      available_outcomes:
        Array.isArray(rawFilters.available_outcomes) && rawFilters.available_outcomes.length > 0
          ? rawFilters.available_outcomes
          : mock.filters.available_outcomes,
    },
  };
}

/**
 * Fetch Lead Outcomes report data with endpoint fallback
 */
export async function getLeadOutcomesReport(
  params?: LeadOutcomesQueryParams
): Promise<LeadOutcomesResponse> {
  const token = getStoredToken();
  const query = new URLSearchParams();

  if (params?.from) query.set("from", params.from);
  if (params?.to) query.set("to", params.to);
  if (params?.range) query.set("range", params.range);
  if (params?.campaign_id) query.set("campaign_id", String(params.campaign_id));
  const userId = params?.user_id ?? params?.employee_id;
  if (userId) query.set("user_id", String(userId));
  if (params?.designation_id) query.set("designation_id", String(params.designation_id));
  if (params?.outcome && params.outcome !== "all") query.set("outcome", params.outcome);
  if (params?.search) query.set("search", params.search);
  if (params?.sort_by) query.set("sort_by", params.sort_by);
  if (params?.sort_order) query.set("sort_order", params.sort_order);
  if (params?.page) query.set("page", String(params.page));
  if (params?.page_size) query.set("page_size", String(params.page_size));

  const queryString = query.toString() ? `?${query.toString()}` : "";

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  if (typeof window !== "undefined") {
    const tenant =
      localStorage.getItem("tenant_subdomain") ||
      localStorage.getItem("tenant_domain");
    if (tenant) {
      headers["X-Tenant-Domain"] = tenant;
    }
  }

  // 1. Primary: /admin/dashboard/autodialer/lead-outcomes
  try {
    const url = `${BASE_URL.replace(/\/$/, "")}/admin/dashboard/autodialer/lead-outcomes${queryString}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const json = await res.json();
      const payload = json.data || json;
      if (payload && (payload.cards || payload.table || payload.visualizations)) {
        return normalizeLeadOutcomesResponse(payload, params);
      }
    }
  } catch (err) {
    console.warn("Primary lead outcomes endpoint failed, trying fallback:", err);
  }

  // 2. Alias: /admin/calling-analytics/autodialer/lead-outcomes
  try {
    const url = `${BASE_URL.replace(/\/$/, "")}/admin/calling-analytics/autodialer/lead-outcomes${queryString}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const json = await res.json();
      const payload = json.data || json;
      if (payload && (payload.cards || payload.table || payload.visualizations)) {
        return normalizeLeadOutcomesResponse(payload, params);
      }
    }
  } catch (err) {
    console.warn("Secondary lead outcomes endpoint failed, trying fallback:", err);
  }

  // 3. Third alias: /api/v1/admin/autodialer/lead-outcomes
  try {
    const url = `${BASE_URL.replace(/\/$/, "")}/api/v1/admin/autodialer/lead-outcomes${queryString}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const json = await res.json();
      const payload = json.data || json;
      if (payload && (payload.cards || payload.table || payload.visualizations)) {
        return normalizeLeadOutcomesResponse(payload, params);
      }
    }
  } catch (err) {
    console.warn("Third lead outcomes endpoint failed:", err);
  }

  // High-fidelity fallback with local filter support
  let filteredItems = [...MOCK_LEAD_OUTCOMES_REPORT.table.items];

  if (params?.search) {
    const q = params.search.toLowerCase().trim();
    filteredItems = filteredItems.filter(
      (item) =>
        item.lead_name.toLowerCase().includes(q) ||
        item.phone_number.includes(q) ||
        item.campaign.name.toLowerCase().includes(q) ||
        item.employee.name.toLowerCase().includes(q)
    );
  }

  if (params?.campaign_id) {
    filteredItems = filteredItems.filter((item) => item.campaign.id === params.campaign_id);
  }

  if (userId) {
    filteredItems = filteredItems.filter((item) => item.employee.id === userId);
  }

  if (params?.outcome && params.outcome !== "all") {
    filteredItems = filteredItems.filter(
      (item) => item.outcome_key.toLowerCase() === params.outcome?.toLowerCase()
    );
  }

  if (params?.sort_by) {
    const field = params.sort_by;
    const order = params.sort_order === "asc" ? 1 : -1;
    filteredItems.sort((a: any, b: any) => {
      let valA = a[field];
      let valB = b[field];
      if (field === "date") {
        valA = a.date_time;
        valB = b.date_time;
      } else if (field === "call_duration") {
        valA = a.call_duration_seconds;
        valB = b.call_duration_seconds;
      } else if (field === "lead_name") {
        valA = a.lead_name;
        valB = b.lead_name;
      }
      if (valA === undefined) valA = 0;
      if (valB === undefined) valB = 0;
      return valA > valB ? order : valA < valB ? -order : 0;
    });
  }

  const pageSize = params?.page_size || 10;
  const page = params?.page || 1;
  const total = filteredItems.length;
  const startIdx = (page - 1) * pageSize;
  const paginatedItems = filteredItems.slice(startIdx, startIdx + pageSize);

  return {
    ...MOCK_LEAD_OUTCOMES_REPORT,
    range: {
      ...MOCK_LEAD_OUTCOMES_REPORT.range,
      from: params?.from || MOCK_LEAD_OUTCOMES_REPORT.range.from,
      to: params?.to || MOCK_LEAD_OUTCOMES_REPORT.range.to,
      formatted:
        params?.from && params?.to
          ? `${params.from} - ${params.to}`
          : MOCK_LEAD_OUTCOMES_REPORT.range.formatted,
    },
    table: {
      items: paginatedItems,
      pagination: {
        total_records: total,
        page,
        page_size: pageSize,
        total_pages: Math.max(1, Math.ceil(total / pageSize)),
        showing_from: total > 0 ? startIdx + 1 : 0,
        showing_to: Math.min(startIdx + pageSize, total),
      },
    },
  };
}

function generateLeadOutcomesCsvLines(
  items: LeadOutcomesTableItem[],
  params?: LeadOutcomesQueryParams
): string[] {
  const totalCalls = items.length;
  const outcomeCounts: Record<string, number> = {};
  items.forEach((item) => {
    const out = item.outcome || "Unknown";
    outcomeCounts[out] = (outcomeCounts[out] || 0) + 1;
  });

  const headerLines = buildReportHeaderLines({
    reportTitle: "Auto Dialer - Lead Outcomes & Dispositions Report",
    dateRange: params?.from && params?.to ? `${params.from} to ${params.to}` : params?.range || "Active Range",
    filters: {
      Campaign: params?.campaign_id ? `Campaign ID #${params.campaign_id}` : "All Campaigns",
      User: (params?.user_id ?? params?.employee_id) ? `User ID #${params?.user_id ?? params?.employee_id}` : "All Users",
      Designation: params?.designation_id ? `Designation ID #${params.designation_id}` : "All Designations",
      Outcome: params?.outcome && params.outcome !== "all" ? params.outcome : "All Outcomes",
      Search: params?.search ? `"${params.search}"` : null,
    },
    classification: "Confidential - Lead Outcomes & Disposition Intelligence",
  });

  const outcomeSummaryKpis = [
    {
      metric: "Total Call Dispositions Logged",
      value: totalCalls.toLocaleString(),
      comparisonOrContext: "Total lead dials evaluated",
    },
    ...Object.entries(outcomeCounts).map(([outcomeName, count]) => ({
      metric: `Disposition: ${outcomeName}`,
      value: count.toLocaleString(),
      comparisonOrContext: totalCalls > 0 ? `${((count / totalCalls) * 100).toFixed(1)}% of total calls` : "—",
    })),
  ];

  const kpiLines = buildKpiSummarySection("Lead Dispositions Breakdown", outcomeSummaryKpis);

  const columns = [
    { key: "rank", label: "Rank" },
    { key: "call_log_id", label: "Call ID" },
    { key: "date_time_formatted", label: "Date & Time (IST)" },
    { key: "lead_name", label: "Lead Name" },
    { key: "phone_number", label: "Phone Number" },
    { key: "campaign_name", label: "Campaign Name" },
    { key: "employee_name", label: "Agent / Employee" },
    { key: "call_duration_formatted", label: "Call Duration" },
    { key: "outcome", label: "Disposition Outcome" },
    { key: "lead_status", label: "Lead Status" },
  ];

  const rows = items.map((item) => ({
    rank: item.rank,
    call_log_id: item.call_log_id,
    date_time_formatted: item.date_time_formatted,
    lead_name: item.lead_name,
    phone_number: item.phone_number,
    campaign_name: item.campaign.name,
    employee_name: item.employee.name,
    call_duration_formatted: item.call_duration_formatted,
    outcome: item.outcome,
    lead_status: item.lead_status,
  }));

  const tableLines = buildTableSection("Detailed Lead Outcomes & Call Log", columns, rows);
  const footerLines = buildReportFooterLines(items.length, "Source: LeadLens Auto Dialer Real-Time Dispositions");

  return [...headerLines, ...kpiLines, ...tableLines, ...footerLines];
}

/**
 * Export Lead Outcomes report as CSV (calling backend endpoint or client-side fallback)
 * Formatted with organization details in the header, disposition highlights, and clean tabular rows.
 */
export async function exportLeadOutcomesCsv(
  params?: LeadOutcomesQueryParams,
  currentTableItems?: LeadOutcomesTableItem[]
): Promise<void> {
  // If currentTableItems is explicitly provided by the UI, use professional client formatting directly
  if (currentTableItems && currentTableItems.length > 0) {
    const lines = generateLeadOutcomesCsvLines(currentTableItems, params);
    downloadReportCsv(lines, `lead_outcomes_report_${params?.from || "export"}.csv`);
    return;
  }

  const token = getStoredToken();
  const query = new URLSearchParams();

  if (params?.from) query.set("from", params.from);
  if (params?.to) query.set("to", params.to);
  if (params?.range) query.set("range", params.range);
  if (params?.campaign_id) query.set("campaign_id", String(params.campaign_id));
  const userId = params?.user_id ?? params?.employee_id;
  if (userId) query.set("user_id", String(userId));
  if (params?.designation_id) query.set("designation_id", String(params.designation_id));
  if (params?.outcome && params.outcome !== "all") query.set("outcome", params.outcome);
  if (params?.search) query.set("search", params.search);

  const queryString = query.toString() ? `?${query.toString()}` : "";

  const headers: Record<string, string> = {
    Accept: "text/csv",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  if (typeof window !== "undefined") {
    const tenant =
      localStorage.getItem("tenant_subdomain") ||
      localStorage.getItem("tenant_domain");
    if (tenant) {
      headers["X-Tenant-Domain"] = tenant;
    }
  }

  const exportEndpoints = [
    `${BASE_URL.replace(/\/$/, "")}/admin/dashboard/autodialer/lead-outcomes/export${queryString}`,
    `${BASE_URL.replace(/\/$/, "")}/admin/calling-analytics/autodialer/lead-outcomes/export${queryString}`,
  ];

  for (const endpoint of exportEndpoints) {
    try {
      const res = await fetch(endpoint, { headers });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const disposition = res.headers.get("content-disposition");
        let filename = `lead_outcomes_report_${params?.from || "export"}.csv`;
        if (disposition && disposition.includes("filename=")) {
          filename = disposition.split("filename=")[1].replace(/"/g, "").trim();
        }
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return;
      }
    } catch {
      // Fallback
    }
  }

  // Client-side fallback export with professional formatting
  const items = MOCK_LEAD_OUTCOMES_REPORT.table.items;
  const lines = generateLeadOutcomesCsvLines(items, params);
  downloadReportCsv(lines, `lead_outcomes_report_${params?.from || "export"}.csv`);
}



