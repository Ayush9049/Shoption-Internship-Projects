import enum
from datetime import datetime
from typing import Optional, List
from sqlalchemy import String, DateTime, Integer, Numeric, Boolean, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import MasterBase
from app.core.datetime_utils import now_ist, to_ist


class RewardType(str, enum.Enum):
    PERCENTAGE = "percentage"
    FIXED_AMOUNT = "fixed_amount"
    AMOUNT = "amount"


class ReferralProgram(MasterBase):
    """
    Master Database Model: referral_programs
    Stores custom promotional referral programs created in LeadLens Console.
    Contains dual reward rules for Referrer and Invitee.
    """
    __tablename__ = "referral_programs"
    __table_args__ = (
        Index("ix_referral_programs_code_enabled", "referral_code", "is_enabled"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    program_name: Mapped[str] = mapped_column(String(100), nullable=False)
    referral_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    program_description: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # Referrer Reward
    referrer_reward_type: Mapped[str] = mapped_column(String(20), default=RewardType.PERCENTAGE.value, nullable=False)
    referrer_reward_value: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)

    # Invitee Reward
    invitee_reward_type: Mapped[str] = mapped_column(String(20), default=RewardType.PERCENTAGE.value, nullable=False)
    invitee_reward_value: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)

    # Conditions & Limits
    applicable_plans: Mapped[str] = mapped_column(String(255), default="all", nullable=False)
    valid_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    valid_till: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    max_uses_per_referrer: Mapped[Optional[int]] = mapped_column(Integer, default=10, nullable=True)
    total_program_limit: Mapped[Optional[int]] = mapped_column(Integer, default=500, nullable=True)
    total_referrals: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    conversions_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_rewards_given: Mapped[float] = mapped_column(Numeric(10, 2), default=0.0, nullable=False)

    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_by: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False)

    # Relationships
    conversions: Mapped[List["ReferralConversion"]] = relationship(
        "ReferralConversion", back_populates="program", cascade="all, delete-orphan", lazy="selectin"
    )

    @property
    def computed_status(self) -> str:
        """Dynamically computes the live referral status: 'active', 'scheduled', or 'expired'."""
        now = now_ist()
        v_from = to_ist(self.valid_from)
        v_till = to_ist(self.valid_till)
        if not self.is_enabled:
            return "expired"
        if v_from and now < v_from:
            return "scheduled"
        if v_till and now > v_till:
            return "expired"
        if self.total_program_limit is not None and self.conversions_count >= self.total_program_limit:
            return "expired"
        return "active"

    @property
    def referrer_reward_label(self) -> str:
        """Display label, e.g. '20% OFF' or '₹500 Credit'."""
        val = int(self.referrer_reward_value) if float(self.referrer_reward_value) == int(self.referrer_reward_value) else float(self.referrer_reward_value)
        if str(self.referrer_reward_type).lower() == "percentage":
            return f"{val}% OFF"
        return f"₹{val:,} Credit"

    @property
    def invitee_reward_label(self) -> str:
        """Display label, e.g. '20% OFF' or '15% Discount'."""
        val = int(self.invitee_reward_value) if float(self.invitee_reward_value) == int(self.invitee_reward_value) else float(self.invitee_reward_value)
        if str(self.invitee_reward_type).lower() == "percentage":
            return f"{val}% OFF"
        return f"₹{val:,} Discount"

    @property
    def reward_for_referrer(self) -> str:
        """Table column label e.g. '20% Discount' or '₹500 Credit'."""
        val = int(self.referrer_reward_value) if float(self.referrer_reward_value) == int(self.referrer_reward_value) else float(self.referrer_reward_value)
        if str(self.referrer_reward_type).lower() == "percentage":
            return f"{val}% Discount"
        return f"₹{val:,} Credit"

    @property
    def reward_for_invitee(self) -> str:
        """Table column label e.g. '20% Discount' or '15% Discount'."""
        val = int(self.invitee_reward_value) if float(self.invitee_reward_value) == int(self.invitee_reward_value) else float(self.invitee_reward_value)
        if str(self.invitee_reward_type).lower() == "percentage":
            return f"{val}% Discount"
        return f"₹{val:,} Discount"


    @property
    def validity_label(self) -> str:
        """Formatted display string, e.g. '01 Sep – 31 Dec 2026'."""
        v_from = to_ist(self.valid_from)
        v_till = to_ist(self.valid_till)
        if v_from and v_till:
            return f"{v_from.strftime('%d %b')} – {v_till.strftime('%d %b %Y')}"
        return ""


class ReferralConversion(MasterBase):
    """
    Master Database Model: referral_conversions
    Tracks each successful conversion/signup via a referral program.
    """
    __tablename__ = "referral_conversions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    program_id: Mapped[int] = mapped_column(Integer, ForeignKey("referral_programs.id", ondelete="CASCADE"), nullable=False, index=True)
    referrer_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    invitee_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    order_amount: Mapped[float] = mapped_column(Numeric(10, 2), default=0.0, nullable=False)
    referrer_reward_amount: Mapped[float] = mapped_column(Numeric(10, 2), default=0.0, nullable=False)
    invitee_discount_amount: Mapped[float] = mapped_column(Numeric(10, 2), default=0.0, nullable=False)
    converted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_ist, nullable=False)

    program: Mapped["ReferralProgram"] = relationship("ReferralProgram", back_populates="conversions")
