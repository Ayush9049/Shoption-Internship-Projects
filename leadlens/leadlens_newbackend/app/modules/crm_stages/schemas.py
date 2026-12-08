from datetime import datetime
import re
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, field_validator, model_validator
from app.core.datetime_utils import ISTDateTime
from app.modules.autodialer.models import StageTriggerEvent, StageBehavior


class StageTriggerInfo(BaseModel):
    trigger_event: StageTriggerEvent
    category: str
    display_name: str
    description: str


class StageTriggersListResponse(BaseModel):
    success: bool = True
    data: List[StageTriggerInfo]


class LeadStageBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="Display name of the stage / bucket")
    color_hex: str = Field("#3B82F6", description="Hex color code for badge / column header")
    color: Optional[str] = Field(None, description="Hex color code alias")
    order_index: int = Field(0, ge=0, description="Sort order index for Kanban columns")
    sort_order: int = Field(0, ge=0, description="Sort order index")
    behavior: StageBehavior = Field(StageBehavior.NONE, description="Stage behavior: none, followup, stop_dialing, do_not_call")
    requires_remark: bool = Field(False, description="Whether entering this stage requires an explanatory remark")
    is_active: bool = Field(True, description="Whether this stage is active")
    is_default: bool = Field(False, description="Whether newly ingested leads land here by default")
    trigger_event: StageTriggerEvent = Field(
        StageTriggerEvent.NONE, description="System trigger that automatically moves leads into this stage"
    )

    @model_validator(mode="before")
    @classmethod
    def sync_aliases(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "color" in data and ("color_hex" not in data or not data.get("color_hex")):
                data["color_hex"] = data["color"]
            elif "color_hex" in data and ("color" not in data or not data.get("color")):
                data["color"] = data["color_hex"]
            if "sort_order" in data and ("order_index" not in data or data.get("order_index") == 0):
                data["order_index"] = data["sort_order"]
            elif "order_index" in data and ("sort_order" not in data or data.get("sort_order") == 0):
                data["sort_order"] = data["order_index"]
        return data

    @field_validator("name")
    @classmethod
    def validate_name_not_blank(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Stage name cannot be empty or whitespace only.")
        return cleaned

    @field_validator("color_hex")
    @classmethod
    def validate_hex(cls, v: str) -> str:
        clean = v.strip().upper()
        if not re.match(r"^#[0-9A-F]{6}$", clean):
            return "#3B82F6"
        return clean


class LeadStageCreate(LeadStageBase):
    pass


class LeadStageUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    color_hex: Optional[str] = None
    color: Optional[str] = None
    order_index: Optional[int] = Field(None, ge=0)
    sort_order: Optional[int] = Field(None, ge=0)
    behavior: Optional[StageBehavior] = None
    requires_remark: Optional[bool] = None
    is_active: Optional[bool] = None
    is_default: Optional[bool] = None
    trigger_event: Optional[StageTriggerEvent] = None

    @model_validator(mode="before")
    @classmethod
    def sync_aliases(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "color" in data and ("color_hex" not in data or not data.get("color_hex")):
                data["color_hex"] = data["color"]
            elif "color_hex" in data and ("color" not in data or not data.get("color")):
                data["color"] = data["color_hex"]
            if "sort_order" in data and ("order_index" not in data or data.get("order_index") is None):
                data["order_index"] = data["sort_order"]
            elif "order_index" in data and ("sort_order" not in data or data.get("sort_order") is None):
                data["sort_order"] = data["order_index"]
        return data

    @field_validator("name")
    @classmethod
    def validate_name_not_blank(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            cleaned = v.strip()
            if not cleaned:
                raise ValueError("Stage name cannot be blank.")
            return cleaned
        return v

    @field_validator("color_hex")
    @classmethod
    def validate_hex(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            clean = v.strip().upper()
            if not re.match(r"^#[0-9A-F]{6}$", clean):
                return "#3B82F6"
            return clean
        return v


class LeadStageResponse(LeadStageBase):
    id: int
    slug: str
    is_system: bool
    created_by: Optional[int] = None
    lead_count: int = 0
    created_at: ISTDateTime
    updated_at: ISTDateTime

    model_config = {"from_attributes": True}


class LeadStagesListResponse(BaseModel):
    success: bool = True
    data: List[LeadStageResponse]


class LeadStageSingleResponse(BaseModel):
    success: bool = True
    data: LeadStageResponse


class LeadStageTransitionRequest(BaseModel):
    stage_id: int = Field(..., description="Destination stage ID")
    notes: Optional[str] = Field(None, description="Optional transition note or audit remark")
    remark: Optional[str] = Field(None, description="Explanatory transition remark")
    callback_at: Optional[datetime] = Field(None, description="Scheduled callback time for followup behavior")


class LeadStageTransitionResponse(BaseModel):
    success: bool = True
    lead_id: int
    previous_stage_id: Optional[int]
    new_stage_id: int
    new_stage_name: str
    behavior: str = "none"
    callback_at: Optional[ISTDateTime] = None
    message: str = "Lead moved to new stage successfully"


class KanbanLeadItem(BaseModel):
    id: int
    campaign_id: Optional[int]
    first_name: str
    last_name: Optional[str]
    phone: str
    email: Optional[str]
    status: str
    stage_id: Optional[int]
    assigned_user_id: Optional[int]
    attempt_count: int
    last_called_at: Optional[ISTDateTime] = None
    last_call_outcome: Optional[str]
    disposition: Optional[str]

    model_config = {"from_attributes": True}


class KanbanColumn(BaseModel):
    stage: LeadStageResponse
    leads: List[KanbanLeadItem]
    total_leads: int


class DynamicLeadKanbanResponse(BaseModel):
    success: bool = True
    columns: List[KanbanColumn]
    total_leads: int


# ==========================================
# TAG SCHEMAS
# ==========================================

class LeadTagBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    color: str = Field("#64748B", max_length=7)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        c = v.strip()
        if not c:
            raise ValueError("Tag name cannot be empty")
        return c


class LeadTagCreate(LeadTagBase):
    pass


class LeadTagResponse(LeadTagBase):
    id: int
    is_archived: bool
    created_by: Optional[int] = None
    created_at: ISTDateTime
    lead_count: int = 0

    model_config = {"from_attributes": True}


class LeadTagsListResponse(BaseModel):
    success: bool = True
    data: List[LeadTagResponse]


class LeadTagMergeRequest(BaseModel):
    source_tag_id: int = Field(..., description="ID of tag to merge and remove")
    target_tag_id: int = Field(..., description="ID of tag to receive all lead links")


class LeadTagAttachRequest(BaseModel):
    tag_names: Optional[List[str]] = Field(default_factory=list, description="Tag names to attach (auto-created if allowed)")
    tag_ids: Optional[List[int]] = Field(default_factory=list, description="Existing tag IDs to attach")


# ==========================================
# REMARK & TIMELINE SCHEMAS
# ==========================================

class LeadRemarkCreate(BaseModel):
    remark: str = Field(..., min_length=1, max_length=5000, description="Remark / note content")

    @field_validator("remark")
    @classmethod
    def clean_remark(cls, v: str) -> str:
        c = v.strip()
        if not c:
            raise ValueError("Remark cannot be blank")
        return c


class LeadRemarkResponse(BaseModel):
    id: int
    lead_id: int
    user_id: Optional[int]
    user_name: Optional[str] = None
    remark: str
    created_at: ISTDateTime

    model_config = {"from_attributes": True}


class LeadRemarksListResponse(BaseModel):
    success: bool = True
    data: List[LeadRemarkResponse]


class TimelineItem(BaseModel):
    id: str
    event_type: str = Field(..., description="stage_change | call | remark | created")
    timestamp: ISTDateTime
    actor_id: Optional[int] = None
    actor_name: Optional[str] = None
    details: Dict[str, Any] = Field(default_factory=dict)


class LeadTimelineResponse(BaseModel):
    success: bool = True
    lead_id: int
    timeline: List[TimelineItem]


# ==========================================
# UNIFIED LEAD VIEW SCHEMA
# ==========================================

class LeadStageBrief(BaseModel):
    id: int
    name: str
    color: str
    behavior: str
    order_index: int = 0
    sort_order: int = 0


class LeadTagBrief(BaseModel):
    id: int
    name: str
    color: str


class LeadView(BaseModel):
    id: int
    first_name: str
    last_name: Optional[str] = None
    phone: str
    email: Optional[str] = None
    city: Optional[str] = None
    status: str
    stage_id: Optional[int] = None
    stage: Optional[LeadStageBrief] = None
    stage_changed_at: Optional[ISTDateTime] = None
    stage_changed_by: Optional[int] = None
    assigned_user_id: Optional[int] = None
    assigned_user_name: Optional[str] = None
    campaign_id: Optional[int] = None
    campaign_name: Optional[str] = None
    tags: List[LeadTagBrief] = Field(default_factory=list)
    remarks_count: int = 0
    attempt_count: int = 0
    last_called_at: Optional[ISTDateTime] = None
    last_call_outcome: Optional[str] = None
    disposition: Optional[str] = None
    retry_after: Optional[ISTDateTime] = None
    dialer_blocked: bool = False
    dnc_flagged: bool = False
    custom_data: Dict[str, Any] = Field(default_factory=dict)
    created_at: ISTDateTime
    updated_at: ISTDateTime

    model_config = {"from_attributes": True}


class LeadViewResponse(BaseModel):
    success: bool = True
    data: LeadView


class LeadStageReorderItem(BaseModel):
    id: int = Field(..., description="Stage ID")
    sort_order: int = Field(..., description="New 1-based sort order")


class LeadStageReorderRequest(BaseModel):
    items: List[LeadStageReorderItem] = Field(..., min_length=1, description="List of stage IDs and their new sort orders")


class LeadTagSingleResponse(BaseModel):
    success: bool = True
    data: LeadTagResponse
