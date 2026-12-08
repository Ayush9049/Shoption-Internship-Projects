from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import String, DateTime, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import MasterBase
from app.core.datetime_utils import now_ist


class SetupInvite(MasterBase):
    """
    Master Database Model: setup_invites
    Stores cryptographic, time-bound setup tokens for client Super Admins to initialize their password.
    
    SECURITY RATIONALE:
    Only SHA-256 hashes of generated setup tokens are stored in the database (`token` field).
    Raw tokens are sent exclusively in approval emails to prevent account compromise if the DB is read.
    """
    __tablename__ = "setup_invites"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False
    )
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    token: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    # Relationship to Master Organization
    organization: Mapped["Organization"] = relationship("Organization", back_populates="setup_invites")
