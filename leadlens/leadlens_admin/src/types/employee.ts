export type RangePreset = "today" | "yesterday" | "7d" | "30d" | "custom";

export interface DateRangeState {
  preset: RangePreset;
  from: string; // YYYY-MM-DD in Asia/Kolkata
  to: string;   // YYYY-MM-DD in Asia/Kolkata
}

// 1. GET /admin/employees
export interface EmployeeListItem {
  id: number;
  system_id: string | number;
  full_name: string;
  email: string;
  phone: string | null;
  company_phone?: string | null;
  personal_phone?: string | null;
  designation?: {
    id: number;
    title: string;
  } | null;
  plan?: {
    id: number;
    name: string;
  } | null;
  reporting_manager?: {
    id: number;
    full_name: string;
    designation_title?: string;
  } | null;
  call_tracking: {
    enabled: boolean;
    reason: null | "user_inactive" | "no_plan" | "plan_lacks_call_sync" | string;
  };
  status: "active" | "inactive" | string;
  created_at: string; // ISO 8601 with +05:30
  master_duration_hours?: number | null;
}

export interface EmployeeDirectorySummary {
  total_employees: number;
  new_last_30_days: number;
  active_users: number;
  call_tracking_enabled: number;
  designations_in_use: number;
}

export interface EmployeeDirectoryResponse {
  summary: EmployeeDirectorySummary;
  items: EmployeeListItem[];
  page: number;
  page_size: number;
  total_count: number;
  total_pages: number;
}

export interface EmployeeDirectoryQueryParams {
  search?: string;
  designation_id?: number | null;
  manager_id?: number | null;
  plan_id?: number | null;
  status?: string | null;
  call_tracking?: "enabled" | "disabled" | null;
  page?: number;
  page_size?: number;
}

// 3. GET /admin/employees/{id}
export interface EmployeeProfileResponse {
  id: number;
  system_id: string | number;
  full_name: string;
  email: string;
  phone: string | null;
  company_phone?: string | null;
  personal_phone?: string | null;
  role?: string | null;
  status: "active" | "inactive" | string;
  created_at: string;
  password_changed_at?: string | null;
  must_change_password?: boolean;
  designation?: {
    id: number;
    title: string;
  } | null;
  plan?: {
    id: number;
    name: string;
  } | null;
  reporting_manager: {
    id: number;
    full_name: string;
    designation_title?: string;
  } | null;
  direct_reports_count: number;
  call_tracking: {
    enabled: boolean;
    reason: null | "user_inactive" | "no_plan" | "plan_lacks_call_sync";
  };
  last_call_at: string | null;
  master_duration_hours?: number | null;
}

export interface EmployeeDetailsUpdateRequest {
  full_name?: string;
  email?: string;
  phone?: string | null;
  company_phone?: string | null;
  personal_phone?: string | null;
  designation_id?: number | null;
  reports_to_user_id?: number | null;
  master_duration_hours?: number;
  plan_id?: number | null;
}

export interface EmployeeDetailsUpdateResponse {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  company_phone?: string | null;
  personal_phone?: string | null;
  role: string;
  status: string;
  designation_id?: number | null;
  designation_title?: string | null;
  reports_to_user_id?: number | null;
  plan_id?: number | null;
  master_duration_hours?: number | null;
  password_changed_at?: string | null;
  created_at: string;
}

export interface EmployeePasswordResetRequest {
  new_password: string;
  send_email?: boolean;
}

// 4. GET /admin/employees/{id}/overview
export interface OverviewKpis {
  total_calls: number;
  answered_calls: number;
  missed_calls: number;
  talk_time_seconds: number;
  avg_talk_seconds: number;
  answer_rate_pct: number;
  missed_rate_pct: number;
  previous: {
    total_calls: number;
    answered_calls: number;
    missed_calls: number;
    talk_time_seconds: number;
    avg_talk_seconds: number;
    answer_rate_pct?: number;
    missed_rate_pct?: number;
  };
  delta_pct: {
    total_calls: number | null;
    answered_calls: number | null;
    missed_calls: number | null;
    talk_time_seconds: number | null;
    avg_talk_seconds: number | null;
  };
}

export interface TrendPoint {
  start: string; // ISO date/time or date YYYY-MM-DD
  total: number;
  answered: number;
  missed: number;
  talk_time_seconds?: number;
}

export interface StatusBreakdownItem {
  key: "answered" | "missed" | "not_responded" | "dropped" | "failed" | string;
  count: number;
  pct: number;
}

