from datetime import datetime
from typing import Optional, TYPE_CHECKING
from sqlalchemy import String, DateTime, ForeignKey, Integer, Index, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import MasterBase
from app.core.datetime_utils import now_ist

if TYPE_CHECKING:
    from app.modules.organizations.models import Organization


class UserDirectory(MasterBase):
    """
    Master Database Model: user_directory
    Maps each employee email to their tenant organization and tenant user ID,
    enabling direct Email + Password login across all tenants without requiring org_code.
    """
    __tablename__ = "user_directory"
    __table_args__ = (
        Index("ix_user_directory_email_lookup", "email"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    org_code: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    tenant_user_id: Mapped[int] = mapped_column(Integer, nullable=False)
    role: Mapped[str] = mapped_column(String(50), default="employee", nullable=False)
    password_set: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    organization: Mapped["Organization"] = relationship("Organization")
