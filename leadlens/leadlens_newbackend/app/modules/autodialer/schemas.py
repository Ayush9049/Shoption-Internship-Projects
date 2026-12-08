import uuid
from datetime import datetime, date
from app.core.datetime_utils import ISTDateTime
from typing import Optional, List, Dict, Any, Union
from pydantic import BaseModel, ConfigDict, Field
from app.modules.autodialer.models import (
    CampaignStatus,
    LeadStatus,
    SessionStatus,
    CallCategory,
    NotConnectedSubReason,
    InvalidSubReason,
    CallDisposition,
)


# ==========================================
# MASTER CONFIG SCHEMAS
# ==========================================

class MasterConfigUpdate(BaseModel):
    calling_hours_start: Optional[str] = Field(None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    calling_hours_end: Optional[str] = Field(None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    call_gap_seconds: Optional[int] = Field(None, ge=0, le=3600)
    max_retries: Optional[int] = Field(None, ge=0, le=20)
    retry_gap_minutes: Optional[int] = Field(None, ge=1, le=1440)
    session_duration_minutes: Optional[int] = Field(None, ge=10, le=1440)
    auto_advance_enabled: Optional[bool] = None
    timezone: Optional[str] = None


class MasterConfigResponse(BaseModel):
    id: int
    calling_hours_start: str
    calling_hours_end: str
    call_gap_seconds: int
    max_retries: int
    retry_gap_minutes: int
    session_duration_minutes: int
    auto_advance_enabled: bool
    timezone: str
    updated_at: ISTDateTime

    model_config = ConfigDict(from_attributes=True)


# ==========================================
# USER PERMISSION SCHEMAS
# ==========================================

class UserPermissionsUpdate(BaseModel):
    can_start: Optional[bool] = None
    can_pause: Optional[bool] = None
    can_resume: Optional[bool] = None
    can_stop: Optional[bool] = None


class UserPermissionsDetail(BaseModel):
    can_start: bool = True
    can_pause: bool = True
    can_resume: bool = True
    can_stop: bool = True


class UserPermissionsResponse(BaseModel):
    user_id: int
    user_name: Optional[str] = None
    user_email: Optional[str] = None
    autodialer_permissions: UserPermissionsDetail
    updated_by: Optional[int] = None
    updated_at: Optional[ISTDateTime] = None


# ==========================================
# CAMPAIGN SCHEMAS
# ==========================================

class CampaignCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    description: Optional[str] = None
    campaign_type: str = Field(default="autodialer", pattern=r"^(autodialer|general)$")
    start_date: date
    end_date: date
    calling_hours_start: Optional[str] = Field(None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    calling_hours_end: Optional[str] = Field(None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    call_gap_seconds: Optional[int] = Field(None, ge=0, le=3600)
    auto_dial_delay_seconds: Optional[int] = Field(5, ge=0, le=300)
    wrap_up_timeout_seconds: Optional[int] = Field(30, ge=0, le=600)
    allow_manual_skip: Optional[bool] = True
    assigned_user_ids: Optional[List[int]] = None
    group_id: Optional[int] = Field(None, description="Optional agent group ID to assign to this campaign")
    # WhatsApp Template Integration
    send_whatsapp_templates: bool = False
    whatsapp_template_name: Optional[str] = None
    whatsapp_language_code: Optional[str] = None
    whatsapp_header_media_url: Optional[str] = None
    whatsapp_meta_account_id: Optional[str] = None
    whatsapp_phone_number_id: Optional[str] = None
    whatsapp_access_token: Optional[str] = None
    whatsapp_waba_id: Optional[str] = None
    whatsapp_api_version: Optional[str] = None
    whatsapp_body_parameters: Optional[str] = None


class CampaignUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    description: Optional[str] = None
    campaign_type: Optional[str] = Field(None, pattern=r"^(autodialer|general)$")
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    calling_hours_start: Optional[str] = Field(None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    calling_hours_end: Optional[str] = Field(None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    call_gap_seconds: Optional[int] = Field(None, ge=0, le=3600)
    auto_dial_delay_seconds: Optional[int] = Field(None, ge=0, le=300)
    wrap_up_timeout_seconds: Optional[int] = Field(None, ge=0, le=600)
    allow_manual_skip: Optional[bool] = None
    assigned_user_ids: Optional[List[int]] = None
    group_id: Optional[int] = Field(None, description="Optional agent group ID to assign to this campaign")
    send_whatsapp_templates: Optional[bool] = None
    whatsapp_template_name: Optional[str] = None
    whatsapp_language_code: Optional[str] = None
    whatsapp_header_media_url: Optional[str] = None
    whatsapp_meta_account_id: Optional[str] = None
    whatsapp_phone_number_id: Optional[str] = None
    whatsapp_access_token: Optional[str] = None
    whatsapp_waba_id: Optional[str] = None
    whatsapp_api_version: Optional[str] = None
    whatsapp_body_parameters: Optional[str] = None


class CampaignResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    campaign_type: str = "autodialer"
    status: str
    start_date: date
    end_date: date
    calling_hours_start: Optional[str] = None
    calling_hours_end: Optional[str] = None
    calling_window_start: Optional[str] = None
    calling_window_end: Optional[str] = None
    call_gap_seconds: Optional[int] = None
    auto_dial_delay_seconds: int = 5
    wrap_up_timeout_seconds: int = 30
    allow_manual_skip: bool = True
    dialer_pacing: Optional[Any] = None
    assigned_to_all: bool
    assigned_agents_count: int
    assigned_user_ids: List[int]
    group_id: Optional[int] = None
    group_name: Optional[str] = None
    total_leads_count: int
    send_whatsapp_templates: bool = False
    whatsapp_template_name: Optional[str] = None
    whatsapp_language_code: Optional[str] = None
    whatsapp_header_media_url: Optional[str] = None
    whatsapp_meta_account_id: Optional[str] = None
    whatsapp_phone_number_id: Optional[str] = None
    whatsapp_access_token: Optional[str] = None
    whatsapp_waba_id: Optional[str] = None
    whatsapp_api_version: Optional[str] = None
    whatsapp_body_parameters: Optional[str] = None
    created_at: ISTDateTime
    updated_at: ISTDateTime

    model_config = ConfigDict(from_attributes=True)


class CampaignDeleteRequest(BaseModel):
    reason: str = Field(..., min_length=3, description="Mandatory audit reason for deleting campaign")
    notify_agents: bool = True


class CampaignDeleteResponse(BaseModel):
    campaign_id: int
    campaign_name: str
    status: str
    deleted_at: ISTDateTime
    deleted_by: Dict[str, Any]
    deletion_reason: str
    impact_summary: Dict[str, Any]
    notifications_sent: List[Dict[str, Any]]


# ==========================================
# SUPER ADMIN CENTRALIZED CAMPAIGN SCHEMAS
# ==========================================

class OrganizationShortInfo(BaseModel):
    id: int
    org_name: str
    org_code: str


class SuperAdminCampaignItem(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    campaign_type: str = "autodialer"
    status: str
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    calling_hours_start: Optional[str] = None
    calling_hours_end: Optional[str] = None
    call_gap_seconds: Optional[int] = None
    assigned_to_all: bool = False
    assigned_agents_count: int = 0
    group_id: Optional[int] = None
    group_name: Optional[str] = None
    total_leads_count: int = 0
    completed_leads_count: int = 0
    pending_leads_count: int = 0
    retry_leads_count: int = 0
    created_by: Optional[int] = None
    creator_name: Optional[str] = None
    created_at: ISTDateTime
    updated_at: ISTDateTime
    deleted_at: Optional[ISTDateTime] = None
    deleted_by: Optional[int] = None
    deletion_reason: Optional[str] = None
    organization: OrganizationShortInfo

    model_config = ConfigDict(from_attributes=True)


class SuperAdminCampaignStatusCounts(BaseModel):
    all: int = 0
    upcoming: int = 0
    ongoing: int = 0
    completed: int = 0
    deleted: int = 0


class SuperAdminCampaignsResponse(BaseModel):
    success: bool = True
    status_counts: SuperAdminCampaignStatusCounts
    total: int
    page: int
    page_size: int
    total_pages: int
    items: List[SuperAdminCampaignItem]


# ==========================================
# LEAD UPLOAD & MAPPING SCHEMAS
# ==========================================

class DetectColumnsResponse(BaseModel):
    upload_token: str
    expires_at: ISTDateTime
    total_rows_detected: int
    columns_detected: List[str]
    suggested_mapping: Dict[str, Optional[str]]
    preview_rows: List[Dict[str, Any]]


class ConfirmUploadRequest(BaseModel):
    upload_token: str
    confirmed_mapping: Dict[str, str]
    skip_duplicates: bool = True


class DistributionAgentSummary(BaseModel):
    user_id: int
    name: str
    leads_assigned: int


class DistributionSummary(BaseModel):
    agent_pool_size: int
    distribution_method: str = "round_robin"
    agents: List[DistributionAgentSummary]


class InvalidRowDetail(BaseModel):
    row: int
    phone: Optional[str] = None
    reason: str


class UploadSummaryResponse(BaseModel):
    campaign_id: int
    file_name: Optional[str] = None
    total_rows_in_file: int
    successfully_imported: int
    skipped_duplicates: int
    invalid_rows: int
    distribution_summary: DistributionSummary
    invalid_row_details: List[InvalidRowDetail]


# ==========================================
# AGENT CAMPAIGNS & KANBAN SCHEMAS
# ==========================================

class CallingWindowInfo(BaseModel):
    calling_hours_start: str
    calling_hours_end: str
    calling_window_start: Optional[str] = None
    calling_window_end: Optional[str] = None
    timezone: str
    is_open_now: bool
    opens_in_seconds: Optional[int] = None
    opens_at: Optional[str] = None


class DialerPacingSettings(BaseModel):
    auto_dial_delay_seconds: int = 5
    wrap_up_timeout_seconds: int = 30
    allow_manual_skip: bool = True
    calling_window_start: str = "10:00"
    calling_window_end: str = "19:00" 


class LeadCountsSummary(BaseModel):
    total: int = 0
    pending: int = 0
    retry_pending: int = 0
    completed: int = 0


class SessionSummaryItem(BaseModel):
    session_id: int
    status: str
    started_at: ISTDateTime
    paused_at: Optional[ISTDateTime] = None


class AgentCampaignItem(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    campaign_type: str = "autodialer"
    status: str
    calling_window: CallingWindowInfo
    my_leads: LeadCountsSummary
    my_session: Optional[SessionSummaryItem] = None
    campaign_end_date: date
    deleted_at: Optional[ISTDateTime] = None
    deletion_reason: Optional[str] = None
    auto_dial_delay_seconds: int = 5
    wrap_up_timeout_seconds: int = 30
    allow_manual_skip: bool = True
    calling_window_start: Optional[str] = None
    calling_window_end: Optional[str] = None
    dialer_pacing: Optional[DialerPacingSettings] = None
    dialer_config: Optional[Dict[str, Any]] = None


class CampaignKanbanColumn(BaseModel):
    count: int
    campaigns: List[AgentCampaignItem]


class CampaignKanbanResponse(BaseModel):
    view: str = "kanban"
    agent_id: int
    columns: Dict[str, CampaignKanbanColumn]


class AgentCampaignsListResponse(BaseModel):
    agent_id: int
    agent_name: str
    current_time: ISTDateTime
    campaigns: List[AgentCampaignItem]


# ==========================================
# AGENT LEADS & KANBAN SCHEMAS
# ==========================================

class LeadStageBrief(BaseModel):
    id: int
    name: str
    color: str
    behavior: str = "none"


class LeadTagBrief(BaseModel):
    id: int
    name: str
    color: str


class LeadLastRemark(BaseModel):
    body: str
    author_name: str
    created_at: Optional[str] = None


class LeadItem(BaseModel):
    id: int
    first_name: str
    last_name: Optional[str] = None
    phone: str
    email: Optional[str] = None
    city: Optional[str] = None
    notes: Optional[str] = None
    campaign_id: Optional[int] = None
    campaign_name: Optional[str] = None
    assigned_user_id: Optional[int] = None
    assigned_user_name: Optional[str] = None
    status: str
    attempt_count: int = 0
    last_called_at: Optional[ISTDateTime] = None
    last_call_outcome: Optional[str] = None
    last_call_sub_reason: Optional[str] = None
    disposition: Optional[str] = None
    disposition_notes: Optional[str] = None
    retry_after: Optional[ISTDateTime] = None
    custom_data: Optional[Dict[str, Any]] = None
    stage_id: Optional[int] = None
    stage: Optional[LeadStageBrief] = None
    tags: List[LeadTagBrief] = Field(default_factory=list)
    remarks_count: int = 0
    last_remark: Optional[LeadLastRemark] = None
    dialer_blocked: bool = False
    created_at: Optional[ISTDateTime] = None

    model_config = ConfigDict(from_attributes=True)


class AgentLeadsSummary(BaseModel):
    total_assigned: int = 0
    pending: int = 0
    retry_pending: int = 0
    connected: int = 0
    failed: int = 0
    completion_percentage: float = 0.0


class AgentSessionBrief(BaseModel):
    session_id: int
    status: str
    started_at: ISTDateTime


class CampaignAgentDetail(BaseModel):
    user_id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    role: str
    designation: Optional[str] = None
    leads_summary: AgentLeadsSummary
    current_session: Optional[AgentSessionBrief] = None
    pending_dispositions: int = 0
    session_status: Optional[str] = None
    last_heartbeat_at: Optional[ISTDateTime] = None
    paused_seconds: int = 0



class CampaignAgentsResponse(BaseModel):
    campaign_id: int
    campaign_name: str
    campaign_status: str
    assigned_to_all: bool
    total_agents_count: int
    agents: List[CampaignAgentDetail]


class LeadKanbanColumn(BaseModel):
    count: int
    leads: List[LeadItem]


class LeadKanbanResponse(BaseModel):
    view: str = "kanban"
    campaign_id: int
    campaign_name: str
    columns: Dict[str, LeadKanbanColumn]


class LeadsListResponse(BaseModel):
    agent_id: int
    agent_name: str
    campaign_id: Optional[int] = None
    campaign_name: Optional[str] = None
    campaign_status: Optional[str] = None
    total_count: int
    page: int
    page_size: int
    summary: Dict[str, int]
    items: List[LeadItem]


class AdminLeadsListResponse(BaseModel):
    campaign_id: int
    campaign_name: str
    filtered_user_id: Optional[int] = None
    filtered_user_name: Optional[str] = None
    total_count: int
    page: int
    page_size: int
    summary: Dict[str, int]
    items: List[LeadItem]
    custom_fields_schema: Optional[List[Dict[str, Any]]] = None


class AdminLeadKanbanResponse(BaseModel):
    view: str = "kanban"
    campaign_id: int
    campaign_name: str
    filtered_user_id: Optional[int] = None
    columns: Dict[str, LeadKanbanColumn]
    summary: Dict[str, int]
    items: List[LeadItem]


# ==========================================
# SESSION SCHEMAS
# ==========================================

class SessionCreateRequest(BaseModel):
    campaign_id: int


class SessionCreateResponse(BaseModel):
    session_id: int
    status: str
    campaign_id: int
    campaign_name: str
    started_at: ISTDateTime
    expires_at: ISTDateTime
    calling_starts_at: Optional[ISTDateTime] = None
    effective_config: Dict[str, Any]
    my_leads_summary: LeadCountsSummary
    permissions: UserPermissionsDetail
    already_running: bool = False
    message: Optional[str] = None


class SessionActionRequest(BaseModel):
    action: str = Field(..., pattern=r"^(pause|resume|stop)$")
    reason: Optional[str] = None
    notes: Optional[str] = None


class SessionActionResponse(BaseModel):
    session_id: int
    action: str
    status: str
    timestamp: ISTDateTime
    reason: Optional[str] = None
    notes: Optional[str] = None
    message: str
    final_summary: Optional[Dict[str, Any]] = None
    pause_count_today: Optional[int] = None
    paused_duration_minutes: Optional[int] = None
    paused_seconds: Optional[int] = None
    total_paused_seconds: Optional[int] = None


class HeartbeatRequest(BaseModel):
    battery_pct: Optional[float] = None
    network_type: Optional[str] = None
    in_call: Optional[bool] = None
    app_version: Optional[str] = None


class HeartbeatResponse(BaseModel):
    session_id: int
    status: str
    pause_reason: Optional[str] = None
    paused_since: Optional[ISTDateTime] = None
    expires_at: ISTDateTime
    server_time: ISTDateTime
    heartbeat_interval_seconds: int


class ActiveSessionSyncResponse(BaseModel):
    has_active_session: bool
    session: Optional[Dict[str, Any]] = None
    notice: Optional[str] = None


# ==========================================
# LEAD CHECKOUT & CALL LOG SCHEMAS
# ==========================================

class LeadReservationDto(BaseModel):
    reservation_id: str
    reserved_at: ISTDateTime
    expires_at: ISTDateTime
    reservation_duration_seconds: Optional[int] = None


class NextLeadResponse(BaseModel):
    has_lead: bool
    lead: Optional[LeadItem] = None
    reservation: Optional[LeadReservationDto] = None
    reason: Optional[str] = None
    message: Optional[str] = None
    retry_leads_available_at: Optional[ISTDateTime] = None
    wait_seconds: Optional[int] = None
    queue_info: Optional[Dict[str, int]] = None
    paused_since: Optional[ISTDateTime] = None
    pause_reason: Optional[str] = None
    session_status: Optional[str] = None


class CallLogCreateRequest(BaseModel):
    lead_id: int
    reservation_id: str
    system_call_id: Optional[str] = Field(default_factory=lambda: f"sys_{uuid.uuid4().hex}")
    call_category: str = Field(..., pattern=r"^(connected|not_connected|invalid|not_placed)$")
    call_sub_reason: Optional[str] = None
    not_placed_reason: Optional[str] = None
    ring_seconds: Optional[int] = None
    operator_name: Optional[str] = None
    signals: Optional[Dict[str, Any]] = None
    outcome_source: Optional[str] = None
    system_detected_outcome: Optional[str] = None
    duration_seconds: int = Field(0, ge=0)
    disposition: Optional[str] = None
    notes: Optional[str] = None
    callback_requested_at: Optional[ISTDateTime] = None
    call_started_at: Optional[ISTDateTime] = None
    call_ended_at: Optional[ISTDateTime] = None
    duration_source: str = Field("call_log", pattern=r"^(call_log|app_timer)$")


class CallLogResponse(BaseModel):
    call_log_id: Optional[int] = None


# ==========================================
# PAUSE REASON SCHEMAS
# ==========================================

class PauseReasonCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="Display name for pause reason, e.g. 'Tea Break'")
    description: Optional[str] = Field(None, description="Optional brief description")
    color_hex: Optional[str] = Field("#F59E0B", pattern=r"^#([A-Fa-f0-9]{6})$", description="Hex color code, e.g. '#F59E0B'")
    icon: Optional[str] = Field("coffee", description="Icon identifier, e.g. 'coffee', 'utensils', 'users'")
    order_index: Optional[int] = Field(0, description="Display ordering index")
    is_active: bool = Field(True, description="Whether this pause reason is active")
    requires_notes: bool = Field(False, description="Whether agent is required to provide notes")
    max_duration_minutes: Optional[int] = Field(None, ge=1, le=1440, description="Recommended max duration in minutes")


class PauseReasonUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = None
    color_hex: Optional[str] = Field(None, pattern=r"^#([A-Fa-f0-9]{6})$")
    icon: Optional[str] = None
    order_index: Optional[int] = None
    is_active: Optional[bool] = None
    requires_notes: Optional[bool] = None
    max_duration_minutes: Optional[int] = Field(None, ge=1, le=1440)


class PauseReasonResponse(BaseModel):
    id: int
    name: str
    slug: str
    description: Optional[str] = None
    color_hex: str
    icon: Optional[str] = None
    order_index: int
    is_active: bool
    requires_notes: bool
    max_duration_minutes: Optional[int] = None
    is_system: bool = False
    usage_count: int = 0
    created_at: ISTDateTime
    updated_at: ISTDateTime

    model_config = ConfigDict(from_attributes=True)


class PauseReasonsListResponse(BaseModel):
    items: List[PauseReasonResponse]
    total_count: int
    active_count: int


class AppPauseReasonsResponse(BaseModel):
    pause_reasons: List[PauseReasonResponse]
    reason_names: List[str]


class PauseReasonReorderRequest(BaseModel):
    ordered_ids: List[int] = Field(..., description="List of pause reason IDs in the desired order")
    lead_id: int
    session_id: int
    call_category: str
    call_sub_reason: Optional[str] = None
    duration_seconds: int = 0
    disposition: Optional[str] = None
    effective_outcome: str
    lead_status_updated_to: str
    retry_scheduled_at: Optional[ISTDateTime] = None
    dnc_flagged: bool = False
    logged_at: ISTDateTime
    next_action: Dict[str, Any]
    system_call_id: Optional[str] = None
    disposition_pending: Optional[bool] = None
    outcome_source: Optional[str] = None
    outcome_confidence: Optional[str] = None


# ==========================================
# PENDING DISPOSITIONS SCHEMAS
# ==========================================

class PendingDispositionItem(BaseModel):
    call_log_id: int
    lead_id: int
    first_name: str
    last_name: Optional[str] = None
    phone: str
    city: Optional[str] = None
    notes: Optional[str] = None
    campaign_id: int
    campaign_name: str
    called_at: ISTDateTime
    duration_seconds: int
    recording_url: Optional[str] = None


class PendingDispositionsResponse(BaseModel):
    total_count: int
    items: List[PendingDispositionItem]


class SetDispositionRequest(BaseModel):
    disposition: str
    notes: Optional[str] = None
    callback_requested_at: Optional[ISTDateTime] = None


# ==========================================
# SCHEDULE SCHEMAS
# ==========================================

class ScheduleWindowItem(BaseModel):
    campaign_id: int
    campaign_name: str
    date: str
    window_start_utc: str
    window_end_utc: str
    window_start_local: str
    window_end_local: str
    pending_leads: int
    call_gap_seconds: int


class ScheduleResponse(BaseModel):
    server_time: ISTDateTime
    timezone: str
    schedule_version: str
    notice_minutes_before: int
    heartbeat_interval_seconds: int
    windows: List[ScheduleWindowItem]


# ==========================================
# REPORTS & STATS SCHEMAS
# ==========================================

class ReportTotals(BaseModel):
    calls_made: int
    connected: int
    dropped: int
    not_connected: int
    invalid: int
    not_placed: int
    talk_time_seconds: int
    avg_talk_seconds: float
    pending_dispositions: int
    pause_count: int
    paused_seconds: int
    late_start_seconds: int
    sessions_count: int


class ReportByReason(BaseModel):
    busy: int = 0
    switched_off: int = 0
    not_answered: int = 0
    voicemail: int = 0
    unknown: int = 0
    invalid_number: int = 0
    wrong_number: int = 0
    number_disconnected: int = 0


class ReportByDayItem(BaseModel):
    date: str
    calls_made: int
    connected: int
    not_connected: int
    talk_time_seconds: int
    paused_seconds: int
    pause_count: int


class ReportPauseItem(BaseModel):
    session_id: int
    campaign_id: int
    campaign_name: str
    paused_at: ISTDateTime
    resumed_at: Optional[ISTDateTime] = None
    seconds: int
    reason: Optional[str] = None
    notes: Optional[str] = None


class ReportSessionItem(BaseModel):
    session_id: int
    campaign_id: int
    campaign_name: str
    date: str
    window_start: ISTDateTime
    window_end: ISTDateTime
    started_at: ISTDateTime
    ended_at: Optional[ISTDateTime] = None
    status: str
    late_start_seconds: int


class KPICardItem(BaseModel):
    value: Union[int, float]
    formatted_value: str
    previous_value: Union[int, float] = 0
    delta_pct: Optional[float] = None
    delta_formatted: str = "0% vs previous period"
    trend: str = "neutral"  # "up", "down", "neutral"
    is_positive: bool = True


class AutodialerOverviewCards(BaseModel):
    total_call_attempts: KPICardItem
    connected_calls: KPICardItem
    unsuccessful_calls: KPICardItem
    active_dialer_users: KPICardItem
    total_dialing_time: KPICardItem
    total_paused_time: KPICardItem


class OutcomeDistributionItem(BaseModel):
    key: str
    label: str
    count: int = 0
    percentage: float = 0.0
    color: str


class OutcomeDistributionChart(BaseModel):
    total_calls: int = 0
    items: List[OutcomeDistributionItem] = []


class ActivityTrendPoint(BaseModel):
    date: str
    formatted_date: str
    call_attempts: int = 0
    connected_calls: int = 0


class TimeTrendPoint(BaseModel):
    date: str
    formatted_date: str
    dialing_time_seconds: int = 0
    dialing_time_formatted: str = "0m"
    paused_time_seconds: int = 0
    paused_time_formatted: str = "0m"


class AutodialerOverviewCharts(BaseModel):
    outcome_distribution: OutcomeDistributionChart
    activity_trend: List[ActivityTrendPoint] = []
    time_trend: List[TimeTrendPoint] = []


class TopCampaignItem(BaseModel):
    rank: int
    campaign_id: int
    campaign_name: str
    call_attempts: int = 0
    connected: int = 0
    unsuccessful: int = 0
    connect_percentage: float = 0.0


class TopWarriorItem(BaseModel):
    rank: int
    employee_id: int
    employee_name: str
    campaign_name: str
    call_attempts: int = 0
    connected: int = 0
    connect_percentage: float = 0.0


class RecentSessionItem(BaseModel):
    rank: int
    session_id: int
    date_time: str
    started_at: ISTDateTime
    employee_id: int
    employee_name: str
    campaign_id: int
    campaign_name: str
    session_duration_seconds: int = 0
    session_duration_formatted: str = "00:00:00"
    call_attempts: int = 0
    connected: int = 0
    paused_time_seconds: int = 0
    paused_time_formatted: str = "00:00:00"
    status: str
    action: str = "view_details"


class FilterOptionItem(BaseModel):
    id: int
    name: str
    designation: Optional[str] = None


class DesignationFilterOption(BaseModel):
    id: int
    title: str


class AutodialerReportFilters(BaseModel):
    available_campaigns: List[FilterOptionItem] = []
    available_employees: List[FilterOptionItem] = []
    available_designations: List[DesignationFilterOption] = []


class AutodialerReportResponse(BaseModel):
    range: Dict[str, Any]
    totals: ReportTotals
    by_reason: ReportByReason
    by_day: List[ReportByDayItem]
    pauses: List[ReportPauseItem] = []
    sessions: List[ReportSessionItem] = []
    # Design Overview fields
    cards: Optional[AutodialerOverviewCards] = None
    charts: Optional[AutodialerOverviewCharts] = None
    top_campaigns: List[TopCampaignItem] = []
    top_warriors: List[TopWarriorItem] = []
    recent_sessions: List[RecentSessionItem] = []
    filters: Optional[AutodialerReportFilters] = None


# ==========================================
# WARRIOR PERFORMANCE SCHEMAS (TAB 2)
# ==========================================

class WarriorPerformanceCards(BaseModel):
    total_warriors: KPICardItem
    total_call_attempts: KPICardItem
    connected_calls: KPICardItem
    unsuccessful_calls: KPICardItem
    total_dialing_time: KPICardItem
    total_paused_time: KPICardItem


class TopConnectedWarriorItem(BaseModel):
    rank: int
    employee_id: int
    employee_name: str
    designation: Optional[str] = None
    initials: str
    avatar_color: str
    connected_calls: int = 0
    progress_pct: float = 0.0


class WarriorAttemptsChartItem(BaseModel):
    employee_id: int
    employee_name: str
    short_name: str
    call_attempts: int = 0
    connected_calls: int = 0


class WarriorConnectedVsUnsuccessfulItem(BaseModel):
    employee_id: int
    employee_name: str
    short_name: str
    connected: int = 0
    unsuccessful: int = 0
    call_attempts: int = 0
    connect_percentage: float = 0.0


class WarriorPerformanceVisualizations(BaseModel):
    top_connected_warriors: List[TopConnectedWarriorItem] = []
    attempts_by_warrior: List[WarriorAttemptsChartItem] = []
    connected_vs_unsuccessful: List[WarriorConnectedVsUnsuccessfulItem] = []


class WarriorEmployeeBrief(BaseModel):
    id: int
    name: str
    initials: str
    avatar_color: str
    email: Optional[str] = None
    phone: Optional[str] = None


class WarriorPerformanceTableItem(BaseModel):
    rank: int
    employee: WarriorEmployeeBrief
    designation: Optional[str] = None
    campaigns_count: int = 0
    assigned_leads: int = 0
    call_attempts: int = 0
    connected_calls: int = 0
    connect_percentage: float = 0.0
    unsuccessful: int = 0
    avg_call_duration_seconds: int = 0
    avg_call_duration_formatted: str = "00:00"
    total_dialing_time_seconds: int = 0
    total_dialing_time_formatted: str = "0m"
    total_paused_time_seconds: int = 0
    total_paused_time_formatted: str = "0m"


class WarriorPerformancePagination(BaseModel):
    total_records: int
    page: int
    page_size: int
    total_pages: int
    showing_from: int
    showing_to: int


class WarriorPerformanceTable(BaseModel):
    items: List[WarriorPerformanceTableItem] = []
    pagination: WarriorPerformancePagination


class StatusFilterOption(BaseModel):
    key: str
    label: str


class WarriorPerformanceFilters(BaseModel):
    available_campaigns: List[FilterOptionItem] = []
    available_designations: List[DesignationFilterOption] = []
    available_statuses: List[StatusFilterOption] = []


class WarriorPerformanceReportResponse(BaseModel):
    range: Dict[str, Any]
    cards: WarriorPerformanceCards
    visualizations: WarriorPerformanceVisualizations
    table: WarriorPerformanceTable
    filters: WarriorPerformanceFilters
    items: List[WarriorPerformanceTableItem] = []
    pagination: Optional[WarriorPerformancePagination] = None


# ==========================================
# SESSIONS & PAUSES REPORT SCHEMAS (TAB 3)
# ==========================================

class SessionActivityTrendItem(BaseModel):
    date: str
    formatted_date: str
    sessions: int
    avg_session_duration_seconds: int
    avg_session_duration_formatted: str


class PauseReasonSlice(BaseModel):
    reason: str
    percentage: float
    total_seconds: int
    formatted_time: str
    color: str
    count: int


class PauseReasonDistribution(BaseModel):
    total_paused_seconds: int
    total_paused_formatted: str
    items: List[PauseReasonSlice] = []


class PauseTimeTrendItem(BaseModel):
    date: str
    formatted_date: str
    paused_time_seconds: int
    paused_time_formatted: str
    avg_pause_per_session: float


class TopWarriorPauseTimeItem(BaseModel):
    rank: int
    employee_id: int
    employee_name: str
    initials: str
    avatar_color: str
    total_paused_seconds: int
    total_paused_formatted: str
    progress_pct: float


class TopPauseReasonFrequencyItem(BaseModel):
    reason: str
    count: int
    color: str
    progress_pct: float


class SessionStatusSlice(BaseModel):
    status_key: str
    status_label: str
    count: int
    percentage: float
    color: str


class SessionStatusDistribution(BaseModel):
    total_sessions: int
    items: List[SessionStatusSlice] = []


class SessionsPausesVisualizations(BaseModel):
    session_activity_trend: List[SessionActivityTrendItem] = []
    pause_reason_distribution: PauseReasonDistribution
    pause_time_trend: List[PauseTimeTrendItem] = []
    top_warriors_by_pause_time: List[TopWarriorPauseTimeItem] = []
    top_pause_reasons_by_frequency: List[TopPauseReasonFrequencyItem] = []
    session_status_distribution: SessionStatusDistribution


class SessionsPausesCards(BaseModel):
    total_sessions: KPICardItem
    total_dialing_time: KPICardItem
    total_paused_time: KPICardItem
    avg_session_duration: KPICardItem
    active_warriors: KPICardItem
    avg_pause_per_session: KPICardItem


class SessionTableCampaign(BaseModel):
    id: int
    name: str


class SessionTableItem(BaseModel):
    rank: int
    session_id: int
    date_time: str
    date_time_formatted: str
    employee: WarriorEmployeeBrief
    campaign: SessionTableCampaign
    status: str
    status_label: str
    session_duration_seconds: int
    session_duration_formatted: str
    call_attempts: int
    connected_calls: int
    paused_time_seconds: int
    paused_time_formatted: str
    pause_count: int
    pause_reason: Optional[str] = None


class SessionsPausesTable(BaseModel):
    items: List[SessionTableItem] = []
    pagination: WarriorPerformancePagination


class EmployeeFilterOption(BaseModel):
    id: int
    name: str


class SessionsPausesFilters(BaseModel):
    available_campaigns: List[FilterOptionItem] = []
    available_employees: List[EmployeeFilterOption] = []
    available_designations: List[DesignationFilterOption] = []
    available_statuses: List[StatusFilterOption] = []


class SessionsPausesReportResponse(BaseModel):
    range: Dict[str, Any]
    cards: SessionsPausesCards
    visualizations: SessionsPausesVisualizations
    table: SessionsPausesTable
    filters: SessionsPausesFilters
    items: List[SessionTableItem] = []
    pagination: Optional[WarriorPerformancePagination] = None


# ==========================================
# LEAD OUTCOMES REPORT SCHEMAS (TAB 4)
# ==========================================

class LeadOutcomeSlice(BaseModel):
    outcome_key: str
    outcome_label: str
    count: int
    percentage: float
    color: str


class LeadOutcomeDistribution(BaseModel):
    total_calls: int
    items: List[LeadOutcomeSlice] = []


class OutcomeTrendDayItem(BaseModel):
    date: str
    formatted_date: str
    connected: int = 0
    no_answer: int = 0
    busy: int = 0
    not_interested: int = 0


class CampaignOutcomeStackedItem(BaseModel):
    campaign_id: int
    campaign_name: str
    total_calls: int
    connected: int = 0
    no_answer: int = 0
    busy: int = 0
    not_interested: int = 0
    other: int = 0


class TopOutcomeItem(BaseModel):
    outcome_key: str
    outcome_label: str
    count: int
    color: str
    progress_pct: float


class TopCampaignConnectRateItem(BaseModel):
    rank: int
    campaign_id: int
    campaign_name: str
    call_attempts: int
    connected: int
    connect_percentage: float
    progress_pct: float


class LeadStatusSlice(BaseModel):
    status_key: str
    status_label: str
    count: int
    percentage: float
    color: str


class LeadStatusDistribution(BaseModel):
    total_leads: int
    items: List[LeadStatusSlice] = []


class LeadOutcomesVisualizations(BaseModel):
    lead_outcome_distribution: LeadOutcomeDistribution
    outcome_trend: List[OutcomeTrendDayItem] = []
    leads_outcome_by_campaign: List[CampaignOutcomeStackedItem] = []
    top_outcomes_by_count: List[TopOutcomeItem] = []
    top_campaigns_by_connect_rate: List[TopCampaignConnectRateItem] = []
    outcome_by_lead_status: LeadStatusDistribution


class LeadOutcomesCards(BaseModel):
    total_call_attempts: KPICardItem
    connected_calls: KPICardItem
    unsuccessful_calls: KPICardItem
    callbacks_scheduled: KPICardItem
    leads_pending: KPICardItem
    leads_converted: KPICardItem


class LeadOutcomeEmployeeBrief(BaseModel):
    id: int
    name: str
    initials: str
    avatar_color: str


class LeadOutcomeCampaignBrief(BaseModel):
    id: int
    name: str


class LeadOutcomeTableItem(BaseModel):
    rank: int
    call_log_id: int
    date_time: str
    date_time_formatted: str
    lead_name: str
    phone_number: str
    campaign: LeadOutcomeCampaignBrief
    employee: LeadOutcomeEmployeeBrief
    call_duration_seconds: int
    call_duration_formatted: str
    outcome: str
    outcome_key: str
    outcome_color: str
    lead_status: str
    lead_status_key: str
    lead_status_color: str


class LeadOutcomesTable(BaseModel):
    items: List[LeadOutcomeTableItem] = []
    pagination: WarriorPerformancePagination


class OutcomeFilterOption(BaseModel):
    key: str
    label: str


class LeadOutcomesFilters(BaseModel):
    available_campaigns: List[FilterOptionItem] = []
    available_employees: List[EmployeeFilterOption] = []
    available_designations: List[DesignationFilterOption] = []
    available_outcomes: List[OutcomeFilterOption] = []


class LeadOutcomesReportResponse(BaseModel):
    range: Dict[str, Any]
    cards: LeadOutcomesCards
    visualizations: LeadOutcomesVisualizations
    table: LeadOutcomesTable
    filters: LeadOutcomesFilters
    items: List[LeadOutcomeTableItem] = []
    pagination: Optional[WarriorPerformancePagination] = None




class MobileStatsTotals(BaseModel):
    total_calls: int
    outgoing: int
    incoming: int
    answered: int
    missed: int
    responded_calls: int = 0
    unresponded_calls: int = 0
    talk_time_seconds: int
    avg_duration_seconds: float


class MobileStatsSourceItem(BaseModel):
    calls: int
    answered: int
    talk_time_seconds: int


class MobileStatsByDayItem(BaseModel):
    date: str
    total_calls: int
    answered: int
    talk_time_seconds: int


class MobileStatsResponse(BaseModel):
    range: Dict[str, str]
    totals: MobileStatsTotals
    by_source: Dict[str, MobileStatsSourceItem]
    by_day: List[MobileStatsByDayItem]


# ==========================================
# /ME AGENT STATUS SCHEMA
# ==========================================

class AutodialerConfigDetail(BaseModel):
    call_gap_seconds: int
    session_duration_minutes: int
    auto_advance: bool
    max_retries: int
    retry_gap_minutes: int
    max_pauses_per_day: int
    auto_dial_delay_seconds: int = 5
    wrap_up_timeout_seconds: int = 30
    allow_manual_skip: bool = True
    calling_window_start: Optional[str] = None
    calling_window_end: Optional[str] = None
    early_start_minutes: int = 10
    heartbeat_interval_seconds: int = 20
    timezone: str


class AutodialerMeResponse(BaseModel):
    eligible: bool
    ineligible_code: Optional[str] = None
    permissions: UserPermissionsDetail
    config: AutodialerConfigDetail
    config_sources: Dict[str, str]
    pause_reasons: List[str]
    stop_reasons: List[str]
    server_time: ISTDateTime


# ==========================================
# CAMPAIGN CUSTOM FIELDS & DATA IMPORT SCHEMAS
# ==========================================

class CampaignFieldCreate(BaseModel):
    field_key: str = Field(..., description="Machine-safe unique identifier for field, e.g. 'budget_range'")
    label: str = Field(..., description="Human display label, e.g. 'What is your monthly budget?'")
    field_type: str = Field("text", pattern=r"^(text|number|date|select|boolean)$")
    is_required: bool = False
    is_visible_to_agent: bool = True
    display_order: int = 0
    options: Optional[List[str]] = None


class CampaignFieldResponse(BaseModel):
    id: int
    campaign_id: int
    field_key: str
    label: str
    field_type: str
    is_required: bool
    is_visible_to_agent: bool
    display_order: int
    options: Optional[List[str]] = None
    created_at: ISTDateTime

    model_config = ConfigDict(from_attributes=True)


class CampaignFieldsBulkUpdate(BaseModel):
    fields: List[CampaignFieldCreate]


class CampaignFieldTemplateResponse(BaseModel):
    id: int
    name: str
    category: Optional[str] = None
    fields_schema: List[Dict[str, Any]]
    created_at: ISTDateTime

    model_config = ConfigDict(from_attributes=True)


class CampaignFieldTemplateCreate(BaseModel):
    name: str
    category: Optional[str] = None
    fields_schema: List[CampaignFieldCreate]


class CopyFieldsRequest(BaseModel):
    source_campaign_id: Optional[int] = None
    template_id: Optional[int] = None


class CampaignFieldRecommendationItem(BaseModel):
    source_type: str = Field(..., pattern=r"^(campaign|template)$")
    id: int
    name: str
    category: Optional[str] = None
    fields_count: int
    fields: List[Dict[str, Any]]


class CampaignRecommendationsResponse(BaseModel):
    recommendations: List[CampaignFieldRecommendationItem]


class ExcelValidationColumnInfo(BaseModel):
    key: str
    label: str
    is_required: bool
    is_custom: bool


class ExcelRowError(BaseModel):
    row: int
    column: Optional[str] = None
    value: Optional[Any] = None
    reason: str


class ExcelValidationResponse(BaseModel):
    is_valid: bool
    total_rows: int
    valid_rows_count: int
    error_count: int
    missing_required_columns: List[str]
    unrecognized_columns: List[str]
    expected_columns: List[ExcelValidationColumnInfo]
    preview_rows: List[Dict[str, Any]]
    errors: List[ExcelRowError]


class ImportLeadsResponse(BaseModel):
    success: bool
    total_rows: int
    imported_count: int
    skipped_duplicates: int
    invalid_count: int
    invalid_rows: List[ExcelRowError]
    message: str




class LeadManualCallRequest(BaseModel):
    call_category: str = Field(default="connected", pattern=r"^(connected|not_connected|invalid|not_placed)$")
    call_sub_reason: Optional[str] = None
    duration_seconds: int = Field(0, ge=0)
    disposition: Optional[str] = None
    notes: Optional[str] = None
    callback_requested_at: Optional[ISTDateTime] = None
    stage_id: Optional[int] = None


class LeadManualCallResponse(BaseModel):
    success: bool = True
    lead_id: int
    attempt_count: int
    last_called_at: Optional[str] = None
    last_call_outcome: Optional[str] = None
    status: str
    stage_id: Optional[int] = None
    stage: Optional[Dict[str, Any]] = None
    disposition: Optional[str] = None
    disposition_notes: Optional[str] = None
    call_log_id: Optional[int] = None


# ==========================================
# AGENT GROUP SCHEMAS
# ==========================================

class AgentGroupMemberBrief(BaseModel):
    user_id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    designation: Optional[str] = None
    is_active: bool = True
    added_at: Optional[ISTDateTime] = None

    model_config = ConfigDict(from_attributes=True)


class AgentGroupCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255, description="Name of the agent group")
    description: Optional[str] = Field(None, max_length=1000, description="Optional description of the group")
    user_ids: List[int] = Field(..., min_length=1, description="List of agent user IDs to include in the group")


class AgentGroupUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = Field(None, max_length=1000)
    is_active: Optional[bool] = None
    user_ids: Optional[List[int]] = Field(None, min_length=1, description="Updated list of agent user IDs")


class AgentGroupBrief(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    is_active: bool = True
    member_count: int = 0
    created_by: int
    creator_name: Optional[str] = None
# PAUSE REASON SCHEMAS
# ==========================================

class PauseReasonCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="Display name for pause reason, e.g. 'Tea Break'")
    slug: Optional[str] = Field(None, description="Optional custom unique slug")
    description: Optional[str] = Field(None, description="Optional brief description")
    color_hex: Optional[str] = Field("#F59E0B", pattern=r"^#([A-Fa-f0-9]{6})$", description="Hex color code, e.g. '#F59E0B'")
    icon: Optional[str] = Field("coffee", description="Icon identifier, e.g. 'coffee', 'utensils', 'users'")
    order_index: Optional[int] = Field(0, description="Display ordering index")
    is_active: bool = Field(True, description="Whether this pause reason is active")
    requires_notes: bool = Field(False, description="Whether agent is required to provide notes")
    max_duration_minutes: Optional[int] = Field(None, ge=1, le=1440, description="Recommended max duration in minutes")


class PauseReasonUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = None
    color_hex: Optional[str] = Field(None, pattern=r"^#([A-Fa-f0-9]{6})$")
    icon: Optional[str] = None
    order_index: Optional[int] = None
    is_active: Optional[bool] = None
    requires_notes: Optional[bool] = None
    max_duration_minutes: Optional[int] = Field(None, ge=1, le=1440)


class PauseReasonResponse(BaseModel):
    id: int
    name: str
    slug: str
    description: Optional[str] = None
    color_hex: str
    icon: Optional[str] = None
    order_index: int
    is_active: bool
    requires_notes: bool
    max_duration_minutes: Optional[int] = None
    is_system: bool = False
    usage_count: int = 0
    created_at: ISTDateTime
    updated_at: ISTDateTime

    model_config = ConfigDict(from_attributes=True)


class AgentGroupResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    is_active: bool = True
    member_count: int
    members: List[AgentGroupMemberBrief]
    created_by: int
    creator_name: Optional[str] = None
class PauseReasonsListResponse(BaseModel):
    items: List[PauseReasonResponse]
    total_count: int
    active_count: int


class AppPauseReasonsResponse(BaseModel):
    pause_reasons: List[PauseReasonResponse]
    reason_names: List[str]


class PauseReasonReorderRequest(BaseModel):
    ordered_ids: List[int] = Field(..., description="List of pause reason IDs in the desired order")


# ==========================================
# PAUSE REASON SCHEMAS
# ==========================================

class PauseReasonCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="Display name for pause reason, e.g. 'Tea Break'")
    description: Optional[str] = Field(None, description="Optional brief description")
    color_hex: Optional[str] = Field("#F59E0B", pattern=r"^#([A-Fa-f0-9]{6})$", description="Hex color code, e.g. '#F59E0B'")
    icon: Optional[str] = Field("coffee", description="Icon identifier, e.g. 'coffee', 'utensils', 'users'")
    order_index: Optional[int] = Field(0, description="Display ordering index")
    is_active: bool = Field(True, description="Whether this pause reason is active")
    requires_notes: bool = Field(False, description="Whether agent is required to provide notes")
    max_duration_minutes: Optional[int] = Field(None, ge=1, le=1440, description="Recommended max duration in minutes")


class PauseReasonUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = None
    color_hex: Optional[str] = Field(None, pattern=r"^#([A-Fa-f0-9]{6})$")
    icon: Optional[str] = None
    order_index: Optional[int] = None
    is_active: Optional[bool] = None
    requires_notes: Optional[bool] = None
    max_duration_minutes: Optional[int] = Field(None, ge=1, le=1440)


class PauseReasonResponse(BaseModel):
    id: int
    name: str
    slug: str
    description: Optional[str] = None
    color_hex: str
    icon: Optional[str] = None
    order_index: int
    is_active: bool
    requires_notes: bool
    max_duration_minutes: Optional[int] = None
    is_system: bool = False
    usage_count: int = 0
    created_at: ISTDateTime
    updated_at: ISTDateTime

    model_config = ConfigDict(from_attributes=True)


class AgentGroupsListResponse(BaseModel):
    success: bool = True
    total: int
    data: List[AgentGroupBrief]


class AgentGroupSingleResponse(BaseModel):
    success: bool = True
    data: AgentGroupResponse


class AssignGroupToCampaignRequest(BaseModel):
    group_id: int = Field(..., description="ID of the Agent Group to assign to this campaign")
    reassign_existing_leads: bool = Field(
        False,
        description="If True, re-distributes existing assigned/pending leads among the group members via round-robin",
    )


class AssignGroupToCampaignResponse(BaseModel):
    success: bool = True
    campaign_id: int
    group_id: int
    group_name: str
    assigned_agents_count: int
    assigned_user_ids: List[int]
    leads_reassigned_count: int = 0
class PauseReasonsListResponse(BaseModel):
    items: List[PauseReasonResponse]
    total_count: int
    active_count: int


class AppPauseReasonsResponse(BaseModel):
    pause_reasons: List[PauseReasonResponse]
    reason_names: List[str]


class PauseReasonReorderRequest(BaseModel):
    ordered_ids: List[int] = Field(..., description="List of pause reason IDs in the desired order")


# ==========================================
# CAMPAIGN STAGE LEADS REASSIGNMENT SCHEMAS
# ==========================================

class ReassignTargetUserSummary(BaseModel):
    user_id: int
    full_name: str
    email: str
    leads_assigned_count: int


class CampaignReassignStageLeadsRequest(BaseModel):
    from_user_id: Optional[int] = Field(
        None,
        description="Current assigned user ID (e.g. absent user). If omitted, matches leads across all users or unassigned.",
    )
    to_user_id: Optional[int] = Field(
        None,
        description="Target employee ID to reassign leads to. Must be an assigned agent in this campaign.",
    )
    to_user_ids: Optional[List[int]] = Field(
        None,
        description="Multiple target employee IDs to distribute leads across (round-robin). Each user must be assigned to this campaign.",
    )
    stage_id: Optional[int] = Field(
        None,
        description="Source stage ID to filter leads from (e.g. 1 for 'Assigned' / 'New Ingested').",
    )
    stage_ids: Optional[List[int]] = Field(
        None,
        description="Optional list of multiple source stage IDs to filter leads from.",
    )
    target_stage_id: Optional[int] = Field(
        None,
        description="Optional target stage ID to transition the reassigned leads into (e.g. 3 for 'Busy - Retry'). If omitted, leads remain in their existing stages.",
    )
    to_stage_id: Optional[int] = Field(
        None,
        description="Alias for target_stage_id.",
    )
    target_status: Optional[str] = Field(
        None,
        description="Optional target lead status to set on reassigned leads.",
    )
    status: Optional[str] = Field(
        None,
        description="Optional filter by current lead status (e.g. 'assigned', 'retry_pending') or disposition (e.g. 'busy').",
    )
    lead_ids: Optional[List[int]] = Field(
        None,
        description="Optional explicit list of lead IDs to reassign.",
    )
    limit: Optional[int] = Field(
        None,
        ge=1,
        description="Optional max number of leads to reassign.",
    )
    release_reservations: bool = Field(
        True,
        description="Whether to clear any active dialer reservations so the new employee can immediately call the leads.",
    )


class ReassignedLeadBrief(BaseModel):
    id: int
    first_name: str
    last_name: Optional[str] = None
    phone: str
    assigned_user_id: int
    assigned_user_name: str
    stage_id: Optional[int] = None
    stage_name: Optional[str] = None


class CampaignReassignStageLeadsResponse(BaseModel):
    success: bool = True
    campaign_id: int
    campaign_name: str
    reassigned_count: int
    from_user_id: Optional[int] = None
    from_user_name: Optional[str] = None
    target_users: List[ReassignTargetUserSummary]
    target_stage_id: Optional[int] = None
    target_stage_name: Optional[str] = None
    stage_breakdown: Dict[str, int]
    reassigned_lead_ids: List[int] = Field(default_factory=list, description="List of IDs of all reassigned leads")
    reassigned_leads: List[ReassignedLeadBrief] = Field(default_factory=list, description="Details of each lead that was reassigned")
    message: str
