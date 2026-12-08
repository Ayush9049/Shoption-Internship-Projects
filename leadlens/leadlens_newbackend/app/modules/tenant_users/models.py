import enum
from datetime import datetime, timezone
from typing import Optional, List
from sqlalchemy import String, Enum as SQLEnum, DateTime, Integer, Float, Boolean, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import TenantBase
from app.core.datetime_utils import now_ist


class UserRole(str, enum.Enum):
    SUPER_ADMIN = "super_admin"
    ADMIN = "admin"
    EMPLOYEE = "employee"


class TenantUserStatus(str, enum.Enum):
    INVITED = "invited"
    ACTIVE = "active"
    DISABLED = "disabled"


class User(TenantBase):
    """
    Client Database Model: users
    This table lives inside each client organization's isolated PostgreSQL database.
    Stores organization employees, administrators, and super admin users.
    """
    __tablename__ = "users"
    __table_args__ = (
        Index("ix_users_status_plan_id", "status", "plan_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    company_phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    personal_phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    password_hash: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    role: Mapped[UserRole] = mapped_column(
        SQLEnum(UserRole), default=UserRole.EMPLOYEE, nullable=False
    )
    status: Mapped[TenantUserStatus] = mapped_column(
        SQLEnum(TenantUserStatus), default=TenantUserStatus.INVITED, nullable=False
    )
    must_change_password: Mapped[bool] = mapped_column(
        Boolean, default=True, nullable=False
    )
    password_changed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    credential_expires_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    designation_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("designations.id"), nullable=True
    )
    reports_to_user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id"), nullable=True
    )

    # Logical reference to master plans.id.
    # NOTE: This is NOT a database foreign key constraint because the plans table lives in the Master Database,
    # while this users table lives in the isolated Tenant Database (Bridge Model Architecture).
    # Application code must validate plan_id against master DB before updating.
    plan_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    # Master required talking hours needed for this user/candidate to complete
    master_duration_hours: Mapped[Optional[float]] = mapped_column(
        Float, nullable=True, default=0.0, server_default="0"
    )
    custom_watch_users_enabled: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="0", nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    designation: Mapped[Optional["Designation"]] = relationship(
        "Designation", back_populates="users", lazy="selectin"
    )
    manager: Mapped[Optional["User"]] = relationship(
        "User", remote_side="User.id", back_populates="direct_reports", lazy="selectin"
    )
    direct_reports: Mapped[List["User"]] = relationship(
        "User", back_populates="manager", lazy="selectin"
    )
    user_permissions: Mapped[List["UserPermission"]] = relationship(
        "UserPermission",
        foreign_keys="UserPermission.user_id",
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    analytics_watches: Mapped[List["UserAnalyticsWatch"]] = relationship(
        "UserAnalyticsWatch",
        foreign_keys="UserAnalyticsWatch.user_id",
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    refresh_tokens: Mapped[List["RefreshToken"]] = relationship(
        "RefreshToken", back_populates="user", cascade="all, delete-orphan"
    )


class RefreshToken(TenantBase):
    """
    Tenant Database Model: refresh_tokens
    Stores cryptographic SHA-256 hashes of issued refresh tokens for long-lived unattended mobile / extension sessions.
    """
    __tablename__ = "refresh_tokens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    token_hash: Mapped[str] = mapped_column(
        String(64), unique=True, nullable=False, index=True
    )
    device_label: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, index=True
    )
    last_used_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    revoked_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True, index=True
    )

    user: Mapped["User"] = relationship("User", back_populates="refresh_tokens")


from app.modules.hierarchy.models import Designation, UserPermission, UserAnalyticsWatch


