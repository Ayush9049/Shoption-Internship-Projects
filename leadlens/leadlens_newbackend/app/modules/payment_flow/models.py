import enum
from datetime import datetime, timezone
from typing import Optional, List
from sqlalchemy import String, Enum as SQLEnum, DateTime, ForeignKey, Integer, Numeric, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import MasterBase
from app.core.datetime_utils import now_ist


class BillingCycle(str, enum.Enum):
    MONTHLY = "monthly"
    SIX_MONTH = "six_month"
    YEARLY = "yearly"


class PlanStatus(str, enum.Enum):
    PUBLISHED = "published"
    DRAFT = "draft"
    ARCHIVED = "archived"


class GSTRate(MasterBase):
    """
    Master Database Model: gst_rates
    Stores platform fixed GST rates and treatments (e.g. GST 18%, GST 12%, Non-GST, Exempted).
    """
    __tablename__ = "gst_rates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    gst_treatment: Mapped[str] = mapped_column(String(100), nullable=False)
    company: Mapped[str] = mapped_column(String(100), nullable=False, default="LeadLens")
    value: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=18.0)
    is_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    # Relationships
    plans: Mapped[List["Plan"]] = relationship("Plan", back_populates="gst_rate")


class Plan(MasterBase):
    """
    Master Database Model: plans
    Stores subscription plan tiers available across the platform (e.g. Connect, Growth, Enterprise).
    """
    __tablename__ = "plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    tag: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    short_description: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    icon: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    status: Mapped[PlanStatus] = mapped_column(
        SQLEnum(PlanStatus, name="planstatus", native_enum=False),
        default=PlanStatus.PUBLISHED,
        nullable=False,
    )
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    gst_rate_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("gst_rates.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    # Relationships
    gst_rate: Mapped[Optional["GSTRate"]] = relationship("GSTRate", back_populates="plans", lazy="selectin")
    plan_features: Mapped[List["PlanFeature"]] = relationship(
        "PlanFeature", back_populates="plan", cascade="all, delete-orphan", lazy="selectin"
    )
    pricing_tiers: Mapped[List["PlanPricing"]] = relationship(
        "PlanPricing", back_populates="plan", cascade="all, delete-orphan", lazy="selectin"
    )


class Feature(MasterBase):
    """
    Master Database Model: features
    Stores system feature flags/keys that can be attached to subscription plans.
    """
    __tablename__ = "features"

    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    description: Mapped[str] = mapped_column(String(255), nullable=False)

    # Relationship
    plan_features: Mapped[List["PlanFeature"]] = relationship("PlanFeature", back_populates="feature")


class PlanFeature(MasterBase):
    """
    Master Database Junction Table: plan_features
    Maps which features belong to which subscription plan tier.
    Composite Primary Key: (plan_id, feature_key)
    """
    __tablename__ = "plan_features"

    plan_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("plans.id", ondelete="CASCADE"), primary_key=True
    )
    feature_key: Mapped[str] = mapped_column(
        String(100), ForeignKey("features.key", ondelete="CASCADE"), primary_key=True
    )

    # Relationships
    plan: Mapped["Plan"] = relationship("Plan", back_populates="plan_features")
    feature: Mapped["Feature"] = relationship("Feature", back_populates="plan_features", lazy="selectin")


class PlanPricing(MasterBase):
    """
    Master Database Model: plan_pricing
    Stores price per seat for each plan tier under different billing cycles.
    Composite Primary Key: (plan_id, billing_cycle)
    """
    __tablename__ = "plan_pricing"

    plan_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("plans.id", ondelete="CASCADE"), primary_key=True
    )
    billing_cycle: Mapped[BillingCycle] = mapped_column(
        SQLEnum(BillingCycle, name="billing_cycle_enum", native_enum=False), primary_key=True
    )
    price_per_seat: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)

    # Relationship
    plan: Mapped["Plan"] = relationship("Plan", back_populates="pricing_tiers")


class SubscriptionStatus(str, enum.Enum):
    PENDING = "pending"
    ACTIVE = "active"
    EXPIRED = "expired"
    CANCELLED = "cancelled"


class PaymentStatus(str, enum.Enum):
    PENDING = "pending"
    SUCCESS = "success"
    FAILED = "failed"


class Subscription(MasterBase):
    """
    Master Database Model: subscriptions
    Stores current subscription state and billing period for each organization.
    """
    __tablename__ = "subscriptions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("organizations.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    status: Mapped[SubscriptionStatus] = mapped_column(
        SQLEnum(SubscriptionStatus, name="subscriptionstatus", native_enum=False),
        default=SubscriptionStatus.PENDING,
        nullable=False
    )
    period_start: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    period_end: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    # Relationships
    organization: Mapped["Organization"] = relationship("Organization", back_populates="subscription")
    payments: Mapped[List["Payment"]] = relationship(
        "Payment", back_populates="subscription", cascade="all, delete-orphan", lazy="selectin"
    )


class Payment(MasterBase):
    """
    Master Database Model: payments
    Stores transactional payment records for organizations and subscription renewals.
    """
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False
    )
    subscription_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("subscriptions.id", ondelete="CASCADE"), nullable=False
    )
    amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    gateway: Mapped[str] = mapped_column(String(50), nullable=False)
    status: Mapped[PaymentStatus] = mapped_column(
        SQLEnum(PaymentStatus, name="paymentstatus", native_enum=False),
        default=PaymentStatus.SUCCESS,
        nullable=False
    )
    paid_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )
    invoice_no: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )

    # Relationships
    subscription: Mapped["Subscription"] = relationship("Subscription", back_populates="payments")
    organization: Mapped["Organization"] = relationship("Organization")


class OrganizationPlanQuota(MasterBase):
    """
    Master Database Model: organization_plan_quotas
    Tracks allocated seats per plan for each organization purchased during checkout.
    """
    __tablename__ = "organization_plan_quotas"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    plan_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("plans.id", ondelete="CASCADE"), nullable=False, index=True
    )
    allocated_seats: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    # Relationships
    organization: Mapped["Organization"] = relationship("Organization", back_populates="plan_quotas")
    plan: Mapped["Plan"] = relationship("Plan", lazy="selectin")


class Cart(MasterBase):
    """
    Master Database Model: carts
    Stores persistent shopping cart sessions for prospective clients on leadlens.in.
    """
    __tablename__ = "carts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cart_token: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    billing_cycle: Mapped[BillingCycle] = mapped_column(
        SQLEnum(BillingCycle, name="billing_cycle_enum", native_enum=False),
        default=BillingCycle.MONTHLY,
        nullable=False,
    )
    coupon_code: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    referral_code: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    # Relationships
    items: Mapped[List["CartItem"]] = relationship(
        "CartItem", back_populates="cart", cascade="all, delete-orphan", lazy="selectin"
    )


class CartItem(MasterBase):
    """
    Master Database Model: cart_items
    Stores individual plan selections and seat quantities within a shopping cart.
    """
    __tablename__ = "cart_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cart_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("carts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    plan_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("plans.id", ondelete="CASCADE"), nullable=False, index=True
    )
    quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

    # Relationships
    cart: Mapped["Cart"] = relationship("Cart", back_populates="items")
    plan: Mapped["Plan"] = relationship("Plan", lazy="selectin")



