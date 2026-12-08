from typing import Optional, List, Dict, Any
from pydantic import BaseModel, ConfigDict, Field
from app.core.datetime_utils import ISTDateTime


# ==============================================================================
# ROUTE 1: FILTERS SCHEMAS
# ==============================================================================

class CampaignFilterOption(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str


class EmployeeFilterOption(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    designation_title: Optional[str] = None


class KeyLabelOption(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    key: str
    label: str


class CallLogFiltersResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    campaigns: List[CampaignFilterOption]
    employees: List[EmployeeFilterOption]
    result_options: List[KeyLabelOption]
    disposition_options: List[KeyLabelOption]


# ==============================================================================
# ROUTE 2: CALL LOGS LIST & SUMMARY SCHEMAS
# ==============================================================================

class CallingRangeInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
    preset: str
    from_date: str = Field(..., alias="from")
    to_date: str = Field(..., alias="to")
    days: int
    previous_from: str
    previous_to: str
    timezone: str = "Asia/Kolkata"


class SummaryTotals(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_calls: int
    connected_calls: int
    missed_calls: int
    responded_calls: int = 0
    unresponded_calls: int = 0
    talk_time_seconds: int
    active_agents: int
    total_agents: int


class SummaryDeltas(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_calls: Optional[float] = None
    connected_calls: Optional[float] = None
    missed_calls: Optional[float] = None
    responded_calls: Optional[float] = None
    unresponded_calls: Optional[float] = None
    talk_time_seconds: Optional[float] = None
    active_agents: Optional[float] = None
    total_agents: Optional[float] = None


class CallLogSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    totals: SummaryTotals
    previous: SummaryTotals
    delta_pct: SummaryDeltas


class CallLogCampaignBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str


class CallLogLeadBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: Optional[int] = None
    name: Optional[str] = None


class CallLogColleagueBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    designation_title: Optional[str] = None
    phone_type: Optional[str] = None  # "company" | "personal"


class CallLogEmployeeBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    designation_title: Optional[str] = None


class OutcomeInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    key: str
    label: str
    group: str  # "disposition" | "result"


class CallLogItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    system_call_id: Optional[str] = None
    call_timestamp: ISTDateTime
    employee: CallLogEmployeeBrief
    phone_number: str
    lead: Optional[CallLogLeadBrief] = None
    campaign: Optional[CallLogCampaignBrief] = None
    direction: str  # "incoming" | "outgoing"
    status: str
    duration_seconds: int
    outcome: OutcomeInfo
    disposition: Optional[str] = None
    notes: Optional[str] = None
    disposition_pending: bool = False
    not_connected_reason: Optional[str] = None
    call_source: str  # "manual" | "auto_dialer"
    has_recording: bool
    colleague: Optional[CallLogColleagueBrief] = None
    is_internal: bool = False
    contact_type: str = "unknown"  # "colleague" | "lead" | "unknown"
    responded: Optional[bool] = None


class CallLogCapabilities(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    can_play_recordings: bool
    can_analyze: bool
    can_export: bool


class CallLogsPageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    range: Optional[CallingRangeInfo] = None
    summary: Optional[CallLogSummary] = None
    items: List[CallLogItem]
    page: int
    page_size: int
    total_count: int
    total_pages: int
    capabilities: CallLogCapabilities


# ==============================================================================
# ROUTE 4: BULK RECORDING LINKS SCHEMAS
# ==============================================================================

class RecordingLinkItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    call_log_id: int
    url: str
    expires_at: ISTDateTime
    filename: str
    content_type: str


class RecordingSkippedItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    call_log_id: int
    reason: str  # "not_found" | "out_of_scope" | "no_recording"


class BulkRecordingLinksResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    items: List[RecordingLinkItem]
    skipped: List[RecordingSkippedItem]


# ==============================================================================
# ROUTE 5: ANALYSIS TICKET SCHEMAS
# ==============================================================================

class AnalysisTicketResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    call_log_id: int
    url: str
    url_expires_at: ISTDateTime
    ticket: Optional[str] = None
    ticket_expires_at: Optional[ISTDateTime] = None
    language: str
    decoding: str
    duration_seconds: int
    content_type: str
