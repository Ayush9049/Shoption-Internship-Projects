import enum
from datetime import datetime, date, time as dtime
from typing import Optional, List, Any, Dict, Union
from sqlalchemy import (
    String,
    Text,
    Enum as SQLEnum,
    DateTime,
    Date,
    ForeignKey,
    Integer,
    Boolean,
    JSON,
    UniqueConstraint,
    Index,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import TenantBase
from app.core.datetime_utils import now_ist


# ==========================================
# ENUMS
# ==========================================

class CampaignStatus(str, enum.Enum):
    UPCOMING = "upcoming"
    ONGOING = "ongoing"
    COMPLETED = "completed"
    DELETED = "deleted"


def resolve_campaign_status(
    status: Optional[str] = None,
    start_date: Optional[Union[date, datetime, str]] = None,
    end_date: Optional[Union[date, datetime, str]] = None,
    deleted_at: Optional[Any] = None,
    calling_hours_start: Optional[Union[dtime, str]] = None,
    calling_hours_end: Optional[Union[dtime, str]] = None,
) -> str:
    """
    Dynamically determines the lifecycle status of a campaign based on current IST date and time:
    - If marked deleted or deleted_at is set -> 'deleted'
    - If status was explicitly set to completed -> 'completed'
    - If end_date has passed (< today) -> 'completed'
    - If end_date is today and calling_hours_end has passed -> 'completed'
    - If start_date is in the future (> today) -> 'upcoming'
    - If start_date is today and calling_hours_start has not arrived yet -> 'upcoming'
    - If start_date <= today <= end_date (and within timeframe hours) -> 'ongoing'
    """
    raw_status = (status or "").strip().lower()
    if deleted_at is not None or raw_status == CampaignStatus.DELETED.value:
        return CampaignStatus.DELETED.value

    if raw_status == CampaignStatus.COMPLETED.value:
        return CampaignStatus.COMPLETED.value

    def _parse_to_date(val: Any) -> Optional[date]:
        if val is None:
            return None
        if isinstance(val, date) and not isinstance(val, datetime):
            return val
        if isinstance(val, datetime):
            return val.date()
        if isinstance(val, str):
            clean_str = val.strip().split("T")[0].split(" ")[0]
            try:
                return datetime.strptime(clean_str, "%Y-%m-%d").date()
            except Exception:
                return None
        return None

    def _parse_to_time(val: Any) -> Optional[dtime]:
        if val is None:
            return None
        if isinstance(val, dtime):
            return val
        if isinstance(val, str):
            val_str = val.strip()
            if not val_str:
                return None
            parts = val_str.split(":")
            if len(parts) >= 2:
                try:
                    h = int(parts[0])
                    m = int(parts[1])
                    s = int(parts[2]) if len(parts) > 2 else 0
                    if 0 <= h <= 23 and 0 <= m <= 59 and 0 <= s <= 59:
                        return dtime(hour=h, minute=m, second=s)
                except Exception:
                    return None
        return None

    s_date = _parse_to_date(start_date)
    e_date = _parse_to_date(end_date)
    s_time = _parse_to_time(calling_hours_start)
    e_time = _parse_to_time(calling_hours_end)

    now = now_ist()
    today = now.date()
    current_time = now.time()

    # 1. Past end date -> completed
    if e_date and today > e_date:
        return CampaignStatus.COMPLETED.value

    # 2. On end date, if calling window has ended -> completed
    if e_date and today == e_date and e_time is not None:
        if current_time > e_time:
            return CampaignStatus.COMPLETED.value

    # 3. Before start date -> upcoming
    if s_date and today < s_date:
        return CampaignStatus.UPCOMING.value

    # 4. On start date, if calling window hasn't started yet -> upcoming
    if s_date and today == s_date and s_time is not None:
        if current_time < s_time:
            return CampaignStatus.UPCOMING.value

    # 5. Within schedule -> ongoing
    if s_date and s_date <= today:
        if e_date is None or today <= e_date:
            return CampaignStatus.ONGOING.value

    return raw_status or CampaignStatus.UPCOMING.value


class CampaignType(str, enum.Enum):
    AUTODIALER = "autodialer"
    GENERAL = "general"


class LeadStatus(str, enum.Enum):
    ASSIGNED = "assigned"
    DIALING = "dialing"
    NOT_ANSWERED = "not_answered"
    CONNECTED = "connected"
    DISPOSED = "disposed"
    RETRY_PENDING = "retry_pending"
    FAILED = "failed"
    CALL_DONE = "call_done"
    # Legacy compatibility
    NEW = "assigned"
    CONTACTED = "connected"
    QUALIFIED = "disposed"
    CONVERTED = "disposed"
    LOST = "failed"
    CALLBACK_SCHEDULED = "retry_pending"


class SessionStatus(str, enum.Enum):
    READY = "ready"
    RUNNING = "running"
    PAUSED = "paused"
    STOPPED = "stopped"
    COMPLETED = "completed"
    EXPIRED = "expired"
    TERMINATED = "terminated"


class CallCategory(str, enum.Enum):
    NOT_CONNECTED = "not_connected"
    INVALID = "invalid"
    CONNECTED = "connected"
    NOT_PLACED = "not_placed"


class NotPlacedReason(str, enum.Enum):
    NO_SERVICE = "no_service"
    AIRPLANE_MODE = "airplane_mode"
    SIM_NOT_READY = "sim_not_ready"
    DIALER_FAILED = "dialer_failed"
    PERMISSION_DENIED = "permission_denied"
    OTHER = "other"


class NotConnectedSubReason(str, enum.Enum):
    BUSY = "busy"
    SWITCHED_OFF = "switched_off"
    NOT_ANSWERED = "not_answered"
    VOICEMAIL = "voicemail"
    CONNECTED_SHORT = "connected_short"
    UNKNOWN = "unknown"



class InvalidSubReason(str, enum.Enum):
    INVALID_NUMBER = "invalid_number"
    WRONG_NUMBER = "wrong_number"
    NUMBER_DISCONNECTED = "number_disconnected"


class CallDisposition(str, enum.Enum):
    INTERESTED = "interested"
    NOT_INTERESTED = "not_interested"
    CONVERTED = "converted"
    CALLBACK_REQUESTED = "callback_requested"
    DO_NOT_CALL = "do_not_call"
    OTHER = "other"


class StageBehavior(str, enum.Enum):
    NONE = "none"
    FOLLOWUP = "followup"
    STOP_DIALING = "stop_dialing"
    DO_NOT_CALL = "do_not_call"


class StageTriggerEvent(str, enum.Enum):
    # Lifecycle
    LEAD_UPLOADED = "LEAD_UPLOADED"
    LEAD_ASSIGNED = "LEAD_ASSIGNED"
    LEAD_UNASSIGNED = "LEAD_UNASSIGNED"

    # Campaign & Dialing
    CAMPAIGN_QUEUED = "CAMPAIGN_QUEUED"
    CALL_DIALING = "CALL_DIALING"

    # Telephony / Telecom Disconnect
    CALL_CONNECTED = "CALL_CONNECTED"
    CALL_BUSY = "CALL_BUSY"
    CALL_NO_ANSWER = "CALL_NO_ANSWER"
    CALL_UNREACHABLE = "CALL_UNREACHABLE"
    CALL_REJECTED = "CALL_REJECTED"
    CALL_INVALID_NUMBER = "CALL_INVALID_NUMBER"

    # Sales Dispositions
    DISP_INTERESTED = "DISP_INTERESTED"
    DISP_NOT_INTERESTED = "DISP_NOT_INTERESTED"
    DISP_CALLBACK = "DISP_CALLBACK"
    DISP_WRONG_NUMBER = "DISP_WRONG_NUMBER"
    DISP_DND = "DISP_DND"

    # Campaign Flow & Manual
    MAX_RETRIES_EXCEEDED = "MAX_RETRIES_EXCEEDED"
    NONE = "NONE"


# Legacy compatibility enums
class CallDirection(str, enum.Enum):
    INBOUND = "inbound"
    OUTBOUND = "outbound"


class CallStatus(str, enum.Enum):
    RINGING = "ringing"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    FAILED = "failed"
    NO_ANSWER = "no_answer"
    BUSY = "busy"
    REJECTED = "rejected"
    MISSED = "missed"
    DROPPED = "dropped"


# ==========================================
# MASTER & USER PERMISSION MODELS
# ==========================================

class AutodialerMasterSettings(TenantBase):
    """
    Tenant Database Model: autodialer_master_settings
    Organization-wide default autodialer configuration.
    """
    __tablename__ = "autodialer_master_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    calling_hours_start: Mapped[str] = mapped_column(String(10), default="10:00", nullable=False)
    calling_hours_end: Mapped[str] = mapped_column(String(10), default="19:00", nullable=False)
    call_gap_seconds: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    max_retries: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    retry_gap_minutes: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    session_duration_minutes: Mapped[int] = mapped_column(Integer, default=120, nullable=False)
    auto_advance_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    auto_dial_delay_seconds: Mapped[int] = mapped_column(Integer, default=5, server_default="5", nullable=False)
    wrap_up_timeout_seconds: Mapped[int] = mapped_column(Integer, default=30, server_default="30", nullable=False)
    allow_manual_skip: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)
    timezone: Mapped[str] = mapped_column(String(100), default="Asia/Kolkata", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )


