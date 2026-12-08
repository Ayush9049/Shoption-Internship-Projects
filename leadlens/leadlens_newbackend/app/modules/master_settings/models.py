import enum
from datetime import datetime
from typing import Optional, Any
from sqlalchemy import (
    String,
    Integer,
    Boolean,
    DateTime,
    ForeignKey,
    JSON,
    Text,
    Enum as SQLEnum,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import TenantBase
from app.core.datetime_utils import now_ist


class SettingDataType(str, enum.Enum):
    BOOLEAN = "boolean"
    INTEGER = "integer"
    STRING = "string"
    JSON = "json"


class SettingScopeType(str, enum.Enum):
    GLOBAL = "global"
    GROUP = "group"
    USER = "user"


class MasterSettingDefinition(TenantBase):
    """
    Tenant Database Model: master_setting_definitions
    Defines the dynamic catalog of configurable application settings.
    """
    __tablename__ = "master_setting_definitions"

    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    label: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(100), default="general", nullable=False, index=True)
    data_type: Mapped[SettingDataType] = mapped_column(
        SQLEnum(SettingDataType, native_enum=False), default=SettingDataType.STRING, nullable=False
    )
    default_value: Mapped[Any] = mapped_column(JSON, nullable=False)
    validation_rules: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )


class MasterSettingValue(TenantBase):
    """
    Tenant Database Model: master_setting_values
    Stores configured values at global, group (designation), or user scope.
    """
    __tablename__ = "master_setting_values"
    __table_args__ = (
        UniqueConstraint("setting_key", "scope_type", "scope_id", name="uq_setting_scope"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    setting_key: Mapped[str] = mapped_column(
        String(100), ForeignKey("master_setting_definitions.key", ondelete="CASCADE"), nullable=False, index=True
    )
    scope_type: Mapped[SettingScopeType] = mapped_column(
        SQLEnum(SettingScopeType, native_enum=False), nullable=False, index=True
    )
    # scope_id is NULL for global, designation_id for group, user_id for user
    scope_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    value: Mapped[Any] = mapped_column(JSON, nullable=False)
    updated_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    definition: Mapped["MasterSettingDefinition"] = relationship("MasterSettingDefinition")


class MasterSettingAuditLog(TenantBase):
    """
    Tenant Database Model: master_setting_audit_logs
    Maintains an immutable historical audit log of every settings change.
    """
    __tablename__ = "master_setting_audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    setting_key: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    scope_type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    scope_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    target_user_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    previous_value: Mapped[Optional[Any]] = mapped_column(JSON, nullable=True)
    new_value: Mapped[Any] = mapped_column(JSON, nullable=False)
    changed_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False, index=True)
