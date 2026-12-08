from datetime import datetime
from typing import Optional, List, Union, Dict, Any
from pydantic import BaseModel, ConfigDict, Field
from app.core.datetime_utils import ISTDateTime


MAX_DASHBOARD_DAYS = 92


# ==========================================
# SUMMARY SCHEMAS
# ==========================================

class DateRangeInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    from_date: str = Field(..., alias="from")
    to_date: str = Field(..., alias="to")
    previous_from: Optional[str] = None
    previous_to: Optional[str] = None
    days: int



class DashboardMetrics(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_calls: int
    answered_calls: int
    missed_calls: int
    responded_calls: int = 0
    unresponded_calls: int = 0
    talk_time_seconds: int
    avg_duration_seconds: int
    active_agents: int
    total_agents: int


class DeltaPct(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_calls: Optional[float] = None
    answered_calls: Optional[float] = None
    missed_calls: Optional[float] = None
    responded_calls: Optional[float] = None
    unresponded_calls: Optional[float] = None
    talk_time_seconds: Optional[float] = None
    avg_duration_seconds: Optional[float] = None
    active_agents: Optional[float] = None
    total_agents: Optional[float] = None


class RatesInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    answer_rate_pct: float
    missed_rate_pct: float
    response_rate_pct: float = 0.0
    active_agent_pct: float


class SummarySeries(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    dates: List[str]
    total_calls: List[int]
    answered_calls: List[int]
    missed_calls: List[int]
    responded_calls: List[int] = []
    unresponded_calls: List[int] = []
    talk_time_seconds: List[int]
    active_agents: List[int]


class SummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    range: DateRangeInfo
    totals: DashboardMetrics
    previous: DashboardMetrics
    delta_pct: DeltaPct
    rates: RatesInfo
    series: SummarySeries


# ==========================================
# TREND SCHEMAS
# ==========================================

class TrendPoint(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    start: str
    incoming: int
    outgoing: int


class TrendResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    bucket: str
    metric: str
    points: List[TrendPoint]


# ==========================================
# OUTCOMES SCHEMAS
# ==========================================

class OutcomesResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    call_filter: str
    total: int
    completed: int
    missed: int
    no_answer: int
    dropped: int
    failed: int


# ==========================================
# HOURLY SCHEMAS
# ==========================================

class HourlyPoint(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    hour: int
    incoming: Union[int, float]
    outgoing: Union[int, float]


class HourlyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    metric: str
    timezone: str
    points: List[HourlyPoint]


# ==========================================
# RATIO RECOVERY SCHEMAS
# ==========================================

class DirectionCounts(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    incoming: int
    outgoing: int
    total: int


class RecoveryCounts(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    missed_total: int
    recovered: int
    unrecovered: int
    window_hours: int


class RatioRecoveryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    direction: DirectionCounts
    recovery: RecoveryCounts


# ==========================================
# FILTERS SCHEMAS
# ==========================================

class DesignationFilterItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str


class ManagerFilterItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    designation_title: Optional[str] = None


class EmployeeFilterItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    designation_id: Optional[int] = None
    designation_title: Optional[str] = None
    reports_to_user_id: Optional[int] = None


class FiltersResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    designations: List[DesignationFilterItem]
    managers: List[ManagerFilterItem]
    employees: List[EmployeeFilterItem]


# ==========================================
# EMPLOYEE REGISTRY SCHEMAS
# ==========================================

class RegistryDateRange(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    from_date: str = Field(..., alias="from")
    to_date: str = Field(..., alias="to")
    days: int


class EmployeeRegistryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    role: str
    status: str
    designation_id: Optional[int] = None
    designation_title: Optional[str] = None
    reports_to_user_id: Optional[int] = None
    manager_name: Optional[str] = None

    # Call metrics
    total_calls: int
    answered_calls: int
    missed_calls: int
    responded_calls: int = 0
    unresponded_calls: int = 0
    incoming_calls: int
    outgoing_calls: int
    internal_incoming_calls: int = 0
    internal_outgoing_calls: int = 0
    total_talk_time_seconds: int
    avg_duration_seconds: int
    answer_rate_pct: float


class EmployeeRegistryPagination(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_records: int
    page: int
    page_size: int
    total_pages: int


class EmployeeRegistrySummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_employees: int
    total_calls: int
    answered_calls: int
    missed_calls: int
    responded_calls: int = 0
    unresponded_calls: int = 0
    total_talk_time_seconds: int
    internal_incoming_calls: int = 0
    internal_outgoing_calls: int = 0


class EmployeeRegistryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    range: RegistryDateRange
    summary: EmployeeRegistrySummary
    pagination: EmployeeRegistryPagination
    items: List[EmployeeRegistryItem]


# ==========================================
# AUTODIALER ANALYTICS SCHEMAS
# ==========================================

class AutodialerCards(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_calls: int = 0
    connected_calls: int = 0
    unsuccessful_calls: int = 0
    active_dialer_users: int = 0
    total_dialing_time_seconds: int = 0
    total_paused_time_seconds: int = 0
    connect_rate_pct: float = 0.0
    total_talk_time_seconds: int = 0
    avg_talk_time_seconds: int = 0
    positive_dispositions: int = 0
    conversion_rate_pct: float = 0.0
    leads_total: int = 0
    leads_completed: int = 0
    leads_retry_pending: int = 0
    total_calls_delta_pct: Optional[float] = None
    connected_calls_delta_pct: Optional[float] = None
    unsuccessful_calls_delta_pct: Optional[float] = None
    active_users_delta_pct: Optional[float] = None
    dialing_time_delta_pct: Optional[float] = None
    paused_time_delta_pct: Optional[float] = None


class AutodialerDailyTrendPoint(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    date: str
    total_calls: int = 0
    connected: int = 0
    not_connected: int = 0
    connect_rate_pct: float = 0.0


class AutodialerDispositionBreakdown(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    disposition: str
    label: str
    count: int = 0
    percentage: float = 0.0


class AutodialerTelecomReasonBreakdown(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    reason: str
    label: str
    count: int = 0
    percentage: float = 0.0


class AutodialerHourlyPoint(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    hour: str
    total_calls: int = 0
    connected: int = 0
    connect_rate_pct: float = 0.0


class AutodialerGraphs(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    daily_trend: List[AutodialerDailyTrendPoint] = []
    dispositions_breakdown: List[AutodialerDispositionBreakdown] = []
    telecom_drop_reasons: List[AutodialerTelecomReasonBreakdown] = []
    best_time_to_call: List[AutodialerHourlyPoint] = []


class AutodialerCampaignOption(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    status: str


class AutodialerAnalyticsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    range: DateRangeInfo
    cards: AutodialerCards
    graphs: AutodialerGraphs
    available_campaigns: List[AutodialerCampaignOption] = []
    agents: List["AutodialerAgentPerformanceItem"] = []
    top_campaigns: List[Dict[str, Any]] = []
    top_warriors: List[Dict[str, Any]] = []
    recent_sessions: List[Dict[str, Any]] = []


# ==========================================
# AGENT AUTODIALING PERFORMANCE REPORT SCHEMAS
# ==========================================

class AutodialerAgentPerformanceItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    role: str
    designation_id: Optional[int] = None
    designation_title: Optional[str] = None
    reports_to_user_id: Optional[int] = None
    manager_name: Optional[str] = None

    assigned_leads: int = 0
    pending_leads: int = 0
    retry_leads: int = 0
    completed_leads: int = 0
    disposed_pct: float = 0.0

    placed_calls: int = 0
    connected_calls: int = 0
    connect_rate_pct: float = 0.0
    total_talk_time_seconds: int = 0
    avg_talk_time_seconds: int = 0

    converted_calls: int = 0
    conversion_rate_pct: float = 0.0
    interested_calls: int = 0
    callback_calls: int = 0

    session_status: Optional[str] = None
    last_heartbeat_at: Optional[ISTDateTime] = None
    total_sessions_count: int = 0
    total_paused_seconds: int = 0


class AutodialerAgentReportSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_agents: int = 0
    total_assigned_leads: int = 0
    total_placed_calls: int = 0
    total_connected_calls: int = 0
    total_talk_time_seconds: int = 0
    total_converted_calls: int = 0
    overall_connect_rate_pct: float = 0.0
    overall_conversion_rate_pct: float = 0.0


class AutodialerAgentReportPagination(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_records: int
    page: int
    page_size: int
    total_pages: int


class AutodialerAgentReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    range: DateRangeInfo
    summary: AutodialerAgentReportSummary
    pagination: AutodialerAgentReportPagination
    items: List[AutodialerAgentPerformanceItem]


# ==========================================
# DASHBOARD DRILLDOWN SCHEMAS
# ==========================================

class DrilldownEmployeeBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    designation_title: Optional[str] = None


class DrilldownLeadBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str


class DrilldownCampaignBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str


class DrilldownColleagueBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: Optional[int] = None
    full_name: str
    designation_title: Optional[str] = None
    phone_type: Optional[str] = None


class DrilldownOutcomeInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    key: str
    label: str
    group: str


class DashboardCallItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    system_call_id: Optional[str] = None
    call_timestamp: ISTDateTime
    employee: DrilldownEmployeeBrief
    phone_number: str
    lead: Optional[DrilldownLeadBrief] = None
    colleague: Optional[DrilldownColleagueBrief] = None
    is_internal: bool = False
    contact_type: str = "unknown"
    campaign: Optional[DrilldownCampaignBrief] = None
    direction: str
    status: str
    duration_seconds: int
    outcome: DrilldownOutcomeInfo
    disposition: Optional[str] = None
    notes: Optional[str] = None
    disposition_pending: bool = False
    not_connected_reason: Optional[str] = None
    call_source: str = "manual"
    has_recording: bool = False
    responded: Optional[bool] = None


class DashboardCallSummaryCounts(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_calls: int = 0
    answered_calls: int = 0
    missed_calls: int = 0
    responded_calls: int = 0
    unresponded_calls: int = 0
    talk_time_seconds: int = 0
    active_agents: int = 0


class DashboardCallDrilldownResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
    category: str
    range: DateRangeInfo
    items: List[DashboardCallItem]
    total_count: int
    page: int
    page_size: int
    total_pages: int
    summary: DashboardCallSummaryCounts


class ActiveAgentItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    role: str
    status: str
    designation_id: Optional[int] = None
    designation_title: Optional[str] = None
    manager_name: Optional[str] = None
    is_active: bool
    total_calls: int
    answered_calls: int
    missed_calls: int
    responded_calls: int = 0
    unresponded_calls: int = 0
    incoming_calls: int
    outgoing_calls: int
    talk_time_seconds: int
    avg_duration_seconds: int
    answer_rate_pct: float
    last_call_at: Optional[ISTDateTime] = None


class ActiveAgentsDrilldownSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    active_agents: int
    total_agents: int
    activity_rate_pct: float
    total_calls: int = 0
    answered_calls: int = 0
    missed_calls: int = 0
    talk_time_seconds: int = 0


class ActiveAgentsPagination(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_records: int
    page: int
    page_size: int
    total_pages: int


class ActiveAgentsDrilldownResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
    range: DateRangeInfo
    items: List[ActiveAgentItem]
    pagination: ActiveAgentsPagination
    summary: ActiveAgentsDrilldownSummary


# ==========================================
# AUTODIALER DRILLDOWN SCHEMAS
# ==========================================

class AutodialerCallItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    system_call_id: Optional[str] = None
    call_timestamp: ISTDateTime
    campaign_id: Optional[int] = None
    campaign_name: Optional[str] = None
    user_id: int
    user_name: str
    designation_title: Optional[str] = None
    lead_id: Optional[int] = None
    lead_name: Optional[str] = None
    lead_phone: str
    call_category: str
    call_sub_reason: Optional[str] = None
    disposition: Optional[str] = None
    notes: Optional[str] = None
    duration_seconds: int = 0
    callback_requested_at: Optional[ISTDateTime] = None


class AutodialerCallDrilldownSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_call_attempts: int = 0
    connected_calls: int = 0
    unsuccessful_calls: int = 0
    callbacks_scheduled: int = 0
    connect_rate_pct: float = 0.0


class AutodialerCallDrilldownResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
    category: str
    range: DateRangeInfo
    items: List[AutodialerCallItem]
    total_count: int
    page: int
    page_size: int
    total_pages: int
    summary: AutodialerCallDrilldownSummary


class AutodialerWarriorDrilldownItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    user_id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    designation: Optional[str] = None
    role: str
    is_active: bool
    total_sessions: int = 0
    total_attempts: int = 0
    connected_calls: int = 0
    unsuccessful_calls: int = 0
    connect_rate_pct: float = 0.0
    total_dialing_time_seconds: int = 0
    total_dialing_time_formatted: str = "0m"
    total_paused_time_seconds: int = 0
    total_paused_time_formatted: str = "0m"
    last_activity_at: Optional[ISTDateTime] = None


class AutodialerWarriorDrilldownSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    active_warriors: int = 0
    total_warriors: int = 0
    activity_rate_pct: float = 0.0
    total_call_attempts: int = 0
    connected_calls: int = 0
    unsuccessful_calls: int = 0
    total_paused_time_formatted: str = "0m"


class AutodialerWarriorDrilldownResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
    range: DateRangeInfo
    items: List[AutodialerWarriorDrilldownItem]
    pagination: ActiveAgentsPagination
    summary: AutodialerWarriorDrilldownSummary


class AutodialerUserLeadPipelineItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    user_id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    designation: Optional[str] = None
    role: str
    total_assigned_leads: int = 0
    pending_leads: int = 0
    retry_pending_leads: int = 0
    converted_leads: int = 0
    conversion_rate_pct: float = 0.0
    last_dialed_at: Optional[ISTDateTime] = None


class AutodialerLeadsDrilldownSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_leads_in_pipeline: int = 0
    total_leads_pending: int = 0
    total_leads_converted: int = 0
    overall_conversion_rate_pct: float = 0.0
    total_agents: int = 0


class AutodialerLeadsDrilldownResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
    category: str
    range: DateRangeInfo
    items: List[AutodialerUserLeadPipelineItem]
    pagination: ActiveAgentsPagination
    summary: AutodialerLeadsDrilldownSummary





