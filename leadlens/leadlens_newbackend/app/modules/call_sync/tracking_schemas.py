from datetime import date, datetime
from typing import List, Optional, Literal, Dict, Any
from pydantic import BaseModel, ConfigDict, Field
from app.core.datetime_utils import ISTDateTime


class TrackingRangeInfo(BaseModel):
    preset: str
    from_: Optional[str] = Field(None, alias="from")
    to: Optional[str] = None
    timezone: str = "Asia/Kolkata"

    model_config = ConfigDict(populate_by_name=True)


class TrackingTotals(BaseModel):
    total_logs: int
    incoming: int
    outgoing: int
    answered: int
    missed: int
    incoming_answered: int
    outgoing_answered: int
    talk_time_seconds: int
    responded_calls: int = 0
    unresponded_calls: int = 0


class TrackingCounts(BaseModel):
    all: int
    missed: int
    responded: int = 0
    unresponded: int


class TrackingWeeklyDay(BaseModel):
    date: str
    weekday: Literal["sun", "mon", "tue", "wed", "thu", "fri", "sat"]
    calls: int
    talk_time_seconds: int


class TrackingWeeklyTrend(BaseModel):
    week_start: str
    week_end: str
    days: List[TrackingWeeklyDay]


class TrackingSyncInfo(BaseModel):
    last_synced_at: Optional[ISTDateTime] = None
    last_call_at: Optional[ISTDateTime] = None


class TrackingSummaryResponse(BaseModel):
    range: TrackingRangeInfo
    totals: TrackingTotals
    counts: TrackingCounts
    weekly_trend: TrackingWeeklyTrend
    sync: TrackingSyncInfo
    server_time: ISTDateTime


class TrackingCallLogItem(BaseModel):
    id: int
    system_call_id: str
    phone_number: str
    direction: str
    status: str
    duration_seconds: int
    call_timestamp: ISTDateTime
    call_source: str = "manual"
    call_time_source: str = "client_naive"
    not_connected_reason: Optional[str] = None
    has_recording: bool
    recording_url: Optional[str] = None
    responded: Optional[bool] = None
    contact_type: str = "unknown"
    colleague_name: Optional[str] = None
    colleague_designation: Optional[str] = None
    phone_type: Optional[str] = None
    lead_name: Optional[str] = None
    campaign_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class TrackingCallLogsResponse(BaseModel):
    items: List[TrackingCallLogItem]
    next_cursor: Optional[str] = None
