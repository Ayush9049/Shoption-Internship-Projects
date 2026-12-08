export type CallRangePreset = "today" | "yesterday" | "7d" | "30d" | "custom";

export interface CampaignFilterOption {
  id: number;
  name: string;
}

export interface EmployeeFilterOption {
  id: number;
  full_name: string;
  designation_title?: string | null;
}

export interface KeyLabelOption {
  key: string;
  label: string;
}

export interface CallLogFiltersResponse {
  campaigns: CampaignFilterOption[];
  employees: EmployeeFilterOption[];
  result_options: KeyLabelOption[];
  disposition_options: KeyLabelOption[];
}

export interface CallingRangeInfo {
  preset: string;
  from: string;
  to: string;
  days: number;
  previous_from: string;
  previous_to: string;
  timezone: string;
}

export interface SummaryTotals {
  total_calls: number;
  connected_calls: number;
  missed_calls: number;
  responded_calls?: number;
  unresponded_calls?: number;
  talk_time_seconds: number;
  active_agents: number;
  total_agents: number;
}

export interface SummaryDeltas {
  total_calls?: number | null;
  connected_calls?: number | null;
  missed_calls?: number | null;
  responded_calls?: number | null;
  unresponded_calls?: number | null;
  talk_time_seconds?: number | null;
  active_agents?: number | null;
  total_agents?: number | null;
}

export interface CallLogSummary {
  totals: SummaryTotals;
  previous: SummaryTotals;
  delta_pct: SummaryDeltas;
}

export interface CallLogCampaignBrief {
  id: number;
  name: string;
}

export interface CallLogLeadBrief {
  id?: number | null;
  name?: string | null;
}

export interface CallLogColleagueBrief {
  id: number;
  full_name: string;
  designation_title?: string | null;
  phone_type?: "company" | "personal" | null;
}

export interface CallLogEmployeeBrief {
  id: number;
  full_name: string;
  designation_title?: string | null;
}

export interface OutcomeInfo {
  key: string;
  label: string;
  group: "result" | "disposition";
}

export type CallStatus = "completed" | "dropped" | "missed" | "no_answer" | "failed";
export type CallDirection = "incoming" | "outgoing";
export type CallSource = "manual" | "auto_dialer";

export interface CallLogItem {
  id: number;
  system_call_id?: string | null;
  call_timestamp: string; // ISO 8601 with +05:30
  employee: CallLogEmployeeBrief;
  phone_number: string;
  lead?: CallLogLeadBrief | null;
  campaign?: CallLogCampaignBrief | null;
  direction: CallDirection;
  status: CallStatus;
  duration_seconds: number;
  outcome: OutcomeInfo;
  disposition?: string | null;
  notes?: string | null;
  disposition_pending: boolean;
  not_connected_reason?: string | null;
  call_source: CallSource;
  has_recording: boolean;
  colleague?: CallLogColleagueBrief | null;
  is_internal?: boolean;
  contact_type?: "colleague" | "lead" | "unknown";
  responded?: boolean | null;
}

export interface CallLogCapabilities {
  can_play_recordings: boolean;
  can_analyze: boolean;
  can_export: boolean;
}

export interface CallLogsPageResponse {
  range?: CallingRangeInfo | null;
  summary?: CallLogSummary | null;
  items: CallLogItem[];
  page: number;
  page_size: number;
  total_count: number;
  total_pages: number;
  capabilities: CallLogCapabilities;
}

export interface GetCallLogsQueryParams {
  range?: CallRangePreset;
  from?: string;
  to?: string;
  search?: string;
  campaign_id?: number | string;
  manager_id?: number | string;
  employee_id?: number | string;
  status?: string;
  disposition?: string;
  response_status?: "responded" | "unresponded" | "";
  sort?: "call_timestamp" | "duration_seconds";
  order?: "asc" | "desc";
  page?: number;
  page_size?: number;
  include_summary?: boolean;
  call_id?: number | string;
  direction?: string;
  call_source?: string;
}

export interface RecordingLinkItem {
  call_log_id: number;
  url: string;
  expires_at: string;
  filename: string;
  content_type: string;
}

export interface RecordingSkippedItem {
  call_log_id: number;
  reason: string; // "not_found" | "out_of_scope" | "no_recording"
}

export interface BulkRecordingLinksResponse {
  items: RecordingLinkItem[];
  skipped: RecordingSkippedItem[];
}