class AutodialerUserPermission(TenantBase):
    """
    Tenant Database Model: autodialer_user_permissions
    Agent-level action overrides for start, pause, resume, and stop.
    """
    __tablename__ = "autodialer_user_permissions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    can_start: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    can_pause: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    can_resume: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    can_stop: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    updated_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    user: Mapped["User"] = relationship("User", foreign_keys=[user_id])
    updater: Mapped[Optional["User"]] = relationship("User", foreign_keys=[updated_by])


# ==========================================
# CAMPAIGN MODELS
# ==========================================

class Campaign(TenantBase):
    """
    Tenant Database Model: crm_campaigns
    Represents an outbound campaign with dates, calling window overrides, and agent pools.
    """
    __tablename__ = "crm_campaigns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    campaign_type: Mapped[str] = mapped_column(
        String(50), default=CampaignType.AUTODIALER.value, server_default="autodialer", nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(50), default=CampaignStatus.UPCOMING.value, nullable=False, index=True)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    calling_hours_start: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    calling_hours_end: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    call_gap_seconds: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    auto_dial_delay_seconds: Mapped[int] = mapped_column(Integer, default=5, server_default="5", nullable=False)
    wrap_up_timeout_seconds: Mapped[int] = mapped_column(Integer, default=30, server_default="30", nullable=False)
    allow_manual_skip: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)
    assigned_to_all: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    group_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("crm_agent_groups.id", ondelete="SET NULL"), nullable=True, index=True)
    created_by: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    deleted_by: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    deletion_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    # WhatsApp Template Integration
    send_whatsapp_templates: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)
    whatsapp_template_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    whatsapp_language_code: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    whatsapp_header_media_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    whatsapp_meta_account_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    whatsapp_phone_number_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    whatsapp_access_token: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    whatsapp_waba_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    whatsapp_api_version: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    whatsapp_body_parameters: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    creator: Mapped["User"] = relationship("User", foreign_keys=[created_by])
    agent_group: Mapped[Optional["AgentGroup"]] = relationship("AgentGroup", back_populates="campaigns")
    assigned_agents: Mapped[List["CampaignAgent"]] = relationship(
        "CampaignAgent", back_populates="campaign", cascade="all, delete-orphan"
    )
    leads: Mapped[List["Lead"]] = relationship("Lead", back_populates="campaign", cascade="all, delete-orphan")
    sessions: Mapped[List["DialerSession"]] = relationship("DialerSession", back_populates="campaign")
    custom_fields: Mapped[List["CampaignField"]] = relationship(
        "CampaignField", back_populates="campaign", cascade="all, delete-orphan", order_by="CampaignField.display_order"
    )


