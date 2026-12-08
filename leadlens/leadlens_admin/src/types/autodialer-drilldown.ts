export type AutodialerCallsDrilldownCategory = "all" | "connected" | "unsuccessful" | "callbacks";
export type AutodialerLeadsDrilldownCategory = "pending" | "converted";
export type AutodialerWarriorsDrilldownStatus = "active" | "all";

export interface AutodialerCallItem {
  id: number;
  system_call_id?: string | null;
  call_timestamp: string;
  campaign_id: number;
  campaign_name: string;
  user_id: number;
  user_name: string;
  designation_title?: string | null;
  lead_id?: number | null;
  lead_name?: string | null;
  lead_phone?: string | null;
  call_category: string;
  call_sub_reason?: string | null;
  disposition?: string | null;
  notes?: string | null;
  duration_seconds: number;
  callback_requested_at?: string | null;
}

export interface AutodialerWarriorItem {
  user_id: number;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  designation?: string | null;
  role?: string | null;
  is_active: boolean;
  total_sessions: number;
  total_attempts: number;
  connected_calls: number;
  unsuccessful_calls: number;
  connect_rate_pct: number;
  total_dialing_time_seconds: number;
  total_dialing_time_formatted: string;
  total_paused_time_seconds: number;
  total_paused_time_formatted: string;
  last_activity_at?: string | null;
}

export interface AutodialerUserLeadPipelineItem {
  user_id: number;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  designation?: string | null;
  role?: string | null;
  total_assigned_leads: number;
  pending_leads: number;
  retry_pending_leads: number;
  converted_leads: number;
  conversion_rate_pct: number;
  last_dialed_at?: string | null;
}

export interface AutodialerCallsDrilldownParams {
  category: AutodialerCallsDrilldownCategory;
  from?: string;
  to?: string;
  campaign_id?: number | null;
  user_id?: number | null;
  designation_id?: number | null;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface AutodialerCallsDrilldownResponse {
  category: string;
  items: AutodialerCallItem[];
  total_count: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AutodialerWarriorsDrilldownParams {
  status: AutodialerWarriorsDrilldownStatus;
  from?: string;
  to?: string;
  campaign_id?: number | null;
  designation_id?: number | null;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface AutodialerWarriorsDrilldownResponse {
  status: string;
  items: AutodialerWarriorItem[];
  total_count: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AutodialerLeadsDrilldownParams {
  category: AutodialerLeadsDrilldownCategory;
  from?: string;
  to?: string;
  campaign_id?: number | null;
  user_id?: number | null;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface AutodialerLeadsDrilldownResponse {
  category: string;
  items: AutodialerUserLeadPipelineItem[];
  total_count: number;
  page: number;
  page_size: number;
  total_pages: number;
}
