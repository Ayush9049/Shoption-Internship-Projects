from datetime import datetime
from typing import Optional, List, Any, Union
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.core.datetime_utils import ISTDateTime


class ReferralCreateRequest(BaseModel):
    program_name: str = Field(..., min_length=2, max_length=100, description="Display name for the referral program")
    referral_code: str = Field(..., min_length=2, max_length=50, description="Unique referral code (e.g. REFER20)")
    program_description: Optional[str] = Field(None, max_length=255, description="Brief description of the referral program")

    referrer_reward_type: str = Field("percentage", pattern="^(percentage|fixed_amount|amount)$", description="'percentage' or 'fixed_amount'")
    referrer_reward_value: float = Field(..., gt=0, description="Reward value for referrer (e.g. 20 for 20% or 500 for ₹500)")

    invitee_reward_type: str = Field("percentage", pattern="^(percentage|fixed_amount|amount)$", description="'percentage' or 'fixed_amount'")
    invitee_reward_value: float = Field(..., gt=0, description="Reward value for invitee friend (e.g. 20 for 20% or 500 for ₹500)")

    applicable_plans: Optional[Union[str, List[str]]] = Field("all", description="'all' or list of plan names (Connect, Insight, etc.)")
    valid_from: datetime = Field(..., description="Start date of validity")
    valid_till: datetime = Field(..., description="End date of validity")

    max_uses_per_referrer: Optional[int] = Field(10, ge=1, description="Maximum conversions one referrer can achieve")
    total_program_limit: Optional[int] = Field(500, ge=1, description="Total maximum conversions across entire program")
    is_enabled: bool = Field(True, description="Make this referral program active")

    @model_validator(mode="before")
    @classmethod
    def normalize_aliases(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data

        # Normalize reward type aliases e.g. 'amount' -> 'fixed_amount'
        if data.get("referrer_reward_type") == "amount":
            data["referrer_reward_type"] = "fixed_amount"
        if data.get("invitee_reward_type") == "amount":
            data["invitee_reward_type"] = "fixed_amount"

        return data


class ReferralCreateResponse(BaseModel):
    """
    Response model matching the 'Referral Program Created!' modal in LeadLens Console:
    Directly binds to the modal UI card with Code, Referrer Reward, Invitee Reward, Validity, Status, and Share Link.
    """
    model_config = ConfigDict(from_attributes=True)

    id: int
    program_name: str
    referral_code: str
    program_description: Optional[str] = None

    referrer_reward_type: str
    referrer_reward_value: float
    referrer_reward_label: str

    invitee_reward_type: str
    invitee_reward_value: float
    invitee_reward_label: str

    applicable_plans: str
    valid_from: ISTDateTime
    valid_till: ISTDateTime
    validity_label: str

    status: str
    is_enabled: bool
    max_uses_per_referrer: Optional[int] = None
    total_program_limit: Optional[int] = None
    conversions_count: int = 0
    share_link: str
    message: str = "Your referral program is successfully created. You can now share the referral code and start tracking conversions."


class ReferralMetricsSchema(BaseModel):
    """Counts powering the 4 Metric Cards on Referral Program screen."""
    total_referrals: int = Field(0, description="Card 1: Total Referrals")
    successful_conversions: int = Field(0, description="Card 2: Successful Conversions")
    rewards_given: float = Field(0.0, description="Card 3: Rewards Given (numeric)")
    rewards_given_label: str = Field("₹0", description="Card 3: Formatted rewards given e.g. '₹18,000'")
    conversion_rate: float = Field(0.0, description="Card 4: Conversion Rate (numeric)")
    conversion_rate_label: str = Field("0%", description="Card 4: Formatted conversion rate e.g. '32%'")


class ReferralTableItem(BaseModel):
    """Row item in the Referral Program list table."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    referral_code: str
    program_name: str
    program_description: Optional[str] = None
    reward_for_referrer: str  # e.g. "20% Discount" or "₹500 Credit"
    reward_for_invitee: str   # e.g. "20% Discount" or "15% Discount"
    referrer_reward_label: str  # e.g. "20% OFF" or "₹500 Credit"
    invitee_reward_label: str   # e.g. "20% OFF" or "₹1,000 Discount"
    referrer_reward_type: str
    referrer_reward_value: float
    invitee_reward_type: str
    invitee_reward_value: float
    applicable_plans: str
    validity: str  # e.g. "01 Sep – 31 Dec 2026"
    valid_from: ISTDateTime
    valid_till: ISTDateTime
    conversions: int  # e.g. 12
    conversions_count: int
    total_referrals: int
    max_uses_per_referrer: Optional[int] = None
    total_program_limit: Optional[int] = None
    status: str  # "Active", "Scheduled", "Expired"
    is_enabled: bool
    share_link: str
    created_at: ISTDateTime


class ReferralPaginationSchema(BaseModel):
    page: int
    per_page: int
    total: int
    total_pages: int
    has_next: bool
    has_prev: bool


class ReferralListResponse(BaseModel):
    """
    Powers:
    1. 4 Metric Cards: Total Referrals, Successful Conversions, Rewards Given, Conversion Rate
    2. Referral Table with search, status filters & pagination
    """
    metrics: ReferralMetricsSchema
    pagination: ReferralPaginationSchema
    items: List[ReferralTableItem]


class ReferralDeleteResponse(BaseModel):
    id: int
    referral_code: str
    message: str = "Referral program deleted successfully"


class ReferralDetailResponse(BaseModel):
    """
    Detailed response model for 'View Referral Details Screen' and pre-filling the 'Edit Referral Form'.
    """
    model_config = ConfigDict(from_attributes=True)

    id: int
    program_name: str
    referral_code: str
    program_description: Optional[str] = None

    # Rewards configuration
    referrer_reward_type: str
    referrer_reward_value: float
    referrer_reward_label: str
    reward_for_referrer: str

    invitee_reward_type: str
    invitee_reward_value: float
    invitee_reward_label: str
    reward_for_invitee: str

    # Applicability & Validity
    applicable_plans: str
    valid_from: ISTDateTime
    valid_till: ISTDateTime
    validity_label: str

    max_uses_per_referrer: Optional[int] = None
    total_program_limit: Optional[int] = None
    is_enabled: bool
    status: str

    # Performance & Conversions tracking
    conversions: int = 0
    conversions_count: int = 0
    total_referrals: int = 0
    total_rewards_given: float = 0.0
    total_rewards_given_label: str = "₹0"
    conversion_rate: float = 0.0
    conversion_rate_label: str = "0%"

    share_link: str
    created_at: ISTDateTime
    updated_at: ISTDateTime



