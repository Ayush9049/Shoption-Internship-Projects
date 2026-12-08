from datetime import datetime
from typing import Optional, Dict, Any
from sqlalchemy import String, Integer, DateTime, ForeignKey, JSON, Index, Text, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import TenantBase
from app.core.datetime_utils import now_ist, IST


class CallLog(TenantBase):
    """
    Tenant Database Model: call_logs
    Stores synced finished call records uploaded from the LeadLens mobile app.
    """
    __tablename__ = "call_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    system_call_id: Mapped[str] = mapped_column(
        String(255), unique=True, nullable=False, index=True
    )
    phone_number: Mapped[str] = mapped_column(String(50), nullable=False)
    direction: Mapped[str] = mapped_column(String(50), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False)
    duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    call_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    raw_payload: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    recording_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    call_source: Mapped[str] = mapped_column(String(50), default="manual", nullable=False, index=True)
    campaign_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    lead_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    dialer_session_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    not_connected_reason: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    ring_seconds: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    call_time_source: Mapped[str] = mapped_column(
        String(50), default="client_naive", server_default="client_naive", nullable=False, index=True
    )
    disposition: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    synced_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    __table_args__ = (
        Index("ix_call_logs_call_timestamp", "call_timestamp"),
        Index("ix_call_logs_user_id_call_timestamp", "user_id", "call_timestamp"),
        Index("ix_call_logs_user_status_call_timestamp", "user_id", "status", "call_timestamp"),
        Index("ix_call_logs_phone_number_call_timestamp", "phone_number", "call_timestamp"),
        Index("ix_call_logs_campaign_id_call_timestamp", "campaign_id", "call_timestamp"),
    )

    user: Mapped["User"] = relationship("User")


class AuditLog(TenantBase):
    """
    Tenant Database Model: audit_logs
    Stores general audit trail entries such as call logs export actions.
    """
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    action: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    details: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    user: Mapped["User"] = relationship("User")




class CallSyncScheduleSettings(TenantBase):
    """
    Tenant Database Model: call_sync_schedule_settings
    Stores organization-wide automated call log sync schedule and frequency.
    """
    __tablename__ = "call_sync_schedule_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    is_auto_sync_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    start_time: Mapped[str] = mapped_column(String(10), default="09:30", nullable=False)  # "09:30"
    end_time: Mapped[str] = mapped_column(String(10), default="19:00", nullable=False)    # "19:00"
    interval_minutes: Mapped[int] = mapped_column(Integer, default=15, nullable=False)    # 15 mins
    working_days: Mapped[Optional[Any]] = mapped_column(JSON, default=lambda: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )
