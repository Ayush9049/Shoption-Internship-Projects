import enum
from datetime import datetime, timezone
from typing import List, TYPE_CHECKING
from sqlalchemy import String, Enum as SQLEnum, DateTime, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import MasterBase
from app.core.datetime_utils import now_ist

if TYPE_CHECKING:
    from app.modules.registration.models import RegistrationRequest


class OwnerRole(str, enum.Enum):
    OWNER = "owner"
    REVIEWER = "reviewer"


class OwnerUser(MasterBase):
    """
    Master Database Model: owner_users
    Represents internal staff / administrators of the LeadLens SaaS platform.
    Has full authority over client registration approval, rejection, and provisioning.
    """
    __tablename__ = "owner_users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[OwnerRole] = mapped_column(
        SQLEnum(OwnerRole), default=OwnerRole.REVIEWER, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    # Relationship to registration requests reviewed by this owner user
    reviewed_requests: Mapped[List["RegistrationRequest"]] = relationship(
        "RegistrationRequest", back_populates="reviewer"
    )
