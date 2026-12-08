import enum
from datetime import datetime
from typing import Optional, List
from sqlalchemy import String, DateTime, Integer, Numeric, Boolean, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import MasterBase
from app.core.datetime_utils import now_ist, to_ist


class DiscountType(str, enum.Enum):
    PERCENTAGE = "percentage"
    AMOUNT = "amount"


class DiscountTarget(str, enum.Enum):
    GRAND_TOTAL = "grand_total"
    NET_TOTAL = "net_total"


class CustomerGroup(str, enum.Enum):
    ALL = "all"
    NEW_CUSTOMERS = "new_customers"
    EXISTING_CUSTOMERS = "existing_customers"


class Coupon(MasterBase):
    """
    Master Database Model: coupons
    Stores promotional discount coupons created in LeadLens Console.
    Used platform-wide across checkout carts and plan renewals.
    """
    __tablename__ = "coupons"
    __table_args__ = (
        Index("ix_coupons_code_enabled", "coupon_code", "is_enabled"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    coupon_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    coupon_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    coupon_description: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Discount Configuration
    discount_type: Mapped[str] = mapped_column(String(20), default=DiscountType.PERCENTAGE.value, nullable=False)
    discount_value: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    max_discount_amount: Mapped[Optional[float]] = mapped_column(Numeric(10, 2), nullable=True)
    apply_discount_on: Mapped[str] = mapped_column(String(20), default=DiscountTarget.GRAND_TOTAL.value, nullable=False)

    # Order Conditions
    min_order_amount: Mapped[float] = mapped_column(Numeric(10, 2), default=0.0, nullable=False)
    min_quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    max_quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # Customer & Usage Conditions
    applicable_customer_group: Mapped[str] = mapped_column(String(50), default="all", nullable=False)
    applicable_plans: Mapped[str] = mapped_column(String(255), default="all", nullable=False)
    valid_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    valid_till: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    max_usage_global: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    usage_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    per_user_limit: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    created_by: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False)

    # Relationships
    usages: Mapped[List["CouponUsage"]] = relationship("CouponUsage", back_populates="coupon", cascade="all, delete-orphan", lazy="selectin")

    @property
    def computed_status(self) -> str:
        """Dynamically computes the live coupon status: 'active', 'scheduled', or 'expired'."""
        now = now_ist()
        v_from = to_ist(self.valid_from)
        v_till = to_ist(self.valid_till)
        if not self.is_enabled:
            return "expired"
        if v_from and now < v_from:
            return "scheduled"
        if v_till and now > v_till:
            return "expired"
        if self.max_usage_global is not None and self.usage_count >= self.max_usage_global:
            return "expired"
        return "active"

    @property
    def discount_label(self) -> str:
        """Formatted display string, e.g. '10% OFF' or '₹500 OFF'."""
        val = int(self.discount_value) if float(self.discount_value) == int(self.discount_value) else float(self.discount_value)
        if str(self.discount_type).lower() == "percentage":
            return f"{val}% OFF"
        return f"₹{val} OFF"

    @property
    def validity_label(self) -> str:
        """Formatted display string, e.g. '01 Sep – 01 Dec 2026'."""
        v_from = to_ist(self.valid_from)
        v_till = to_ist(self.valid_till)
        if v_from and v_till:
            return f"{v_from.strftime('%d %b')} – {v_till.strftime('%d %b %Y')}"
        return ""


class CouponUsage(MasterBase):
    """
    Master Database Model: coupon_usages
    Tracks each redemption of a coupon code for per-user limits and order audit trails.
    """
    __tablename__ = "coupon_usages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    coupon_id: Mapped[int] = mapped_column(Integer, ForeignKey("coupons.id", ondelete="CASCADE"), nullable=False, index=True)
    user_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    organization_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    order_amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    discount_amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    used_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)

    coupon: Mapped["Coupon"] = relationship("Coupon", back_populates="usages")
