import enum
from datetime import datetime, timezone
from typing import Optional, List, TYPE_CHECKING
from sqlalchemy import String, Enum as SQLEnum, DateTime, ForeignKey, Integer, Boolean, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import MasterBase
from app.core.datetime_utils import now_ist
from app.modules.payment_flow.models import BillingCycle

if TYPE_CHECKING:
    from app.modules.registration.models import RegistrationRequest
    from app.modules.setup.models import SetupInvite
    from app.modules.payment_flow.models import Subscription, OrganizationPlanQuota
    from app.modules.owner_portal.models import OwnerUser


class OrganizationStatus(str, enum.Enum):
    SETUP = "setup"
    ACTIVE = "active"
    SUSPENDED = "suspended"


class ProvisioningStatus(str, enum.Enum):
    PENDING = "pending"
    PROVISIONING = "provisioning"
    READY = "ready"
    FAILED = "failed"


class Organization(MasterBase):
    """
    Master Database Model: organizations
    Represents a tenant organization within LeadLens.
    The primary key `id` of this table serves as the global `tenant_id`.
    """
    __tablename__ = "organizations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    org_name: Mapped[str] = mapped_column(String(255), nullable=False)
    legal_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    business_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    industry: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    cin: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    pan: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    gst_number: Mapped[str] = mapped_column(String(50), nullable=False)
    website: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # Registered Address fields
    address_line_1: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    address_line_2: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    state: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    pincode: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    country: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    org_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    webhook_secret: Mapped[Optional[str]] = mapped_column(String(255), unique=True, nullable=True, index=True)
    status: Mapped[OrganizationStatus] = mapped_column(
        SQLEnum(OrganizationStatus), default=OrganizationStatus.SETUP, nullable=False, index=True
    )
    registration_request_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("registration_requests.id", ondelete="RESTRICT"), unique=True, nullable=False
    )
    billing_cycle: Mapped[Optional[BillingCycle]] = mapped_column(
        SQLEnum(BillingCycle, name="billing_cycle_enum", native_enum=False), nullable=True
    )
    verification_status: Mapped[str] = mapped_column(String(50), default="pending", nullable=False)
    plan_assignment_locked: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    verified_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("owner_users.id", ondelete="SET NULL"), nullable=True
    )
    rejection_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    rejected_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    rejected_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("owner_users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    # Relationships
    registration_request: Mapped["RegistrationRequest"] = relationship("RegistrationRequest", back_populates="organization")
    tenant_database: Mapped[Optional["TenantDatabase"]] = relationship("TenantDatabase", back_populates="organization", uselist=False)
    setup_invites: Mapped[List["SetupInvite"]] = relationship("SetupInvite", back_populates="organization")
    subscription: Mapped[Optional["Subscription"]] = relationship("Subscription", back_populates="organization", uselist=False)
    plan_quotas: Mapped[List["OrganizationPlanQuota"]] = relationship(
        "OrganizationPlanQuota", back_populates="organization", cascade="all, delete-orphan", lazy="selectin"
    )


class TenantDatabase(MasterBase):
    """
    Master Database Model: tenant_databases
    Stores physical database host connection details and provisioning status for each tenant.
    """
    __tablename__ = "tenant_databases"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("organizations.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    db_server: Mapped[str] = mapped_column(String(255), nullable=False)
    db_name: Mapped[str] = mapped_column(String(255), nullable=False)
    provisioning_status: Mapped[ProvisioningStatus] = mapped_column(
        SQLEnum(ProvisioningStatus), default=ProvisioningStatus.PENDING, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    # Relationship
    organization: Mapped["Organization"] = relationship("Organization", back_populates="tenant_database")


from app.modules.registration.models import RegistrationRequest
from app.modules.setup.models import SetupInvite
from app.modules.payment_flow.models import Subscription
