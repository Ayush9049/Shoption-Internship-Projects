from datetime import datetime
from typing import Literal, Optional, List
from pydantic import BaseModel, ConfigDict
from app.core.datetime_utils import ISTDateTime


class CallSyncEventData(BaseModel):
    system_call_id: str
    phone_number: str
    call_type: Literal["incoming", "outgoing"]
    call_status: Literal["Success", "UnAnswered"]
    call_sub_type: str
    duration_seconds: int
    call_timestamp: datetime
    call_timestamp_epoch_ms: Optional[int] = None
    call_source: Optional[str] = "manual"
    campaign_id: Optional[int] = None
    lead_id: Optional[int] = None
    dialer_session_id: Optional[int] = None
    not_connected_reason: Optional[str] = None
    ring_seconds: Optional[int] = None
    outcome_confidence: Optional[str] = None

    model_config = ConfigDict(extra="ignore")


class CallSyncEventPayload(BaseModel):
    event_type: Literal["call.synced"]
    event_timestamp: datetime
    data: CallSyncEventData

    model_config = ConfigDict(extra="ignore")


class CallSyncResponse(BaseModel):
    synced: bool
    already_existed: bool
    corrected: bool = False
    system_call_id: Optional[str] = None
    call_log_id: Optional[int] = None
    error: Optional[str] = None


class BatchCallSyncResponse(BaseModel):
    synced_count: int
    already_existed_count: int
    failed_count: int
    corrected_count: int = 0
    results: List[CallSyncResponse]


class CallLogItemResponse(BaseModel):
    id: int
    user_id: int
    system_call_id: str
    phone_number: str
    direction: str
    status: str
    duration_seconds: int
    call_timestamp: ISTDateTime
    recording_url: Optional[str] = None
    call_source: str = "manual"
    call_time_source: str = "client_naive"
    not_connected_reason: Optional[str] = None
    campaign_id: Optional[int] = None
    lead_id: Optional[int] = None
    synced_at: ISTDateTime
    contact_type: str = "unknown"  # "colleague" | "lead" | "unknown"
    colleague_name: Optional[str] = None
    colleague_designation: Optional[str] = None
    phone_type: Optional[str] = None  # "company" | "personal"
    lead_name: Optional[str] = None
    campaign_name: Optional[str] = None
    responded: Optional[bool] = None

    model_config = ConfigDict(from_attributes=True)

class DirectUploadUrlRequest(BaseModel):
    system_call_id: str
    filename: Optional[str] = "recording.m4a"
    content_type: Optional[str] = "audio/mp4"

    model_config = ConfigDict(extra="ignore")


class DirectUploadUrlResponse(BaseModel):
    status: str = "success"
    upload_url: str
    file_url: str
    system_call_id: str


class DirectUploadCompleteRequest(BaseModel):
    system_call_id: str
    file_url: str
    recording_id: Optional[str] = None

    model_config = ConfigDict(extra="ignore")


class DirectUploadCompleteResponse(BaseModel):
    status: str = "success"
    message: str = "Call recording linked successfully"
    system_call_id: str
    file_url: str


class ManualCallOutcomeRequest(BaseModel):
    phone_number: str
    call_category: str
    call_sub_reason: Optional[str] = None
    duration_seconds: int = 0
    disposition: Optional[str] = None
    notes: Optional[str] = None
    callback_requested_at: Optional[datetime] = None
    stage_id: Optional[int] = None
    call_source: Optional[str] = "manual"

class CallSyncScheduleSettingsResponse(BaseModel):
    is_auto_sync_enabled: bool = True
    start_time: str = "09:30"
    end_time: str = "19:00"
    interval_minutes: int = 15
    working_days: List[str] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class CallSyncScheduleSettingsUpdateRequest(BaseModel):
    is_auto_sync_enabled: Optional[bool] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    interval_minutes: Optional[int] = None
    working_days: Optional[List[str]] = None


    model_config = ConfigDict(extra="ignore")


class ManualCallOutcomeResponse(BaseModel):
    success: bool
    message: str
    call_log_id: Optional[int] = None
    disposition: Optional[str] = None
    notes: Optional[str] = None

class BatchRecordingUploadResult(BaseModel):
    system_call_id: str
    status: Literal["success", "failed"]
    file_url: Optional[str] = None
    call_log_id: Optional[int] = None
    error: Optional[str] = None

    model_config = ConfigDict(extra="ignore")