class CampaignAgent(TenantBase):
    """
    Tenant Database Model: crm_campaign_agents
    Maps explicit agents assigned to a campaign.
    """
    __tablename__ = "crm_campaign_agents"
    __table_args__ = (UniqueConstraint("campaign_id", "user_id", name="uq_campaign_agent"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    campaign_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("crm_campaigns.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)

    campaign: Mapped["Campaign"] = relationship("Campaign", back_populates="assigned_agents")
    user: Mapped["User"] = relationship("User", foreign_keys=[user_id])


class AgentGroup(TenantBase):
    """
    Tenant Database Model: crm_agent_groups
    Reusable group of agents created once to assign leads and campaigns.
    """
    __tablename__ = "crm_agent_groups"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_by: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    creator: Mapped["User"] = relationship("User", foreign_keys=[created_by])
    members: Mapped[List["AgentGroupMember"]] = relationship(
        "AgentGroupMember", back_populates="group", cascade="all, delete-orphan"
    )
    campaigns: Mapped[List["Campaign"]] = relationship("Campaign", back_populates="agent_group")


class AgentGroupMember(TenantBase):
    """
    Tenant Database Model: crm_agent_group_members
    Maps agents to an agent group.
    """
    __tablename__ = "crm_agent_group_members"
    __table_args__ = (UniqueConstraint("group_id", "user_id", name="uq_agent_group_member"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    group_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("crm_agent_groups.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)

    group: Mapped["AgentGroup"] = relationship("AgentGroup", back_populates="members")
    user: Mapped["User"] = relationship("User", foreign_keys=[user_id])


class CampaignField(TenantBase):
    """
    Tenant Database Model: crm_campaign_fields
    Defines the dynamic custom fields/columns for a specific campaign.
    """
    __tablename__ = "crm_campaign_fields"
    __table_args__ = (
        UniqueConstraint("campaign_id", "field_key", name="uq_campaign_field_key"),
        Index("ix_crm_campaign_fields_campaign_id", "campaign_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    campaign_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("crm_campaigns.id", ondelete="CASCADE"), nullable=False
    )
    field_key: Mapped[str] = mapped_column(String(100), nullable=False)
    label: Mapped[str] = mapped_column(String(255), nullable=False)
    field_type: Mapped[str] = mapped_column(String(50), default="text", nullable=False)
    is_required: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_visible_to_agent: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    options: Mapped[Optional[Any]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)

    campaign: Mapped["Campaign"] = relationship("Campaign", back_populates="custom_fields")


class CampaignFieldTemplate(TenantBase):
    """
    Tenant Database Model: crm_campaign_field_templates
    Preset column templates that can be recommended/reused across campaigns.
    """
    __tablename__ = "crm_campaign_field_templates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    fields_schema: Mapped[Any] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)


# ==========================================
# LEAD STAGE & PIPELINE BUCKET MODELS
# ==========================================

class LeadStage(TenantBase):
    """
    Tenant Database Model: crm_lead_stages
    Customizable lead pipeline stages/buckets per organization.
    """
    __tablename__ = "crm_lead_stages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    color_hex: Mapped[str] = mapped_column(String(7), default="#3B82F6", nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False, index=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False, index=True)
    behavior: Mapped[str] = mapped_column(
        String(50), default=StageBehavior.NONE.value, nullable=False, index=True
    )
    requires_remark: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    trigger_event: Mapped[str] = mapped_column(
        String(50), default=StageTriggerEvent.NONE.value, nullable=False, index=True
    )
    is_system: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    @property
    def color(self) -> str:
        return self.color_hex

    @color.setter
    def color(self, val: str):
        self.color_hex = val

    creator: Mapped[Optional["User"]] = relationship("User", foreign_keys=[created_by])
    leads: Mapped[List["Lead"]] = relationship("Lead", back_populates="stage")


# ==========================================
# LEAD & RESERVATION MODELS
# ==========================================

class Lead(TenantBase):
    """
    Tenant Database Model: crm_leads
    Customer lead contact records, status, round-robin assignments, and retry tracking.
    """
    __tablename__ = "crm_leads"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    campaign_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("crm_campaigns.id", ondelete="SET NULL"), nullable=True, index=True
    )
    assigned_user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    stage_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("crm_lead_stages.id", ondelete="SET NULL"), nullable=True, index=True
    )
    first_name: Mapped[str] = mapped_column(String(150), nullable=False)
    last_name: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    phone: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default=LeadStatus.ASSIGNED.value, nullable=False, index=True)
    attempt_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_called_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_call_outcome: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    last_call_sub_reason: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    disposition: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    disposition_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    retry_after: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    dnc_flagged: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    dialer_blocked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    stage_changed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    stage_changed_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    custom_data: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, server_default='{}', nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    campaign: Mapped[Optional["Campaign"]] = relationship("Campaign", back_populates="leads")
    assigned_user: Mapped[Optional["User"]] = relationship("User", foreign_keys=[assigned_user_id])
    stage: Mapped[Optional["LeadStage"]] = relationship("LeadStage", back_populates="leads")
    stage_changer: Mapped[Optional["User"]] = relationship("User", foreign_keys=[stage_changed_by])
    reservation: Mapped[Optional["LeadReservation"]] = relationship(
        "LeadReservation", back_populates="lead", uselist=False, cascade="all, delete-orphan"
    )
    call_logs: Mapped[List["DialerCallLog"]] = relationship("DialerCallLog", back_populates="lead")
    stage_history: Mapped[List["LeadStageHistory"]] = relationship(
        "LeadStageHistory", back_populates="lead", cascade="all, delete-orphan"
    )
    tag_links: Mapped[List["LeadTagLink"]] = relationship(
        "LeadTagLink", back_populates="lead", cascade="all, delete-orphan"
    )
    remarks: Mapped[List["LeadRemark"]] = relationship(
        "LeadRemark", back_populates="lead", cascade="all, delete-orphan"
    )


class LeadReservation(TenantBase):
    """
    Tenant Database Model: crm_lead_reservations
    Concurrency-safe reservation token locking a lead during active dialing.
    """
    __tablename__ = "crm_lead_reservations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lead_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("crm_leads.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    session_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("crm_dialer_sessions.id", ondelete="CASCADE"), nullable=True, index=True
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    token: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    reserved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    is_released: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    lead: Mapped["Lead"] = relationship("Lead", back_populates="reservation")
    session: Mapped["DialerSession"] = relationship("DialerSession", back_populates="reservations")
    user: Mapped["User"] = relationship("User", foreign_keys=[user_id])


# ==========================================
# LEAD STAGE HISTORY, TAGS & REMARKS MODELS
# ==========================================

class LeadStageHistory(TenantBase):
    """
    Tenant Database Model: crm_lead_stage_history
    Tracks lifecycle audit history of lead stage transitions.
    """
    __tablename__ = "crm_lead_stage_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lead_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("crm_leads.id", ondelete="CASCADE"), nullable=False, index=True
    )
    from_stage_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("crm_lead_stages.id", ondelete="SET NULL"), nullable=True, index=True
    )
    to_stage_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("crm_lead_stages.id", ondelete="SET NULL"), nullable=True, index=True
    )
    changed_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    changed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False, index=True
    )
    remark: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    callback_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    lead: Mapped["Lead"] = relationship("Lead", back_populates="stage_history")
    from_stage: Mapped[Optional["LeadStage"]] = relationship("LeadStage", foreign_keys=[from_stage_id])
    to_stage: Mapped[Optional["LeadStage"]] = relationship("LeadStage", foreign_keys=[to_stage_id])
    user: Mapped[Optional["User"]] = relationship("User", foreign_keys=[changed_by])