export interface SingleRecordingResponse {
  call_log_id: number;
  url: string;
  expires_at: string;
  content_type: string;
  duration_seconds: number;
  employee?: {
    id: number;
    full_name: string;
  };
}

export interface AnalysisTicketResponse {
  call_log_id: number;
  url: string;
  url_expires_at: string;
  ticket?: string | null;
  ticket_expires_at?: string | null;
  language: string;
  decoding: string;
  duration_seconds: number;
  content_type: string;
}

export interface SentimentAnalysisFields {
  overall_sentiment?: string;
  customer_sentiment?: string;
  agent_tone?: string;
  resolution_status?: string;
  summary_50_words?: string;
  ai_model?: string;
  ai_latency_sec?: number;
}

export interface AnalysisTiming {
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
  timing?: AnalysisTiming;
}

export interface ExportCallLogsResult {
  blob: Blob;
  filename: string;
  truncatedMsg: string | null;
}

// ==============================================================================
// Dashboard Drilldown Types
// ==============================================================================

export type DrilldownCategory = "total" | "answered" | "missed" | "responded" | "unresponded" | "recovery";

export interface DrilldownRangeInfo {
  from: string;
  to: string;
  previous_from?: string;
  previous_to?: string;
  days: number;
}

export interface DrilldownSummary {
  total_calls: number;
  answered_calls: number;
  missed_calls: number;
  responded_calls: number;
  unresponded_calls: number;
  talk_time_seconds: number;
  active_agents: number;
}

export interface DrilldownCallLogItem {
  id: number;
  system_call_id?: string | null;
  call_timestamp: string;
  employee: {
    id: number;
    full_name: string;
    designation_title?: string | null;
  };
  phone_number: string;
  contact_name?: string | null;
  lead?: { id: number; name: string } | null;
  campaign?: { id: number; name: string } | null;
  colleague?: {
    id: number;
    full_name: string;
    designation_title?: string | null;
    phone_type?: string;
  } | null;
  is_internal?: boolean;
  contact_type?: "colleague" | "lead" | "unknown";
  direction: string;
  status: string;
  duration_seconds: number;
  outcome?: { key: string; label: string; group?: string } | null;
  disposition?: string | null;
  notes?: string | null;
  disposition_pending?: boolean;
  not_connected_reason?: string | null;
  call_source: string;
  has_recording: boolean;
  responded?: boolean | null;
}

export interface DrilldownCallsResponse {
  category: DrilldownCategory;
  range: DrilldownRangeInfo;
  items: DrilldownCallLogItem[];
  total_count: number;
  page: number;
  page_size: number;
  total_pages: number;
  summary?: DrilldownSummary;
}

export interface DrilldownCallsParams {
  category: DrilldownCategory;
  range?: string;
  from?: string;
  to?: string;
  employee_id?: number;
  manager_id?: number;
  designation_id?: number;
  call_source?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

// ==============================================================================
// Active Agents Drilldown Types
// ==============================================================================

export interface ActiveAgentItem {
  id: number;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  role?: string | null;
  status: string;
  designation_id?: number | null;
  designation_title?: string | null;
  manager_name?: string | null;
  is_active: boolean;
  total_calls: number;
  answered_calls: number;
  missed_calls: number;
  responded_calls: number;
  unresponded_calls: number;
  incoming_calls: number;
  outgoing_calls: number;
  talk_time_seconds: number;
  avg_duration_seconds: number;
  answer_rate_pct: number;
  last_call_at?: string | null;
}

export interface ActiveAgentsSummary {
  active_agents: number;
  total_agents: number;
  activity_rate_pct: number;
  total_calls: number;
  answered_calls: number;
  missed_calls: number;
  talk_time_seconds: number;
}

export interface ActiveAgentsDrilldownResponse {
  range: DrilldownRangeInfo;
  items: ActiveAgentItem[];
  pagination: {
    total_records: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
  summary?: ActiveAgentsSummary;
}

export interface ActiveAgentsDrilldownParams {
  status?: "active" | "all";
  range?: string;
  from?: string;
  to?: string;
  manager_id?: number;
  search?: string;
  sort_by?: "total_calls" | "answered_calls" | "missed_calls" | "talk_time_seconds" | "full_name";
  sort_order?: "asc" | "desc";
  page?: number;
  page_size?: number;
}
