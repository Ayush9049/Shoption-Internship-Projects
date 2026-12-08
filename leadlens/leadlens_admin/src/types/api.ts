export type NextStep = 
  | "change_password" 
  | "create_hierarchy" 
  | "onboard_users" 
  | "assign_plans" 
  | "payment" 
  | "renew" 
  | "dashboard" 
  | "employees" 
  | "contact_admin" 
  | "no_access";

export type SubscriptionStatus = "active" | "expired" | "unpaid";

export interface SessionOrganizationSubscription {
  status: SubscriptionStatus;
  period_start: string;
  period_end: string;
  billing_cycle: string;
  in_grace: boolean;
  days_left: number;
}

export interface SessionOrganization {
  id: number;
  name: string;
  org_code: string;
  status: string;
  timezone: string;
  subscription: SessionOrganizationSubscription;
}

export interface SessionSetup {
  has_hierarchy: boolean;
  user_count: number;
  users_without_plan: number;
  can_manage_billing: boolean;
  ever_activated: boolean;
}

export interface SessionUserDesignation {
  id: number;
  title: string;
  is_system: boolean;
}

export interface SessionUser {
  id: number;
  full_name: string;
  email: string;
  designation: SessionUserDesignation;
}

export type PermissionScope = "own" | "team" | "all";

export interface FullSessionResponse {
  must_change_password: boolean;
  user: SessionUser;
  permissions: Record<string, PermissionScope>;
  features: string[];
  org_features: string[];
  organization: SessionOrganization;
  setup: SessionSetup;
  next_step: NextStep;
}

export interface MinimalSessionResponse {
  must_change_password: true;
  next_step: "change_password";
}

export type SessionResponse = FullSessionResponse | MinimalSessionResponse;

export interface ApiError {
  code: string;
  message?: string;
  detail?: any;
  status?: number;
}

// Dashboard Filters
export interface DashboardDesignation {
  id: number;
  title: string;
}

export interface DashboardManager {
  id: number;
  full_name: string;
  designation_title: string;
}

export interface DashboardEmployee {
  id: number;
  full_name: string;
  designation_id: number;
  designation_title: string;
  reports_to_user_id: number | null;
}

export interface DashboardFiltersResponse {
  designations: DashboardDesignation[];
  managers: DashboardManager[];
  employees: DashboardEmployee[];
}

// Dashboard Summary
export interface DashboardSummaryTotals {
  total_calls: number;
  answered_calls: number;
  missed_calls: number;
  responded_calls: number;
  unresponded_calls: number;
  talk_time_seconds: number;
  avg_duration_seconds: number;
  active_agents: number;
  total_agents: number;
}

export interface DashboardSummaryRates {
  answer_rate_pct: number;
  missed_rate_pct: number;
  response_rate_pct: number;
  active_agent_pct: number;
}

export interface DashboardSummarySeries {
  dates: string[];
  total_calls: number[];
  answered_calls: number[];
  missed_calls: number[];
  responded_calls: number[];
  unresponded_calls: number[];
  talk_time_seconds: number[];
  active_agents: number[];
}

export interface DashboardSummaryResponse {
  range: {
    from: string;
    to: string;
    previous_from: string;
    previous_to: string;
    days: number;
  };
  totals: DashboardSummaryTotals;
  previous: DashboardSummaryTotals;
  delta_pct: Record<keyof DashboardSummaryTotals, number | null>;
  rates: DashboardSummaryRates;
  series: DashboardSummarySeries;
}

// Dashboard Trend
export interface DashboardTrendPoint {
  start: string;
  incoming: number;
  outgoing: number;
}

export interface DashboardTrendResponse {
  bucket: "day" | "week";
  metric: "calls" | "talk_time";
  points: DashboardTrendPoint[];
}

// Dashboard Outcomes
export type CallFilterType = "all" | "incoming" | "outgoing" | "missed" | "dropped";

export interface DashboardOutcomesResponse {
  call_filter: CallFilterType;
  total: number;
  completed: number;
  missed: number;
  no_answer: number;
  dropped: number;
  failed: number;
}

// Dashboard Hourly
export interface DashboardHourlyPoint {
  hour: number;
  incoming: number;
  outgoing: number;
}

export interface DashboardHourlyResponse {
  metric: "calls" | "talk_time" | "avg";
  timezone: string;
  points: DashboardHourlyPoint[];
}

// Dashboard Ratio Recovery
export interface DashboardRatioRecoveryResponse {
  direction: {
    incoming: number;
    outgoing: number;
    total: number;
  };
  recovery: {
    missed_total: number;
    recovered: number;
    unrecovered: number;
    window_hours: number;
  };
}

// Notification UI
export interface NotificationItem {
  id: string;
  title: string;
  time_ago: string;
  type: "warning" | "error" | "info";
  read: boolean;
}