export interface TopContactedNumber {
  phone_number: string;
  contact_name: string | null;
  calls: number;
  answered?: number;
  last_call_at: string;
}

export interface RecentMissedItem {
  id: number;
  phone_number: string;
  contact_name: string | null;
  call_timestamp: string;
  responded: boolean;
}

export interface TalkTimeCallDetail {
  seconds: number;
  call_log_id: number;
  call_timestamp: string;
  phone_number: string;
}

export interface EmployeeOverviewResponse {
  range: {
    preset: string;
    from: string;
    to: string;
    days: number;
    previous_from: string;
    previous_to: string;
    timezone: string;
  };
  kpis: OverviewKpis;
  trend: {
    bucket: "day" | "hour";
    points: TrendPoint[];
  };
  type_distribution: {
    total: number;
    outgoing: { count: number; pct: number };
    incoming: { count: number; pct: number };
    missed: { count: number; pct: number };
  };
  status_breakdown: StatusBreakdownItem[];
  reasons: {
    busy: number;
    switched_off: number;
    not_answered: number;
    unknown: number;
  };
  top_numbers: TopContactedNumber[];
  recent_missed: {
    total_missed: number;
    unresponded: number;
    items: RecentMissedItem[];
  };
  talk_time: {
    total_seconds: number;
    avg_seconds: number;
    previous_avg_seconds?: number | null;
    delta_pct: number | null;
    longest: TalkTimeCallDetail | null;
    shortest: TalkTimeCallDetail | null;
  };
}

// 5. GET /admin/employees/{id}/performance
export interface PerformanceCallTypeItem {
  type: "outgoing" | "incoming";
  total: number;
  answered: number;
  unanswered: number;
  answer_rate_pct: number;
  avg_talk_seconds: number;
}

export interface RecentDayPerformance {
  date: string; // YYYY-MM-DD
  total: number;
  answered: number;
  missed: number;
  avg_talk_seconds: number;
}

export interface EmployeePerformanceResponse {
  range: {
    preset: string;
    from: string;
    to: string;
    days: number;
    timezone: string;
  };
  kpis: OverviewKpis;
  trend: {
    interval: "day" | "week";
    points: {
      start: string;
      total: number;
      answered: number;
      missed: number;
    }[];
  };
  by_call_type: PerformanceCallTypeItem[];
  recent_days: RecentDayPerformance[];
}

// 6. GET /admin/employees/{id}/call-logs
export type CallDirection = "incoming" | "outgoing";
export type CallStatus = "completed" | "missed" | "no_answer" | "dropped" | "failed";
export type CallSource = "manual" | "auto_dialer";

export interface CallLogItem {
  id: number;
  call_timestamp: string; // ISO 8601 with +05:30
  phone_number: string;
  contact_name: string | null;
  direction: CallDirection;
  status: CallStatus;
  duration_seconds: number;
  call_source: CallSource;
  not_connected_reason: string | null;
  notes: string | null;
  disposition: string | null;
  has_recording: boolean;
  responded?: boolean | null;
  employee_id?: number | null;
  employee_name?: string | null;
  employee?: {
    id?: number;
    full_name?: string;
    designation_title?: string;
    email?: string | null;
  } | null;
}

export interface CallLogsSummary {
  total: number;
  answered: number;
  missed: number;
  dropped: number;
  not_responded: number;
  failed: number;
  responded_calls?: number;
  unresponded_calls?: number;
  pct_of_total: {
    answered: number;
    missed: number;
    dropped: number;
    not_responded: number;
    failed: number;
    responded?: number;
    unresponded?: number;
  };
}

export interface EmployeeCallLogsResponse {
  range: {
    from: string;
    to: string;
  };
  summary?: CallLogsSummary;
  items: CallLogItem[];
  page: number;
  page_size: number;
  total_count: number;
  total_pages: number;
}

export interface EmployeeCallLogsQueryParams {
  range?: string;
  from?: string;
  to?: string;
  direction?: CallDirection | "";
  status?: string;
  call_source?: CallSource | "";
  response_status?: "responded" | "unresponded" | "";
  search?: string;
  page?: number;
  page_size?: number;
  include_summary?: boolean;
}

// 8. GET /admin/call-logs/{id}/recording
export interface CallRecordingResponse {
  call_log_id: number;
  url: string;
  expires_at: string;
  content_type: string;
  duration_seconds: number;
  employee: {
    id: number;
    full_name: string;
  };
}

// Plan item from GET /plans
export interface PlanOption {
  id: number;
  name: string;
  display_order?: number;
}