class LeadTag(TenantBase):
    """
    Tenant Database Model: crm_lead_tags
    Categorical tags attachable to leads.
    """
    __tablename__ = "crm_lead_tags"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    color: Mapped[str] = mapped_column(String(7), default="#64748B", nullable=False)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    created_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    creator: Mapped[Optional["User"]] = relationship("User", foreign_keys=[created_by])
    links: Mapped[List["LeadTagLink"]] = relationship(
        "LeadTagLink", back_populates="tag", cascade="all, delete-orphan"
    )


class LeadTagLink(TenantBase):
    """
    Tenant Database Model: crm_lead_tag_links
    Association between leads and tags.
    """
    __tablename__ = "crm_lead_tag_links"
    __table_args__ = (
        UniqueConstraint("lead_id", "tag_id", name="uq_crm_lead_tag_link"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lead_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("crm_leads.id", ondelete="CASCADE"), nullable=False, index=True
    )
    tag_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("crm_lead_tags.id", ondelete="CASCADE"), nullable=False, index=True
    )
    added_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    added_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    lead: Mapped["Lead"] = relationship("Lead", back_populates="tag_links")
    tag: Mapped["LeadTag"] = relationship("LeadTag", back_populates="links")
    user: Mapped[Optional["User"]] = relationship("User", foreign_keys=[added_by])