// Lead search item
export interface LeadSearchResult {
  id: number;
  name: string;
  company_name?: string;
  phone?: string;
  status?: string;
}

// Employee Registry
export type EmployeeRegistrySortField =
  | "full_name"
  | "email"
  | "role"
  | "total_calls"
  | "answered_calls"
  | "missed_calls"
  | "responded_calls"
  | "unresponded_calls"
  | "incoming_calls"
  | "outgoing_calls"
  | "internal_incoming_calls"
  | "internal_outgoing_calls"
  | "total_talk_time_seconds";

export type EmployeeRegistrySortOrder = "asc" | "desc";

export interface EmployeeRegistryQueryParams {
  from: string;
  to: string;
  search?: string | null;
  role?: string | null;
  designation_id?: number | null;
  manager_id?: number | null;
  page?: number;
  page_size?: number;
  sort_by?: EmployeeRegistrySortField;
  sort_order?: EmployeeRegistrySortOrder;
}

export interface EmployeeRegistryItem {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  designation_id: number | null;
  designation_title: string | null;
  reports_to_user_id: number | null;
  manager_name: string | null;
  total_calls: number;
  answered_calls: number;
  missed_calls: number;
  responded_calls?: number;
  unresponded_calls?: number;
  incoming_calls: number;
  outgoing_calls: number;
  internal_incoming_calls?: number;
  internal_outgoing_calls?: number;
  total_talk_time_seconds: number;
  avg_duration_seconds: number;
  answer_rate_pct: number;
}

export interface EmployeeRegistrySummary {
  total_employees: number;
  total_calls: number;
  answered_calls: number;
  missed_calls: number;
  responded_calls?: number;
  unresponded_calls?: number;
  total_talk_time_seconds: number;
}

