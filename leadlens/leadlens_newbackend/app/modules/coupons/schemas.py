from datetime import datetime
from typing import Optional, List, Any, Union
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.core.datetime_utils import ISTDateTime


class OrderConditionsSchema(BaseModel):
    min_order_amount: Optional[float] = Field(0.0, ge=0, description="Minimum order value to use the coupon")
    min_quantity: Optional[int] = Field(0, ge=0, description="Minimum quantity")
    max_quantity: Optional[int] = Field(0, ge=0, description="Maximum quantity")


class CustomerConditionsSchema(BaseModel):
    applicable_customer_group: str = Field("all", description="Customer group: 'all', 'new_customers', 'existing_customers'")
    applicable_plans: Optional[Union[str, List[Union[int, str]]]] = Field("all", description="'all', 'renewal', or list of plan IDs")
    valid_from: datetime = Field(..., description="Start of validity period")
    valid_till: datetime = Field(..., description="End of validity period")
    max_usage_global: Optional[int] = Field(None, ge=1, description="Total number of times coupon can be used across all customers")
    usage_count: Optional[int] = Field(0, ge=0, description="Current usage count, defaults to 0")
    per_user_limit: Optional[int] = Field(1, ge=1, description="Max usage per customer")


class CouponCreateRequest(BaseModel):
    coupon_code: str = Field(..., min_length=2, max_length=50, description="Unique code customers enter (e.g. WELCOME10NOV26)")
    coupon_name: Optional[str] = Field(None, max_length=100, description="Optional display name (defaults to coupon_code if omitted)")
    coupon_description: Optional[str] = Field(None, max_length=255, description="Brief description of discount rules and conditions")
    is_enabled: bool = Field(True, description="Make this coupon active for customers")

    discount_type: str = Field("percentage", pattern="^(percentage|amount)$", description="'percentage' or 'amount'")
    discount_value: float = Field(..., gt=0, description="Discount percentage (e.g. 10) or fixed amount (e.g. 500)")
    max_discount_amount: Optional[float] = Field(None, ge=0, description="Maximum discount amount for percentage discounts (e.g. 500)")
    apply_discount_on: str = Field("grand_total", pattern="^(grand_total|net_total)$", description="'grand_total' or 'net_total'")

    # Optional nested or flat conditions
    order_conditions: Optional[OrderConditionsSchema] = None
    customer_conditions: Optional[CustomerConditionsSchema] = None

    # Flat fallback fields if frontend submits flat structure
    min_order_amount: Optional[float] = Field(None, ge=0)
    min_quantity: Optional[int] = Field(None, ge=0)
    max_quantity: Optional[int] = Field(None, ge=0)
    applicable_customer_group: Optional[str] = None
    applicable_plans: Optional[Union[str, List[Union[int, str]]]] = None
    valid_from: Optional[datetime] = None
    valid_till: Optional[datetime] = None
    max_usage_global: Optional[int] = Field(None, ge=1)
    usage_count: Optional[int] = Field(0, ge=0)
    per_user_limit: Optional[int] = Field(None, ge=1)

    @model_validator(mode="before")
    @classmethod
    def resolve_aliases_and_nesting(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data

        # Map 'discount' alias to 'discount_value'
        if "discount" in data and "discount_value" not in data:
            data["discount_value"] = data["discount"]

        # If coupon_name is omitted (as in the UI form), default it to coupon_code
        if not data.get("coupon_name") and data.get("coupon_code"):
            data["coupon_name"] = str(data["coupon_code"]).strip()

        # Unpack order_conditions if provided
        oc = data.get("order_conditions") or {}
        if isinstance(oc, dict):
            if "min_order_amount" not in data and "min_order_amount" in oc:
                data["min_order_amount"] = oc["min_order_amount"]
            if "min_quantity" not in data and "min_quantity" in oc:
                data["min_quantity"] = oc["min_quantity"]
            if "max_quantity" not in data and "max_quantity" in oc:
                data["max_quantity"] = oc["max_quantity"]

        # Unpack customer_conditions if provided
        cc = data.get("customer_conditions") or {}
        if isinstance(cc, dict):
            for k in ["applicable_customer_group", "applicable_plans", "valid_from", "valid_till", "max_usage_global", "usage_count", "per_user_limit"]:
                if k not in data and k in cc:
                    data[k] = cc[k]

        return data


class CouponCreateResponse(BaseModel):
    """
    Response model for the 'Coupon Created Successfully!' modal in LEADLENS CONSOLE.
    Directly binds to the modal UI card with Code, Discount, Validity, Status, and Share Link.
    """
    model_config = ConfigDict(from_attributes=True)

    id: int
    coupon_code: str
    coupon_name: Optional[str] = None
    coupon_description: Optional[str] = None
    discount_type: str
    discount_value: float
    max_discount_amount: Optional[float] = None
    discount_label: str
    valid_from: ISTDateTime
    valid_till: ISTDateTime
    validity_label: str
    status: str
    is_enabled: bool
    max_usage_global: Optional[int] = None
    usage_count: int = 0
    per_user_limit: int = 1
    share_link: str
    message: str = "Your coupon code has been created and is ready to be shared with customers."


class CouponMetricsSchema(BaseModel):
    """Counts powering the 4 Metric Cards and the Status Tabs in LeadLens Console."""
    total_coupons: int = Field(0, description="Total count across all coupons")
    active: int = Field(0, description="Count of active coupons")
    scheduled: int = Field(0, description="Count of scheduled coupons")
    expired: int = Field(0, description="Count of expired / depleted coupons")


class CouponTableItem(BaseModel):
    """Row item in the Coupon & Referral list table."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    coupon_code: str
    coupon_name: str
    coupon_description: Optional[str] = None
    discount: str  # e.g. "10% Off" or "₹500 Off"
    discount_type: str
    discount_value: float
    max_discount_amount: Optional[float] = None
    applicable_on: str  # e.g. "All Plans", "Plan Renewal", "Connect Plan"
    validity: str  # e.g. "01 Sep – 01 Dec 2026"
    valid_from: ISTDateTime
    valid_till: ISTDateTime
    usage: str  # e.g. "0/100"
    usage_count: int
    max_usage_global: Optional[int] = None
    per_user_limit: int = 1
    status: str  # "Active", "Scheduled", "Expired"
    is_enabled: bool
    share_link: str
    created_at: ISTDateTime


class CouponPaginationSchema(BaseModel):
    page: int
    per_page: int
    total: int
    total_pages: int
    has_next: bool
    has_prev: bool


class CouponListResponse(BaseModel):
    """
    Powers:
    1. 4 Metric Cards: Total Coupons, Active, Scheduled, Expired
    2. Status Tabs: All, Active, Scheduled, Expired
    3. Main Coupon Table with search, status filters & pagination
    """
    metrics: CouponMetricsSchema
    pagination: CouponPaginationSchema
    items: List[CouponTableItem]


class CouponStatusUpdateRequest(BaseModel):
    """
    Request payload to toggle or set active/inactive status.
    Can accept:
    - is_enabled: bool (True for active, False for inactive)
    - status: str ('active' or 'inactive')
    If neither is supplied (empty body), toggles the current state.
    """
    is_enabled: Optional[bool] = Field(None, description="Set True to activate, False to deactivate")
    status: Optional[str] = Field(None, description="Status string: 'active' or 'inactive'")


class CouponStatusUpdateResponse(BaseModel):
    id: int
    coupon_code: str
    is_enabled: bool
    status: str
    message: str


class CouponDeleteResponse(BaseModel):
    id: int
    coupon_code: str
    message: str = "Coupon deleted successfully"


class CouponDetailResponse(BaseModel):
    """
    Detailed coupon response model for 'View Coupon Details Screen' and 'Edit Coupon Form'.
    """
    model_config = ConfigDict(from_attributes=True)

    id: int
    coupon_code: str
    coupon_name: str
    coupon_description: Optional[str] = None
    is_enabled: bool
    status: str  # "Active", "Scheduled", "Expired"

    discount_type: str
    discount_value: float
    max_discount_amount: Optional[float] = None
    discount_label: str
    apply_discount_on: str

    order_conditions: OrderConditionsSchema
    customer_conditions: CustomerConditionsSchema

    validity_label: str
    share_link: str
    created_at: ISTDateTime
    updated_at: ISTDateTime



