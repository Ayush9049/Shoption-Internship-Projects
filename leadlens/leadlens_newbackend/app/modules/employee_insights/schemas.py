from typing import Optional, List, Dict, Any, Union
from pydantic import BaseModel, ConfigDict, Field
from app.core.datetime_utils import ISTDateTime


# ==============================================================================
# COMMON & BRIEF SCHEMAS
# ==============================================================================

class DesignationBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str


class PlanBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str


class ManagerBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    designation_title: Optional[str] = None


class CallTrackingInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    enabled: bool
    reason: Optional[str] = None


class EmployeeBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str


class InsightsRangeInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
    preset: str
    from_date: str = Field(..., alias="from")
    to_date: str = Field(..., alias="to")
    days: int
    previous_from: str
    previous_to: str
    timezone: str = "Asia/Kolkata"


# ==============================================================================
# ROUTE 1: EMPLOYEE DIRECTORY SCHEMAS
# ==============================================================================

class EmployeeDirectorySummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_employees: int
    new_last_30_days: int
    active_users: int
    call_tracking_enabled: int
    designations_in_use: int


class EmployeeListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    system_id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    designation: Optional[DesignationBrief] = None
    plan: Optional[PlanBrief] = None
    reporting_manager: Optional[ManagerBrief] = None
    call_tracking: CallTrackingInfo
    status: str
    created_at: ISTDateTime


class EmployeeDirectoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    summary: EmployeeDirectorySummary
    items: List[EmployeeListItem]
    page: int
    page_size: int
    total_count: int
    total_pages: int


# ==============================================================================
# ROUTE 3: EMPLOYEE DETAILS SCHEMAS
# ==============================================================================

class EmployeeDetailsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    system_id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    company_phone: Optional[str] = None
    personal_phone: Optional[str] = None
    role: Optional[str] = None
    master_duration_hours: Optional[float] = 0.0
    password_changed_at: Optional[ISTDateTime] = None
    must_change_password: bool = False
    status: str
    created_at: ISTDateTime
    designation: Optional[DesignationBrief] = None
    plan: Optional[PlanBrief] = None
    reporting_manager: Optional[ManagerBrief] = None
    direct_reports_count: int
    call_tracking: CallTrackingInfo
    last_call_at: Optional[ISTDateTime] = None


# ==============================================================================
# ROUTE 4: OVERVIEW SCHEMAS
# ==============================================================================

class KPIData(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_calls: int
    answered_calls: int
    missed_calls: int
    talk_time_seconds: int
    avg_talk_seconds: int
    answer_rate_pct: float
    missed_rate_pct: float


class KPIDeltaData(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_calls: Optional[float] = None
    answered_calls: Optional[float] = None
    missed_calls: Optional[float] = None
    talk_time_seconds: Optional[float] = None
    avg_talk_seconds: Optional[float] = None
    answer_rate_pct: Optional[float] = None
    missed_rate_pct: Optional[float] = None


class KPIsResponse(KPIData):
    model_config = ConfigDict(from_attributes=True)
    previous: KPIData
    delta_pct: KPIDeltaData


class TrendPointOverview(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    start: str
    total: int
    answered: int
    missed: int
    talk_time_seconds: int


class TrendOverviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    bucket: str  # "day" | "week"
    points: List[TrendPointOverview]


class CountPct(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    count: int
    pct: float


class TypeDistribution(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total: int
    outgoing: CountPct
    incoming: CountPct
    missed: CountPct


class StatusBreakdownItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    key: str  # "answered" | "missed" | "not_responded" | "dropped" | "failed"
    count: int
    pct: float


class NotConnectedReasons(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    busy: int
    switched_off: int
    not_answered: int
    unknown: int


class TopNumberItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    phone_number: str
    contact_name: Optional[str] = None
    calls: int
    answered: int
    last_call_at: Optional[ISTDateTime] = None


class RecentMissedItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    phone_number: str
    contact_name: Optional[str] = None
    call_timestamp: ISTDateTime
    responded: bool


class RecentMissedResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_missed: int
    unresponded: int
    items: List[RecentMissedItem]


class TalkTimeExtrema(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    seconds: int
    call_log_id: int
    call_timestamp: ISTDateTime
    phone_number: str


class TalkTimeSection(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_seconds: int
    avg_seconds: int
    previous_avg_seconds: int
    delta_pct: Optional[float] = None
    longest: Optional[TalkTimeExtrema] = None
    shortest: Optional[TalkTimeExtrema] = None


class EmployeeOverviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    range: InsightsRangeInfo
    kpis: KPIsResponse
    trend: TrendOverviewResponse
    type_distribution: TypeDistribution
    status_breakdown: List[StatusBreakdownItem]
    reasons: NotConnectedReasons
    top_numbers: List[TopNumberItem]
    recent_missed: RecentMissedResponse
    talk_time: TalkTimeSection


# ==============================================================================
# ROUTE 5: PERFORMANCE SCHEMAS
# ==============================================================================

class TrendPointPerformance(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    start: str
    total: int
    answered: int
    missed: int


class TrendPerformanceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    interval: str  # "day" | "week"
    points: List[TrendPointPerformance]


class CallTypePerformanceItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    type: str  # "outgoing" | "incoming"
    total: int
    answered: int
    unanswered: int
    answer_rate_pct: float
    avg_talk_seconds: int


class RecentDayPerformanceItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    date: str
    total: int
    answered: int
    missed: int
    avg_talk_seconds: int


class EmployeePerformanceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    range: InsightsRangeInfo
    kpis: KPIsResponse
    trend: TrendPerformanceResponse
    by_call_type: List[CallTypePerformanceItem]
    recent_days: List[RecentDayPerformanceItem]


# ==============================================================================
# ROUTE 6 & 7: CALL LOGS SCHEMAS
# ==============================================================================

class CallLogItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    call_timestamp: ISTDateTime
    phone_number: str
    contact_name: Optional[str] = None
    direction: str
    status: str
    duration_seconds: int
    call_source: Optional[str] = None
    not_connected_reason: Optional[str] = None
    notes: Optional[str] = None
    disposition: Optional[str] = None
    has_recording: bool
    responded: Optional[bool] = None


class CallLogSummaryPct(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    answered: float
    missed: float
    dropped: float
    not_responded: float
    failed: float
    responded: float = 0.0
    unresponded: float = 0.0


class CallLogSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total: int
    answered: int
    missed: int
    dropped: int
    not_responded: int
    failed: int
    responded_calls: int = 0
    unresponded_calls: int = 0
    pct_of_total: CallLogSummaryPct


class EmployeeCallLogsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    range: InsightsRangeInfo
    summary: Optional[CallLogSummary] = None
    items: List[CallLogItem]
    page: int
    page_size: int
    total_count: int
    total_pages: int


# ==============================================================================
# ROUTE 8: RECORDING SCHEMA
# ==============================================================================

class RecordingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    call_log_id: int
    url: str
    expires_at: ISTDateTime
    content_type: str
    duration_seconds: int
    employee: EmployeeBrief