class LeadRemark(TenantBase):
    """
    Tenant Database Model: crm_lead_remarks
    Audit log of notes and remarks logged on a lead.
    """
    __tablename__ = "crm_lead_remarks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lead_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("crm_leads.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    remark: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False, index=True
    )

    lead: Mapped["Lead"] = relationship("Lead", back_populates="remarks")
    user: Mapped[Optional["User"]] = relationship("User", foreign_keys=[user_id])


# ==========================================
# SESSION & EVENT MODELS
# ==========================================

class PauseReason(TenantBase):
    """
    Tenant Database Model: crm_pause_reasons
    Configurable pause reasons per organization (e.g. Tea Break, Lunch Break, Meeting, etc.).
    """
    __tablename__ = "crm_pause_reasons"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    color_hex: Mapped[str] = mapped_column(String(7), default="#F59E0B", nullable=False)
    icon: Mapped[Optional[str]] = mapped_column(String(50), default="coffee", nullable=True)
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    requires_notes: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    max_duration_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    is_system: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    creator: Mapped[Optional["User"]] = relationship("User", foreign_keys=[created_by])


class DialerSession(TenantBase):
    """
    Tenant Database Model: crm_dialer_sessions
    Represents an agent's active, paused, or finished autodialer calling session.
    """
    __tablename__ = "crm_dialer_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    campaign_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("crm_campaigns.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(50), default=SessionStatus.READY.value, nullable=False, index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    paused_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    stopped_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    total_paused_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    pause_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    pause_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    pause_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    last_heartbeat_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_device_info: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    config_snapshot: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    campaign: Mapped["Campaign"] = relationship("Campaign", back_populates="sessions")
    user: Mapped["User"] = relationship("User", foreign_keys=[user_id])
    events: Mapped[List["DialerSessionEvent"]] = relationship(
        "DialerSessionEvent", back_populates="session", cascade="all, delete-orphan"
    )
    call_logs: Mapped[List["DialerCallLog"]] = relationship(
        "DialerCallLog", back_populates="session", cascade="all, delete-orphan"
    )
    reservations: Mapped[List["LeadReservation"]] = relationship("LeadReservation", back_populates="session")


