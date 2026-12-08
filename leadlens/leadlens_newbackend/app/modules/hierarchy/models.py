import enum
from datetime import datetime, timezone
from typing import Optional, List
from sqlalchemy import String, Enum as SQLEnum, DateTime, Integer, Boolean, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import TenantBase
from app.core.datetime_utils import now_ist


class PermissionScope(str, enum.Enum):
    OWN = "own"
    TEAM = "team"
    ALL = "all"


class Permission(TenantBase):
    """
    Fixed catalog of system permissions available in every tenant database.
    Seeded automatically during tenant database provisioning.
    """
    __tablename__ = "permissions"

    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    description: Mapped[str] = mapped_column(String(255), nullable=False)

    designation_permissions: Mapped[List["DesignationPermission"]] = relationship(
        "DesignationPermission", back_populates="permission", cascade="all, delete-orphan"
    )
    user_permissions: Mapped[List["UserPermission"]] = relationship(
        "UserPermission", back_populates="permission", cascade="all, delete-orphan"
    )


def serialize_watch_entries(watches: Optional[list]) -> List[dict]:
    """Serializes analytics watch ORM rows with target user metadata."""
    res = []
    for w in (watches or []):
        u_name = w.target_user.full_name if w.target_user else None
        u_email = w.target_user.email if w.target_user else None
        desig_title = None
        if w.target_user and getattr(w.target_user, "designation", None):
            desig_title = w.target_user.designation.title
        res.append({
            "user_id": w.target_user_id,
            "user_name": u_name,
            "email": u_email,
            "designation_title": desig_title,
            "can_view_call_sync": w.can_view_call_sync,
            "can_view_autodialer": w.can_view_autodialer,
        })
    return res


class Designation(TenantBase):
    """
    Client-defined designations / job roles (e.g. 'Team Lead', 'Zonal Manager').
    """
    __tablename__ = "designations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    level: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    is_system: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    permissions: Mapped[List["DesignationPermission"]] = relationship(
        "DesignationPermission", back_populates="designation", cascade="all, delete-orphan", lazy="selectin"
    )
    analytics_watches: Mapped[List["DesignationAnalyticsWatch"]] = relationship(
        "DesignationAnalyticsWatch", back_populates="designation", cascade="all, delete-orphan", lazy="selectin"
    )
    users: Mapped[List["User"]] = relationship("User", back_populates="designation")

    @property
    def watch_users(self) -> List[dict]:
        return serialize_watch_entries(self.analytics_watches)


class DesignationPermission(TenantBase):
    """
    Composite key table mapping designations to specific permissions and access scopes (own/team/all).
    """
    __tablename__ = "designation_permissions"

    designation_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("designations.id", ondelete="CASCADE"), primary_key=True
    )
    permission_key: Mapped[str] = mapped_column(
        String(100), ForeignKey("permissions.key", ondelete="CASCADE"), primary_key=True
    )
    scope: Mapped[PermissionScope] = mapped_column(
        SQLEnum(PermissionScope), default=PermissionScope.OWN, nullable=False
    )

    designation: Mapped["Designation"] = relationship("Designation", back_populates="permissions")
    permission: Mapped["Permission"] = relationship("Permission", back_populates="designation_permissions")


class DesignationAnalyticsWatch(TenantBase):
    """
    Maps designations to specific team members / outside members whose analytics
    can be watched by users holding this designation.
    """
    __tablename__ = "designation_analytics_watches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    designation_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("designations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    target_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    can_view_call_sync: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    can_view_autodialer: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    designation: Mapped["Designation"] = relationship("Designation", back_populates="analytics_watches")
    target_user: Mapped["User"] = relationship("User", foreign_keys=[target_user_id], lazy="joined")


class UserPermission(TenantBase):
    """
    Composite key table storing per-user permission overrides on top of designation permissions.
    - granted=True with scope overrides or adds a permission for this user.
    - granted=False explicitly revokes a permission inherited from the user's designation.
    """
    __tablename__ = "user_permissions"

    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    permission_key: Mapped[str] = mapped_column(
        String(100), ForeignKey("permissions.key", ondelete="CASCADE"), primary_key=True
    )
    granted: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    scope: Mapped[Optional[PermissionScope]] = mapped_column(
        SQLEnum(PermissionScope), nullable=True
    )

    user: Mapped["User"] = relationship("User", back_populates="user_permissions")
    permission: Mapped["Permission"] = relationship("Permission", back_populates="user_permissions")


class UserAnalyticsWatch(TenantBase):
    """
    Maps individual users to specific team/cross-team members whose analytics
    they can watch, overriding their designation's analytics watches when enabled.
    """
    __tablename__ = "user_analytics_watches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    target_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    can_view_call_sync: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    can_view_autodialer: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    user: Mapped["User"] = relationship(
        "User", foreign_keys=[user_id], back_populates="analytics_watches"
    )
    target_user: Mapped["User"] = relationship("User", foreign_keys=[target_user_id], lazy="joined")
