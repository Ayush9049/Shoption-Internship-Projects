export interface KPICardItem {
  value: number;
  formatted_value: string;
  previous_value?: number;
  delta_pct?: number | null;
  delta_formatted: string;
  trend: "up" | "down" | "neutral" | string;
  is_positive: boolean;
}

export interface AutodialerOverviewCards {
  total_call_attempts: KPICardItem;
  connected_calls: KPICardItem;
  unsuccessful_calls: KPICardItem;
  active_dialer_users: KPICardItem;
  total_dialing_time: KPICardItem;
  total_paused_time: KPICardItem;
}

export interface OutcomeDistributionItem {
  key: string;
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface OutcomeDistributionChart {
  total_calls: number;
  items: OutcomeDistributionItem[];
}

export interface ActivityTrendPoint {
  date: string;
  formatted_date: string;
  call_attempts: number;
  connected_calls: number;
}

export interface TimeTrendPoint {
  date: string;
  formatted_date: string;
  dialing_time_seconds: number;
  dialing_time_formatted: string;
  paused_time_seconds: number;
  paused_time_formatted: string;
}

export interface AutodialerOverviewCharts {
  outcome_distribution: OutcomeDistributionChart;
  activity_trend: ActivityTrendPoint[];
  time_trend: TimeTrendPoint[];
}

export interface TopCampaignItem {
  rank: number;
  campaign_id: number;
  campaign_name: string;
  call_attempts: number;
  connected: number;
  unsuccessful: number;
  connect_percentage: number;
}

export interface TopWarriorItem {
  rank: number;
  employee_id: number;
  employee_name: string;
  campaign_name: string;
  call_attempts: number;
  connected: number;
  connect_percentage: number;
}

export interface RecentSessionItem {
  rank: number;
  session_id: number;
  date_time: string;
  started_at?: string;
  employee_id: number;
  employee_name: string;
  campaign_id: number;
  campaign_name: string;
  session_duration_seconds: number;
  session_duration_formatted: string;
  call_attempts: number;
  connected: number;
  paused_time_seconds: number;
  paused_time_formatted: string;
  status: string;
  action: string;
}

export interface FilterOptionItem {
  id: number;
  name: string;
  designation?: string | null;
}

export interface DesignationFilterOption {
  id: number;
  title: string;
}

export interface AutodialerReportFilters {
  available_campaigns: FilterOptionItem[];
  available_employees: FilterOptionItem[];
  available_designations: DesignationFilterOption[];
}

export interface AutodialerReportResponse {
  range: {
    from: string;
    to: string;
    formatted?: string;
    previous_from?: string;
    previous_to?: string;
  };
  cards: AutodialerOverviewCards;
  charts: AutodialerOverviewCharts;
  top_campaigns: TopCampaignItem[];
  top_warriors: TopWarriorItem[];
  recent_sessions: RecentSessionItem[];
  filters: AutodialerReportFilters;
}

export interface AutodialerReportQueryParams {
  from?: string;
  to?: string;
  range?: string;
  campaign_id?: number | null;
  employee_id?: number | null;
  designation_id?: number | null;
}

// ==========================================
// WARRIOR PERFORMANCE TYPES
// ==========================================

export interface WarriorPerformanceCards {
  total_warriors: KPICardItem;
  total_call_attempts: KPICardItem;
  connected_calls: KPICardItem;
  unsuccessful_calls: KPICardItem;
  total_dialing_time: KPICardItem;
  total_paused_time: KPICardItem;
}

export interface TopConnectedWarriorItem {
  employee_id: number;
  name: string;
  initials: string;
  avatar_color: string;
  designation: string;
  connected_calls: number;
  call_attempts: number;
  connect_percentage: number;
  progress_pct: number;
}

export interface CallAttemptsByWarriorItem {
  employee_id: number;
  employee_name: string;
  short_name: string;
  call_attempts: number;
  connected_calls: number;
}

export interface ConnectedVsUnsuccessfulItem {
  employee_id: number;
  employee_name: string;
  short_name: string;
  connected: number;
  unsuccessful: number;
  call_attempts: number;
  connect_percentage: number;
}

export interface WarriorPerformanceVisualizations {
  top_connected_warriors: TopConnectedWarriorItem[];
  call_attempts_by_warrior: CallAttemptsByWarriorItem[];
  connected_vs_unsuccessful: ConnectedVsUnsuccessfulItem[];
}

export interface WarriorPerformanceEmployee {
  id: number;
  name: string;
  initials: string;
  avatar_color: string;
  email?: string;
  phone?: string;
}

export interface WarriorPerformanceTableItem {
  rank: number;
  employee: WarriorPerformanceEmployee;
  designation: string;
  campaigns_count: number;
  assigned_leads: number;
  call_attempts: number;
  connected_calls: number;
  connect_percentage: number;
  unsuccessful: number;
  avg_call_duration_seconds: number;
  avg_call_duration_formatted: string;
  total_dialing_time_seconds: number;
  total_dialing_time_formatted: string;
  total_paused_time_seconds: number;
  total_paused_time_formatted: string;
}

export interface WarriorPerformancePagination {
  total_records: number;
  page: number;
  page_size: number;
  total_pages: number;
  showing_from: number;
  showing_to: number;
}

export interface WarriorPerformanceTable {
  items: WarriorPerformanceTableItem[];
  pagination: WarriorPerformancePagination;
}

export interface WarriorStatusOption {
  key: string;
  label: string;
}

export interface WarriorPerformanceFilters {
  available_campaigns: FilterOptionItem[];
  available_designations: DesignationFilterOption[];
  available_statuses: WarriorStatusOption[];
}

export interface WarriorPerformanceResponse {
  range: {
    from: string;
    to: string;
    previous_from?: string;
    previous_to?: string;
    days?: number;
    formatted?: string;
  };
  cards: WarriorPerformanceCards;
  visualizations: WarriorPerformanceVisualizations;
  table: WarriorPerformanceTable;
  filters: WarriorPerformanceFilters;
}

export interface WarriorPerformanceQueryParams {
  from?: string;
  to?: string;
  range?: string;
  campaign_id?: number | null;
  designation_id?: number | null;
  status?: string;
  search?: string;
  sort_by?: string;
  sort_order?: "asc" | "desc";
  page?: number;
  page_size?: number;
}

// ============================================================================
// SESSIONS & PAUSES TYPES
// ============================================================================

export interface DateRangeOption {
  preset: "today" | "yesterday" | "7d" | "30d" | "custom";
  from: string;
  to: string;
  label: string;
}

export interface SessionsPausesCards {
  total_sessions: KPICardItem;
  total_dialing_time: KPICardItem;
  total_paused_time: KPICardItem;
  avg_session_duration: KPICardItem;
  active_warriors: KPICardItem;
  avg_pause_per_session: KPICardItem;
}

export interface SessionActivityTrendItem {
  date: string;
  formatted_date: string;
  sessions: number;
  avg_session_duration_seconds: number;
  avg_session_duration_formatted: string;
}

export interface PauseReasonItem {
  reason: string;
  percentage: number;
  total_seconds: number;
  formatted_time: string;
  color: string;
  count: number;
}

export interface PauseReasonDistribution {
  total_paused_seconds: number;
  total_paused_formatted: string;
  items: PauseReasonItem[];
}

export interface PauseTimeTrendItem {
  date: string;
  formatted_date: string;
  paused_time_seconds: number;
  paused_time_formatted: string;
  avg_pause_per_session: number;
}

export interface TopWarriorByPauseTimeItem {
  rank: number;
  employee_id: number;
  employee_name: string;
  initials: string;
  avatar_color: string;
  total_paused_seconds: number;
  total_paused_formatted: string;
  progress_pct: number;
}

export interface TopPauseReasonByFrequencyItem {
  reason: string;
  count: number;
  color: string;
  progress_pct: number;
}

export interface SessionStatusItem {
  status_key: string;
  status_label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface SessionStatusDistribution {
  total_sessions: number;
  items: SessionStatusItem[];
}

export interface SessionsPausesVisualizations {
  session_activity_trend: SessionActivityTrendItem[];
  pause_reason_distribution: PauseReasonDistribution;
  pause_time_trend: PauseTimeTrendItem[];
  top_warriors_by_pause_time: TopWarriorByPauseTimeItem[];
  top_pause_reasons_by_frequency: TopPauseReasonByFrequencyItem[];
  session_status_distribution: SessionStatusDistribution;
}

export interface SessionsPausesEmployee {
  id: number;
  name: string;
  initials: string;
  avatar_color: string;
  email?: string;
  phone?: string;
}

export interface SessionsPausesCampaign {
  id: number;
  name: string;
}

export interface SessionsPausesTableItem {
  rank: number;
  session_id: number;
  date_time: string;
  date_time_formatted: string;
  employee: SessionsPausesEmployee;
  campaign: SessionsPausesCampaign;
  status: string;
  status_label: string;
  session_duration_seconds: number;
  session_duration_formatted: string;
  call_attempts: number;
  connected_calls: number;
  paused_time_seconds: number;
  paused_time_formatted: string;
  pause_count: number;
  pause_reason: string;
}

export interface SessionsPausesPagination {
  total_records: number;
  page: number;
  page_size: number;
  total_pages: number;
  showing_from: number;
  showing_to: number;
}

export interface SessionsPausesTable {
  items: SessionsPausesTableItem[];
  pagination: SessionsPausesPagination;
}

export interface SessionsPausesFilters {
  available_campaigns: FilterOptionItem[];
  available_employees: { id: number; name: string }[];
  available_designations: DesignationFilterOption[];
  available_statuses: { key: string; label: string }[];
}

export interface SessionsPausesResponse {
  range: {
    from: string;
    to: string;
    previous_from?: string;
    previous_to?: string;
    days?: number;
    formatted?: string;
  };
  cards: SessionsPausesCards;
  visualizations: SessionsPausesVisualizations;
  table: SessionsPausesTable;
  filters: SessionsPausesFilters;
}

export interface SessionsPausesQueryParams {
  from?: string;
  to?: string;
  range?: string;
  campaign_id?: number | null;
  user_id?: number | null;
  designation_id?: number | null;
  status?: string;
  search?: string;
  sort_by?: string;
  sort_order?: "asc" | "desc";
  page?: number;
  page_size?: number;
}

// ============================================================================
// LEAD OUTCOMES TYPES
// ============================================================================

export interface LeadOutcomesCards {
  total_call_attempts: KPICardItem;
  connected_calls: KPICardItem;
  unsuccessful_calls: KPICardItem;
  callbacks_scheduled: KPICardItem;
  leads_pending: KPICardItem;
  leads_converted: KPICardItem;
}

export interface LeadOutcomeDistributionItem {
  outcome_key: string;
  outcome_label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface LeadOutcomeDistribution {
  total_calls: number;
  items: LeadOutcomeDistributionItem[];
}

export interface OutcomeTrendItem {
  date: string;
  formatted_date: string;
  connected: number;
  no_answer: number;
  busy: number;
  not_interested: number;
}

export interface LeadsOutcomeByCampaignItem {
  campaign_id: number;
  campaign_name: string;
  total_calls: number;
  connected: number;
  no_answer: number;
  busy: number;
  not_interested: number;
  other: number;
}

export interface TopOutcomeByCountItem {
  outcome_key: string;
  outcome_label: string;
  count: number;
  color: string;
  progress_pct: number;
}

export interface TopCampaignByConnectRateItem {
  rank: number;
  campaign_id: number;
  campaign_name: string;
  call_attempts: number;
  connected: number;
  connect_percentage: number;
  progress_pct: number;
}

export interface OutcomeByLeadStatusItem {
  status_key: string;
  status_label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface OutcomeByLeadStatus {
  total_leads: number;
  items: OutcomeByLeadStatusItem[];
}

export interface LeadOutcomesVisualizations {
  lead_outcome_distribution: LeadOutcomeDistribution;
  outcome_trend: OutcomeTrendItem[];
  leads_outcome_by_campaign: LeadsOutcomeByCampaignItem[];
  top_outcomes_by_count: TopOutcomeByCountItem[];
  top_campaigns_by_connect_rate: TopCampaignByConnectRateItem[];
  outcome_by_lead_status: OutcomeByLeadStatus;
}

export interface LeadOutcomesTableItem {
  rank: number;
  call_log_id: number;
  date_time: string;
  date_time_formatted: string;
  lead_name: string;
  phone_number: string;
  campaign: {
    id: number;
    name: string;
  };
  employee: {
    id: number;
    name: string;
    initials: string;
    avatar_color: string;
  };
  call_duration_seconds: number;
  call_duration_formatted: string;
  outcome: string;
  outcome_key: string;
  outcome_color: string;
  lead_status: string;
  lead_status_key: string;
  lead_status_color: string;
}

export interface LeadOutcomesPagination {
  total_records: number;
  page: number;
  page_size: number;
  total_pages: number;
  showing_from: number;
  showing_to: number;
}

export interface LeadOutcomesTable {
  items: LeadOutcomesTableItem[];
  pagination: LeadOutcomesPagination;
}

export interface LeadOutcomesFilters {
  available_campaigns: FilterOptionItem[];
  available_employees: { id: number; name: string }[];
  available_designations: DesignationFilterOption[];
  available_outcomes: { key: string; label: string }[];
}

export interface LeadOutcomesResponse {
  range: {
    from: string;
    to: string;
    previous_from?: string;
    previous_to?: string;
    days?: number;
    formatted?: string;
  };
  cards: LeadOutcomesCards;
  visualizations: LeadOutcomesVisualizations;
  table: LeadOutcomesTable;
  filters: LeadOutcomesFilters;
}

export interface LeadOutcomesQueryParams {
  from?: string;
  to?: string;
  range?: string;
  campaign_id?: number | null;
  user_id?: number | null;
  employee_id?: number | null;
  designation_id?: number | null;
  outcome?: string;
  search?: string;
  sort_by?: string;
  sort_order?: "asc" | "desc";
  page?: number;
  page_size?: number;
}