class DialerSessionEvent(TenantBase):
    """
    Tenant Database Model: crm_dialer_session_events
    Audit event log tracking session lifecycle transitions (pause, resume, stop, etc.).
    """
    __tablename__ = "crm_dialer_session_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("crm_dialer_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    event: Mapped[str] = mapped_column(String(50), nullable=False)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    duration_seconds: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    metadata_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    session: Mapped["DialerSession"] = relationship("DialerSession", back_populates="events")
    user: Mapped["User"] = relationship("User", foreign_keys=[user_id])

    @property
    def created_at(self) -> datetime:
        return self.timestamp


class DialerCallLog(TenantBase):
    """
    Tenant Database Model: crm_call_logs
    Stores telecom outcome, sub-reasons, duration, and disposition of call attempts.
    """
    __tablename__ = "crm_call_logs"
    __table_args__ = (
        Index("ix_crm_call_logs_user_disp_pending", "user_id", "disposition_pending"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("crm_dialer_sessions.id", ondelete="CASCADE"), nullable=True, index=True
    )
    lead_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("crm_leads.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    reservation_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    system_call_id: Mapped[Optional[str]] = mapped_column(String(255), unique=True, nullable=True, index=True)
    call_category: Mapped[str] = mapped_column(String(50), nullable=False)
    call_sub_reason: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    outcome_source: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    outcome_confidence: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    ring_seconds: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    operator_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    signals_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    recording_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    call_started_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    call_ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_source: Mapped[str] = mapped_column(String(50), default="call_log", nullable=False)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    disposition: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    disposition_pending: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    disposition_set_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    callback_requested_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    lead_status_after: Mapped[str] = mapped_column(String(50), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)

    session: Mapped[Optional["DialerSession"]] = relationship("DialerSession", back_populates="call_logs")
    lead: Mapped["Lead"] = relationship("Lead", back_populates="call_logs")
    user: Mapped["User"] = relationship("User", foreign_keys=[user_id])



# ==========================================
# IMPORT STAGING & SETTINGS
# ==========================================

class ImportStaging(TenantBase):
    """
    Tenant Database Model: crm_import_staging
    Temporary staging for uploaded lead CSV/Excel files before confirmation.
    """
    __tablename__ = "crm_import_staging"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    token: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    headers: Mapped[List[Any]] = mapped_column(JSON, nullable=False)
    rows: Mapped[List[Any]] = mapped_column(JSON, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    user: Mapped["User"] = relationship("User", foreign_keys=[user_id])


class OrgSetting(TenantBase):
    """
    Tenant Database Model: org_settings
    Key-value settings table for tenant configuration.
    """
    __tablename__ = "org_settings"

    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    value: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )


class Call(TenantBase):
    """
    Tenant Database Model: telephony_calls (Preserved for call_sync integration)
    """
    __tablename__ = "telephony_calls"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    campaign_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    lead_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    agent_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    direction: Mapped[CallDirection] = mapped_column(
        SQLEnum(CallDirection, native_enum=False), default=CallDirection.OUTBOUND, nullable=False
    )
    status: Mapped[CallStatus] = mapped_column(
        SQLEnum(CallStatus, native_enum=False), default=CallStatus.COMPLETED, nullable=False
    )
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    answered_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    provider_call_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    recording_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    metadata_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)


# Lazy type resolution
from app.modules.tenant_users.models import User