export interface EmployeeRegistryPagination {
  total_records: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface EmployeeRegistryResponse {
  range: {
    from: string;
    to: string;
    days: number;
  };
  summary: EmployeeRegistrySummary;
  pagination: EmployeeRegistryPagination;
  items: EmployeeRegistryItem[];
}

// Call Logs & Recordings (/mobile/call-logs)
export interface CallLogItemResponse {
  id: number;
  user_id: number;
  system_call_id: string;
  phone_number: string;
  direction: string; // incoming, outgoing, missed, rejected
  status: string; // completed, missed, no_answer, failed, busy
  duration_seconds: number;
  call_timestamp: string | null;
  recording_url: string | null;
  synced_at: string | null;
  campaign_id?: number | null;
  lead_id?: number | null;
  contact_type?: "colleague" | "lead" | "unknown";
  colleague_name?: string | null;
  colleague_designation?: string | null;
  phone_type?: "company" | "personal" | null;
  lead_name?: string | null;
  campaign_name?: string | null;
}

export interface GetCallLogsQueryParams {
  user_id?: number | null;
  phone_number?: string | null;
  limit?: number;
  offset?: number;
}

// Autodialer Master Settings (/api/v1/admin/autodialer/config)
export interface AutodialerConfigResponse {
  id: number;
  calling_hours_start: string;
  calling_hours_end: string;
  call_gap_seconds: number;
  max_retries: number;
  retry_gap_minutes: number;
  session_duration_minutes: number;
  auto_advance_enabled: boolean;
  timezone: string;
  updated_at: string;
}

export interface UpdateAutodialerConfigRequest {
  calling_hours_start?: string;
  calling_hours_end?: string;
  call_gap_seconds?: number;
  max_retries?: number;
  retry_gap_minutes?: number;
  session_duration_minutes?: number;
  auto_advance_enabled?: boolean;
  timezone?: string;
}

// Time & Pause Management Types
export interface PauseHistoryItem {
  id: number;
  warrior_id: number;
  warrior_name: string;
  pause_reason: "Break" | "Meeting" | "Customer Follow-up" | "Network Issue" | "Personal" | "Lunch" | "Training" | string;
  paused_at: string;
  duration_minutes: number;
  duration_formatted: string;
  campaign_id?: number;
  campaign_name: string;
}

export interface PauseHistoryResponse {
  items: PauseHistoryItem[];
  total_count: number;
  page: number;
  page_size: number;
  reasons: string[];
}

export interface GetPauseHistoryParams {
  page?: number;
  page_size?: number;
  warrior_name?: string | null;
  warrior_id?: number | null;
  campaign_id?: number | null;
  reason?: string | null;
  search?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

// Autodialer Calling Campaign Models (POST /api/v1/admin/campaigns)
export interface CampaignCreateRequest {
  name: string; // Min length: 2, Max: 255
  description?: string;
  campaign_type?: "autodialer" | "general";
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD (must be >= start_date)
  calling_hours_start?: string | null; // HH:MM
  calling_hours_end?: string | null; // HH:MM
  call_gap_seconds?: number | null; // Min: 0, Max: 3600
  assigned_user_ids?: number[]; // Specific agents. If empty or omitted, assigned_to_all becomes true
  group_id?: number | null; // Optional agent group ID to assign to this campaign
  send_whatsapp_templates?: boolean;
  whatsapp_template_name?: string | null;
  whatsapp_language_code?: string | null;
  whatsapp_header_media_url?: string | null;
  whatsapp_meta_account_id?: string | null;
  whatsapp_phone_number_id?: string | null;
  whatsapp_access_token?: string | null;
  whatsapp_waba_id?: string | null;
  whatsapp_api_version?: string | null;
  whatsapp_body_parameters?: string | null;
}

export interface CampaignUpdateRequest {
  name?: string; // Min: 2, Max: 255 chars
  description?: string | null;
  campaign_type?: "autodialer" | "general";
  start_date?: string; // YYYY-MM-DD
  end_date?: string; // YYYY-MM-DD
  calling_hours_start?: string | null; // HH:MM
  calling_hours_end?: string | null; // HH:MM
  call_gap_seconds?: number | null; // Min: 0, Max: 3600
  assigned_user_ids?: number[]; // Specific user IDs, or empty array [] to assign to all
  group_id?: number | null; // Optional agent group ID to assign to this campaign
  send_whatsapp_templates?: boolean;
  whatsapp_template_name?: string | null;
  whatsapp_language_code?: string | null;
  whatsapp_header_media_url?: string | null;
  whatsapp_meta_account_id?: string | null;
  whatsapp_phone_number_id?: string | null;
  whatsapp_access_token?: string | null;
  whatsapp_waba_id?: string | null;
  whatsapp_api_version?: string | null;
  whatsapp_body_parameters?: string | null;
}

export interface CampaignResponse {
  id: number;
  name: string;
  description?: string | null;
  campaign_type?: "autodialer" | "general" | string;
  status: "upcoming" | "active" | "paused" | "completed" | "archived" | string;
  start_date: string;
  end_date: string;
  calling_hours_start?: string | null;
  calling_hours_end?: string | null;
  call_gap_seconds?: number | null;
  assigned_to_all: boolean;
  assigned_agents_count: number;
  assigned_user_ids: number[];
  group_id?: number | null;
  group_name?: string | null;
  total_leads_count: number;
  send_whatsapp_templates?: boolean;
  whatsapp_template_name?: string | null;
  whatsapp_language_code?: string | null;
  whatsapp_header_media_url?: string | null;
  whatsapp_meta_account_id?: string | null;
  whatsapp_phone_number_id?: string | null;
  whatsapp_access_token?: string | null;
  whatsapp_waba_id?: string | null;
  whatsapp_api_version?: string | null;
  whatsapp_body_parameters?: string | null;
  created_at: string;
  updated_at: string;
}

// DELETE /api/v1/admin/campaigns/{id} Models
export interface CampaignDeleteRequest {
  reason: string; // Mandatory audit explanation (min 3 chars)
  notify_agents?: boolean; // Default true
}

export interface CampaignDeleteImpactSummary {
  sessions_force_stopped: number;
  agents_notified: number;
  total_leads: number;
  leads_data_preserved: boolean;
}

export interface CampaignDeleteNotificationItem {
  user_id: number;
  name: string;
  email: string;
  notified: boolean;
}

export interface CampaignDeleteResponse {
  campaign_id: number;
  campaign_name: string;
  status: "deleted" | string;
  deleted_at: string;
  deleted_by: {
    user_id: number;
    name: string;
  };
  deletion_reason: string;
  impact_summary: CampaignDeleteImpactSummary;
  notifications_sent: CampaignDeleteNotificationItem[];
}

// GET /api/v1/admin/campaigns Types (Admin Centralized Campaigns View)
export type CampaignStatusFilter = "all" | "ongoing" | "upcoming" | "completed" | "deleted";

// ==========================================
// Agent Group Models (/api/v1/admin/agent-groups)
// ==========================================

export interface AgentGroupMember {
  user_id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  designation?: string | null;
  is_active: boolean;
  added_at: string;
}

export interface AgentGroupData {
  id: number;
  name: string;
  description?: string | null;
  is_active: boolean;
  member_count: number;
  members: AgentGroupMember[];
  created_by: number;
  creator_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AgentGroupBrief {
  id: number;
  name: string;
  description?: string | null;
  is_active: boolean;
  member_count: number;
  created_by: number;
  creator_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateAgentGroupRequest {
  name: string;
  description?: string | null;
  user_ids: number[];
}

export interface UpdateAgentGroupRequest {
  name?: string;
  description?: string | null;
  is_active?: boolean;
  user_ids?: number[];
}

export type UpdateAgentGroupResponse = CreateAgentGroupResponse;

export interface CreateAgentGroupResponse {
  success: boolean;
  data: AgentGroupData;
  message?: string;
}

export interface DeleteAgentGroupResponse {
  success: boolean;
  message: string;
}

export interface AgentGroupsListResponse {
  success: boolean;
  total: number;
  data: AgentGroupBrief[];
}

export interface SuperAdminCampaignStatusCounts {
  all: number;
  upcoming: number;
  ongoing: number;
  completed: number;
  deleted: number;
}
export type SuperAdminStatusCounts = SuperAdminCampaignStatusCounts;

export interface SuperAdminCampaignOrganization {
  id: number;
  org_name: string;
  org_code: string;
}

export interface AssignCampaignGroupRequest {
  group_id: number;
  reassign_existing_leads: boolean;
}

export interface AssignCampaignGroupResponse {
  success: boolean;
  campaign_id: number;
  group_id: number;
  group_name: string;
  assigned_agents_count: number;
  assigned_user_ids: number[];
  leads_reassigned_count: number;
  message?: string;
}

// ==========================================
// Campaign Stage Leads Reassignment API Types
// ==========================================

export interface CampaignReassignStageLeadsRequest {
  from_user_id?: number | null;
  to_user_id?: number | null;
  to_user_ids?: number[] | null;
  stage_id?: number | null;
  stage_ids?: number[] | null;
  target_stage_id?: number | null;
  to_stage_id?: number | null;
  target_status?: string | null;
  status?: string | null;
  lead_ids?: number[] | null;
  limit?: number | null;
  release_reservations?: boolean;
}

export interface ReassignTargetUserSummary {
  user_id: number;
  full_name: string;
  email?: string | null;
  leads_assigned_count: number;
}

export interface CampaignReassignStageLeadsResponse {
  success: boolean;
  campaign_id: number;
  campaign_name: string;
  reassigned_count: number;
  from_user_id?: number | null;
  from_user_name?: string | null;
  target_users: ReassignTargetUserSummary[];
  target_stage_id?: number | null;
  target_stage_name?: string | null;
  stage_breakdown: Record<string, number>;
  message: string;
}


export interface SuperAdminCampaignItem {
  id: number;
  name: string;
  description?: string | null;
  campaign_type: "autodialer" | string;
  status: "upcoming" | "ongoing" | "completed" | "deleted" | string;
  start_date: string;
  end_date: string;
  calling_hours_start?: string | null;
  calling_hours_end?: string | null;
  call_gap_seconds?: number | null;
  assigned_to_all: boolean;
  assigned_agents_count: number;
  total_leads_count: number;
  completed_leads_count: number;
  pending_leads_count: number;
  retry_leads_count: number;
  created_by?: number | null;
  creator_name?: string | null;
  created_at: string;
  updated_at?: string | null;
  deleted_at?: string | null;
  deleted_by?: number | null;
  deletion_reason?: string | null;
  organization?: SuperAdminCampaignOrganization | null;
  assigned_user_ids?: number[];
  group_id?: number | null;
  group_name?: string | null;
}

export interface SuperAdminCampaignsResponse {
  success: boolean;
  status_counts: SuperAdminCampaignStatusCounts;
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  items: SuperAdminCampaignItem[];
}

export interface GetAdminCampaignsParams {
  status?: CampaignStatusFilter | string | null;
  search?: string | null;
  page?: number;
  page_size?: number;
  start_date?: string | null;
  end_date?: string | null;
  from_date?: string | null;
  to_date?: string | null;
}

// Lead Management Types
export interface LeadItem {
  id: number;
  name: string;
  phone: string;
  company: string;
  campaign: string;
  lead_source: string;
  status: "Assigned" | "Unassigned" | "In Progress" | "Converted" | string;
  assigned_to: string;
  last_activity: string;
  email?: string;
  created_at?: string;
}

export interface LeadManagementStats {
  total_leads: number;
  assigned: number;
  unassigned: number;
  in_progress: number;
  converted: number;
}

// POST /api/v1/admin/campaigns/{id}/leads/detect-columns Response
export interface DetectColumnsResponse {
  upload_token: string;
  expires_at: string;
  total_rows_detected: number;
  columns_detected: string[];
  suggested_mapping: {
    phone?: string;
    name?: string;
    city?: string;
    notes?: string;
    [key: string]: string | undefined;
  };
  preview_rows: Record<string, any>[];
}

// POST /api/v1/admin/campaigns/{id}/leads/confirm-upload Types
export interface ConfirmUploadRequest {
  upload_token: string;
  confirmed_mapping: {
    phone: string;
    name: string;
    email?: string;
    city?: string;
    notes?: string;
    [key: string]: string | undefined;
  };
  skip_duplicates?: boolean;
}

export interface AgentDistributionItem {
  user_id: number;
  name: string;
  leads_assigned: number;
}

export interface InvalidRowDetail {
  row: number;
  phone?: string;
  reason: string;
}

export interface ConfirmUploadResponse {
  campaign_id: number;
  file_name: string;
  total_rows_in_file: number;
  successfully_imported: number;
  skipped_duplicates: number;
  invalid_rows: number;
  distribution_summary: {
    agent_pool_size: number;
    distribution_method: string;
    agents: AgentDistributionItem[];
  };
  invalid_row_details?: InvalidRowDetail[];
}

// GET /api/v1/admin/campaigns/{id}/leads Types
export type LeadStatusType =
  | "assigned"
  | "dialing"
  | "retry_pending"
  | "connected"
  | "call_done"
  | "disposed"
  | "failed";

export interface AdminCampaignLeadItem {
  id: number;
  first_name: string;
  last_name?: string | null;
  phone: string;
  email?: string | null;
  city?: string | null;
  notes?: string | null;
  campaign_id?: number | null;
  campaign_name?: string | null;
  assigned_user_id?: number | null;
  assigned_user_name?: string | null;
  status: string;
  attempt_count: number;
  last_called_at?: string | null;
  last_call_outcome?: string | null;
  last_call_sub_reason?: string | null;
  disposition?: string | null;
  disposition_notes?: string | null;
  retry_after?: string | null;
  custom_data?: Record<string, any>;
  stage_id?: number | null;
  stage?: {
    id: number;
    name: string;
    color: string;
    behavior: "none" | "followup" | "stop_dialing" | "do_not_call";
  } | null;
  tags?: Array<{
    id: number;
    name: string;
    color: string;
    is_archived?: boolean;
  }>;
  remarks_count?: number;
  last_remark?: {
    body: string;
    author_name: string;
    created_at: string;
  } | null;
  dialer_blocked?: boolean;
  created_at?: string | null;
}

export interface AdminCampaignLeadsSummary {
  total: number;
  assigned: number;
  retry_pending: number;
  connected: number;
  failed: number;
  [key: string]: number;
}

export interface AdminCampaignLeadsResponse {
  campaign_id: number;
  campaign_name: string;
  filtered_user_id?: number | null;
  filtered_user_name?: string | null;
  total_count: number;
  page: number;
  page_size: number;
  summary: AdminCampaignLeadsSummary;
  items: AdminCampaignLeadItem[];
  custom_fields_schema?: CampaignFieldResponse[];
}

export interface AdminLeadKanbanColumn {
  count: number;
  leads: AdminCampaignLeadItem[];
}

export interface AdminLeadKanbanResponse {
  view: "kanban";
  campaign_id: number;
  campaign_name: string;
  filtered_user_id?: number | null;
  columns: {
    assigned: AdminLeadKanbanColumn;
    retry_pending: AdminLeadKanbanColumn;
    call_done: AdminLeadKanbanColumn;
    failed: AdminLeadKanbanColumn;
    [key: string]: AdminLeadKanbanColumn | undefined;
  };
  summary: AdminCampaignLeadsSummary;
  items: AdminCampaignLeadItem[];
}

export type SettingDataType = "boolean" | "integer" | "string" | "json";

export interface SettingValidationRules {
  min?: number;
  max?: number;
  [key: string]: any;
}

export interface SettingDefinitionResponse {
  key: string;
  label: string;
  category: string;
  data_type: SettingDataType;
  default_value: any;
  validation_rules: SettingValidationRules | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface GlobalSettingsResponse {
  settings: Record<string, any>;
  definitions: SettingDefinitionResponse[];
}

export interface GlobalSettingsUpdateRequest {
  settings: Record<string, any>;
}

export interface GroupSettingsResponse {
  designation_id: number;
  designation_title: string;
  settings: Record<string, any>;
  inherited_from_global: Record<string, any>;
}

export interface GroupSettingsUpdateRequest {
  settings: Record<string, any>;
}

export interface ResetOverridesRequest {
  scope_type: 'group' | 'user';
  scope_id?: number | null;
  keys?: string[] | null;
}

export interface ResetOverridesResponse {
  scope_type: 'group' | 'user';
  scope_id?: number | null;
  keys_reset: string[];
  message: string;
}

// GET /api/v1/admin/master-settings/eligible-users Types
export interface EligibleUserResponse {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  role: string;
  status: string;
  designation_id?: number | null;
  designation_title?: string | null;
  plan_id: number;
  plan_name: string;
  features: string[];
  is_autodialing_enabled?: boolean;
}

// GET /api/v1/admin/master-settings/users/{user_id}/effective Types
export type EffectiveSettingSource = "user" | "group" | "global" | "system_default" | string;

export interface EffectiveSettingItem {
  key: string;
  label: string;
  category: string;
  data_type: SettingDataType | string;
  value: any;
  source: EffectiveSettingSource;
  is_overridden: boolean;
  inherited_value?: any;
  description?: string | null;
}

export interface EffectiveUserSettingsResponse {
  user_id: number;
  user_name: string;
  designation_id?: number | null;
  designation_title?: string | null;
  settings: Record<string, EffectiveSettingItem>;
}

export interface UserSettingOverrideRequest {
  settings: Record<string, any>;
}

export interface IneligibleUserDetail {
  user_id: number;
  user_name: string;
  plan_id?: number | null;
  plan_name?: string | null;
  reason: string;
}

export interface BulkUserSettingRequest {
  user_ids: number[];
  settings: Record<string, any>;
  atomic?: boolean;
}

export interface BulkUserSettingResponse {
  applied_user_count: number;
  user_ids: number[];
  settings_applied: Record<string, any>;
  rejected_users?: IneligibleUserDetail[] | null;
  timestamp: string;
}




// ==========================================
// AUTODIALER DASHBOARD ANALYTICS TYPES
// ==========================================

export interface AutodialerCardsData {
  total_calls: number;
  connected_calls: number;
  connect_rate_pct: number;
  total_talk_time_seconds: number;
  avg_talk_time_seconds: number;
  positive_dispositions: number;
  conversion_rate_pct: number;
  leads_total: number;
  leads_completed: number;
  leads_retry_pending: number;
}

export interface AutodialerDailyTrendPoint {
  date: string;
  total_calls: number;
  connected: number;
  not_connected: number;
  connect_rate_pct: number;
}

export interface AutodialerDispositionBreakdown {
  disposition: string;
  label: string;
  count: number;
  percentage: number;
}

export interface AutodialerTelecomReasonBreakdown {
  reason: string;
  label: string;
  count: number;
  percentage: number;
}

export interface AutodialerHourlyPoint {
  hour: string;
  total_calls: number;
  connected: number;
  connect_rate_pct: number;
}

export interface AutodialerCampaignOption {
  id: number;
  name: string;
  status: string;
}

export interface AutodialerAnalyticsResponse {
  range: {
    from: string;
    to: string;
    days: number;
  };
  cards: AutodialerCardsData;
  graphs: {
    daily_trend: AutodialerDailyTrendPoint[];
    dispositions_breakdown: AutodialerDispositionBreakdown[];
    telecom_drop_reasons: AutodialerTelecomReasonBreakdown[];
    best_time_to_call: AutodialerHourlyPoint[];
  };
  available_campaigns: AutodialerCampaignOption[];
}

// ==========================================
// SYSTEM PERMISSION & DESIGNATION TYPES
// ==========================================

export interface PermissionItem {
  key: string;
  description: string;
  category?: string;
}

export interface PermissionWithScope {
  permission_key: string;
  scope: PermissionScope;
}

export interface DesignationWatchUserItem {
  user_id: number;
  user_name?: string | null;
  email?: string | null;
  designation_title?: string | null;
  can_view_call_sync: boolean;
  can_view_autodialer: boolean;
}

export interface DesignationItem {
  id: number;
  title: string;
  level: number;
  is_system: boolean;
  created_at: string;
  permissions?: PermissionWithScope[];
  watch_users?: DesignationWatchUserItem[];
}

export interface DesignationPermissionUpdateRequest {
  permissions: PermissionWithScope[];
  watch_users?: DesignationWatchUserItem[] | null;
}

export interface UserEffectivePermissionsResponse {
  user_id: number;
  role: string;
  designation_id: number | null;
  designation_title: string | null;
  has_custom_permissions: boolean;
  has_custom_watch_users: boolean;
  permissions: PermissionWithScope[];
  watch_users: DesignationWatchUserItem[];
}

export interface UserPermissionUpdateRequest {
  permissions: PermissionWithScope[];
  watch_users?: DesignationWatchUserItem[] | null;
}

// ==========================================
// HIERARCHY TREE & USER PERMISSION TYPES
// ==========================================

export interface OrgTreePermission {
  permission_key: string;
  scope: "all" | "team" | "own" | "none";
}

export interface OrgTreeDesignation {
  id: number;
  title: string;
  level: number;
  is_system: boolean;
  created_at: string;
  permissions: OrgTreePermission[];
  watch_users?: DesignationWatchUserItem[];
}

export interface OrgTreeNode {
  id: number;
  full_name: string;
  email: string;
  role: string; // "super_admin" | "admin" | "manager" | "employee"
  status: string; // "active" | "inactive" | "suspended"
  designation: OrgTreeDesignation | null;
  reports_to_user_id: number | null;
  children: OrgTreeNode[];
}

// ==========================================
// AUTODIALER AGENT REGISTRY TYPES
// ==========================================

export interface AutodialerAgentItem {
  user_id: number;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  designation_id: number | null;
  designation_title: string | null;
  reports_to_user_id: number | null;
  manager_name: string | null;
  assigned_leads: number;
  pending_leads: number;
  retry_leads: number;
  completed_leads: number;
  disposed_pct: number;
  placed_calls: number;
  connected_calls: number;
  connect_rate_pct: number;
  total_talk_time_seconds: number;
  avg_talk_time_seconds: number;
  converted_calls: number;
  conversion_rate_pct: number;
  interested_calls: number;
  callback_calls: number;
  session_status: "running" | "paused" | "stopped" | "offline" | string | null;
  last_heartbeat_at: string | null;
  total_sessions_count: number;
  total_paused_seconds: number;
}

export interface AutodialerAgentsSummary {
  total_agents: number;
  total_assigned_leads: number;
  total_placed_calls: number;
  total_connected_calls: number;
  total_talk_time_seconds: number;
  total_converted_calls: number;
  overall_connect_rate_pct: number;
  overall_conversion_rate_pct: number;
}

export interface AutodialerAgentsPagination {
  total_records: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AutodialerAgentsResponse {
  range: {
    from: string;
    to: string;
    days: number;
  };
  summary: AutodialerAgentsSummary;
  pagination: AutodialerAgentsPagination;
  items: AutodialerAgentItem[];
}

export type AutodialerAgentsSortField =
  | "placed_calls"
  | "connected_calls"
  | "connect_rate_pct"
  | "total_talk_time_seconds"
  | "converted_calls"
  | "conversion_rate_pct"
  | "assigned_leads"
  | "disposed_pct"
  | "full_name";

export interface AutodialerAgentsQueryParams {
  from: string;
  to: string;
  page?: number;
  page_size?: number;
  sort_by?: AutodialerAgentsSortField;
  sort_order?: "asc" | "desc";
  campaign_id?: number;
  search?: string;
  designation_id?: number;
  manager_id?: number;
  role?: string;
}

// ==========================================
// AUDIO TRANSCRIPTION & SENTIMENT ANALYSIS
// ==========================================

export interface TranscribeAndAnalyzeRequest {
  url: string;
  language?: string;
  decoding?: string;
}

export interface SentimentAnalysisFields {
  overall_sentiment: "Positive" | "Neutral" | "Negative" | string;
  customer_sentiment?: string;
  agent_tone?: string;
  resolution_status?: string;
  summary_50_words?: string;
  ai_model?: string;
  ai_latency_sec?: number;
}

export interface TranscribeTiming {
  stt_latency_sec?: number;
  ai_latency_sec?: number;
  total_pipeline_sec?: number;
}

export interface TranscribeAndAnalyzeResponse {
  status: string;
  source_url?: string;
  filename?: string;
  detected_language?: string;
  language_code?: string;
  auto_detected?: boolean;
  speaker_mode?: string;
  audio_duration_sec?: number;
  sentiment_analysis: SentimentAnalysisFields;
  timing?: TranscribeTiming;
}

// ==========================================
// DYNAMIC CAMPAIGN CUSTOM FIELDS & EXCEL IMPORT
// ==========================================

export interface CampaignFieldCreate {
  field_key: string;
  label: string;
  field_type: "text" | "number" | "date" | "select" | "boolean";
  is_required: boolean;
  is_visible_to_agent: boolean;
  display_order: number;
  options?: string[];
}

export interface CampaignFieldResponse extends CampaignFieldCreate {
  id: number;
  campaign_id: number;
  created_at: string;
}

export interface CampaignFieldTemplateResponse {
  id: number;
  name: string;
  category?: string;
  fields_schema: CampaignFieldCreate[];
  created_at: string;
}

export interface CampaignFieldRecommendationItem {
  source_type: "campaign" | "template";
  id: number;
  name: string;
  category?: string;
  fields_count: number;
  fields: CampaignFieldCreate[];
}

export interface ExcelRowError {
  row: number;
  column?: string;
  value?: any;
  reason: string;
}

export interface ExcelValidationColumnInfo {
  key: string;
  label: string;
  is_required: boolean;
  is_custom: boolean;
}

export interface ExcelValidationResponse {
  is_valid: boolean;
  total_rows: number;
  valid_rows_count: number;
  error_count: number;
  missing_required_columns: string[];
  unrecognized_columns: string[];
  expected_columns: ExcelValidationColumnInfo[];
  preview_rows: Record<string, any>[];
  errors: ExcelRowError[];
}

export interface ImportLeadsResponse {
  success: boolean;
  total_rows: number;
  imported_count: number;
  skipped_duplicates: number;
  invalid_count: number;
  invalid_rows: ExcelRowError[];
  message: string;
}

// -------------------------------------------------------------
// CRM Lead Stages, Lead Tags, Remarks & Timeline Types
// -------------------------------------------------------------

export type LeadStageBehavior = "none" | "followup" | "stop_dialing" | "do_not_call";

export interface LeadStageItem {
  id: number;
  name: string;
  color: string;
  behavior: LeadStageBehavior;
  requires_remark: boolean;
  is_default: boolean;
  is_active: boolean;
  sort_order: number;
  leads_count: number;
}

export interface LeadStagesResponse {
  items: LeadStageItem[];
}

export interface CreateLeadStagePayload {
  name: string;
  color: string;
  behavior: LeadStageBehavior;
  requires_remark: boolean;
}

export interface UpdateLeadStagePayload {
  name?: string;
  color?: string;
  behavior?: LeadStageBehavior;
  requires_remark?: boolean;
  is_default?: boolean;
}

export interface LeadTagItem {
  id: number;
  name: string;
  color: string;
  is_archived: boolean;
  usage_count: number;
  created_by_name?: string | null;
  created_at: string;
}

export interface LeadTagsResponse {
  items: LeadTagItem[];
}

export interface CreateLeadTagPayload {
  name: string;
  color?: string;
}

export interface UpdateLeadTagPayload {
  name?: string;
  color?: string;
  is_archived?: boolean;
}

export interface MergeLeadTagsPayload {
  source_ids: number[];
  target_id: number;
}

export interface LeadStageSummaryItem {
  stage_id: number | null;
  name: string;
  color: string;
  count: number;
}

export interface LeadStageSummaryResponse {
  total: number;
  items: LeadStageSummaryItem[];
  by_agent?: Array<{
    user_id: number;
    user_name: string;
    stages: LeadStageSummaryItem[];
  }>;
}

export interface LeadTimelineRemarkItem {
  type: "remark";
  id: number | string;
  body: string;
  author: { id: number; name: string };
  created_at: string;
  stage_at_time?: string | null;
  hidden: boolean;
}

export interface LeadTimelineStageChangeItem {
  type: "stage_change";
  id: number | string;
  from_stage?: string | null;
  to_stage: string;
  changed_by: string;
  changed_at: string;
  followup_at?: string | null;
  source?: string | null;
}

export interface LeadTimelineCallItem {
  type: "call";
  id: number | string;
  category?: string | null;
  sub_reason?: string | null;
  duration_seconds?: number;
  disposition?: string | null;
  notes?: string | null;
  caller_name: string;
  called_at: string;
}

export type LeadTimelineItem =
  | LeadTimelineRemarkItem
  | LeadTimelineStageChangeItem
  | LeadTimelineCallItem;

export interface LeadTimelineResponse {
  items: LeadTimelineItem[];
  next_cursor?: string | null;
}

export interface LeadDetailResponse {
  lead: AdminCampaignLeadItem;
  timeline_preview?: LeadTimelineItem[];
}

export interface UpdateLeadStageResult {
  lead: AdminCampaignLeadItem;
  applied: {
    status?: string;
    dialer_blocked: boolean;
    dnc_flagged: boolean;
    followup_at?: string | null;
  };
}




// ==========================================
// DYNAMIC CRM PAUSE REASONS (ADMIN & APP)
// ==========================================

export interface PauseReasonItem {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  color_hex: string;
  icon?: string | null;
  order_index: number;
  is_active: boolean;
  requires_notes: boolean;
  max_duration_minutes?: number | null;
  is_system: boolean;
  usage_count: number;
  created_at: string;
  updated_at: string;
}

export interface PauseReasonsListResponse {
  items: PauseReasonItem[];
  total_count: number;
  active_count: number;
}

export interface PauseReasonCreatePayload {
  name: string;
  slug?: string;
  description?: string;
  color_hex?: string;
  icon?: string;
  order_index?: number;
  is_active?: boolean;
  requires_notes?: boolean;
  max_duration_minutes?: number;
}

export interface PauseReasonUpdatePayload {
  name?: string;
  slug?: string;
  description?: string;
  color_hex?: string;
  icon?: string;
  order_index?: number;
  is_active?: boolean;
  requires_notes?: boolean;
  max_duration_minutes?: number;
}


export interface CallSyncScheduleSettingsResponse {
  is_auto_sync_enabled: boolean;
  start_time: string;
  end_time: string;
  interval_minutes: number;
  working_days: string[];
  updated_at?: string;
}

export interface CallSyncScheduleSettingsUpdateRequest {
  is_auto_sync_enabled?: boolean;
  start_time?: string;
  end_time?: string;
  interval_minutes?: number;
  working_days?: string[];
}


export interface UserPhoneNumbersUpdateRequest {
  company_phone?: string | null;
  personal_phone?: string | null;
}

export interface BatchUserPhoneNumberItem {
  user_id: number;
  company_phone?: string | null;
  personal_phone?: string | null;
}

export interface BatchUserPhoneNumbersUpdateRequest {
  users: BatchUserPhoneNumberItem[];
}

export interface BatchUserPhoneNumbersUpdateResponse {
  success: boolean;
  updated_count: number;
  message: string;
}

export interface TenantUserPhoneItem {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  company_phone?: string | null;
  personal_phone?: string | null;
  role: string;
  status: string;
  designation_id?: number | null;
  designation_title?: string | null;
  reports_to_user_id?: number | null;
  plan_id?: number | null;
  master_duration_hours?: number;
  created_at: string;
}
