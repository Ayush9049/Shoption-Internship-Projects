from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, ConfigDict, Field, EmailStr, model_validator
from app.modules.payment_flow.models import PlanStatus, BillingCycle


class FeatureItemResponse(BaseModel):
    """Available system feature/module for plan builder checkboxes."""
    key: str
    description: str

    model_config = ConfigDict(from_attributes=True)


class IconLibraryItem(BaseModel):
    """Icon representation from the built-in icon library."""
    key: str
    label: str
    category: Optional[str] = "general"

    model_config = ConfigDict(from_attributes=True)


class PlanIconUploadResponse(BaseModel):
    """Response returned upon uploading an icon to Blob Storage."""
    icon_url: str = Field(..., description="Public Blob / CDN URL of the uploaded icon")
    filename: str = Field(..., description="Original filename")
    is_cloud: bool = Field(..., description="True if stored in Azure Blob Storage, False if local storage")
    message: str = Field(default="Icon uploaded successfully to storage", description="Status message")


class PlanFeatureDetail(BaseModel):
    """Detailed feature representation attached to a plan."""
    key: str
    description: str

    model_config = ConfigDict(from_attributes=True)


class GSTRateResponse(BaseModel):
    id: int
    title: str
    gst_treatment: str
    company: str
    value: float
    is_enabled: bool

    model_config = ConfigDict(from_attributes=True)


class PlanCreateRequest(BaseModel):
    """Payload to create a new plan from the Owner Portal."""
    name: str = Field(..., min_length=2, max_length=100, description="Plan name (e.g. Connect)")
    tag: Optional[str] = Field(None, max_length=100, description="Optional tag / badge (e.g. Most Popular)")
    short_description: Optional[str] = Field(None, max_length=255, description="Short summary of the plan")
    icon: Optional[str] = Field(None, max_length=255, description="Icon library identifier or uploaded icon URL")
    status: PlanStatus = Field(default=PlanStatus.PUBLISHED, description="Plan publication status")
    display_order: int = Field(default=1, description="Sort order on pricing pages")
    currency: str = Field(default="INR", max_length=10, description="Billing currency (e.g. INR)")
    gst_rate_id: Optional[int] = Field(default=None, description="Optional ID of fixed GST rate to apply (defaults to GST 18%)")
    monthly_price: float = Field(..., ge=0, description="Monthly price per user / seat")
    yearly_price: float = Field(..., ge=0, description="Yearly price per user / seat")
    six_month_price: Optional[float] = Field(None, ge=0, description="Optional 6-month price per user")
    features: List[str] = Field(default_factory=list, description="List of feature keys included in this plan")


class PlanUpdateRequest(BaseModel):
    """Payload to update an existing plan from the Owner Portal."""
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    tag: Optional[str] = Field(None, max_length=100)
    short_description: Optional[str] = Field(None, max_length=255)
    icon: Optional[str] = Field(None, max_length=255)
    status: Optional[PlanStatus] = None
    display_order: Optional[int] = None
    currency: Optional[str] = None
    gst_rate_id: Optional[int] = Field(default=None, description="Optional ID of fixed GST rate to apply")
    monthly_price: Optional[float] = Field(None, ge=0)
    yearly_price: Optional[float] = Field(None, ge=0)
    six_month_price: Optional[float] = Field(None, ge=0)
    features: Optional[List[str]] = None


class PlanResponse(BaseModel):
    id: int
    name: str
    tag: Optional[str] = None
    short_description: Optional[str] = None
    icon: Optional[str] = None
    status: str = "published"
    display_order: int = 1
    currency: str = "INR"
    gst_rate_id: Optional[int] = None
    gst_rate: Optional[GSTRateResponse] = None
    monthly_price: Optional[float] = None
    yearly_price: Optional[float] = None
    yearly_savings_percent: Optional[int] = None
    features: List[str] = Field(default_factory=list, description="List of feature keys")
    feature_details: List[PlanFeatureDetail] = Field(default_factory=list, description="List of feature objects with descriptions")
    pricing: Dict[str, float] = Field(default_factory=dict, description="Pricing map (e.g. {'monthly': 499.0, 'yearly': 4990.0})")
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class TeamSummary(BaseModel):
    leader_id: int
    leader_name: str
    team_size: int

    model_config = ConfigDict(from_attributes=True)


class TeamMemberResponse(BaseModel):
    id: int
    full_name: str
    designation_title: Optional[str] = None
    plan_id: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


class AssignTeamPlanRequest(BaseModel):
    plan_id: int
    included_user_ids: List[int]


class UserPlanRow(BaseModel):
    id: int
    full_name: str
    designation_title: Optional[str] = None
    plan_id: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


class SetUserPlanRequest(BaseModel):
    plan_id: Optional[int] = None


class PlanQuotaOverviewItem(BaseModel):
    """Active plan quota summary card for the Plan Assignment screen."""
    plan_id: int
    name: str
    tag: Optional[str] = "Active"
    icon: Optional[str] = "box"
    description: Optional[str] = None
    status: str = "Active"
    billing_cycle: str = "Annual"
    plan_activated_on: Optional[datetime] = None
    next_renewal_on: Optional[datetime] = None
    total_seats: int
    assigned_seats: int
    available_seats: int
    features: List[str] = Field(default_factory=list)
    auto_renewal: bool = True


class PlanQuotasOverviewResponse(BaseModel):
    """Container for active plan quotas and summary metrics."""
    total_active_plans: int
    total_plans: Optional[int] = None
    total_allocated_seats: int
    total_assigned_seats: int
    total_available_seats: int
    active_plans: List[PlanQuotaOverviewItem]
    plans: Optional[List[PlanQuotaOverviewItem]] = None


class AssignedPlanTag(BaseModel):
    """Tag representing an assigned plan."""
    plan_id: int
    name: str


class UserPlanAssignmentItem(BaseModel):
    """Employee row in the Plan Assignment table."""
    id: int
    full_name: str
    email: str
    role: str
    designation_id: Optional[int] = None
    designation_title: Optional[str] = None
    plan_id: Optional[int] = None
    plan_name: Optional[str] = None
    assigned_plans: List[AssignedPlanTag] = Field(default_factory=list)


class UserPlanAssignmentPaginatedResponse(BaseModel):
    """Paginated user plan assignment list matching UI table."""
    items: List[UserPlanAssignmentItem]
    users: Optional[List[UserPlanAssignmentItem]] = None
    total: int
    total_users: Optional[int] = None
    page: int
    page_size: int
    total_pages: int


class BulkAssignPlanRequest(BaseModel):
    """Payload to assign a plan to multiple selected users at once."""
    user_ids: List[int] = Field(..., min_length=1, description="List of user IDs to assign the plan to")
    plan_id: Optional[int] = Field(None, description="Plan ID to assign (or null to clear plan assignment)")
    plan_ids: Optional[List[int]] = Field(None, description="Optional list of plan IDs")

    @model_validator(mode="before")
    @classmethod
    def resolve_plan_ids(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "plan_ids" in data and data["plan_ids"] and data.get("plan_id") is None:
                data["plan_id"] = data["plan_ids"][0]
        return data


class BulkAssignPlanResponse(BaseModel):
    """Response returned upon successful bulk plan assignment."""
    message: str
    assigned_count: int
    plan_id: Optional[int] = None
    plan_name: Optional[str] = None
    total_seats: Optional[int] = None
    assigned_seats: Optional[int] = None
    available_seats: Optional[int] = None
    updated_user_ids: List[int] = Field(default_factory=list)


# ==============================================================================
# PLAN RENEWAL SCHEMAS (Admin Portal / My Products)
# ==============================================================================

class RenewalDurationOption(BaseModel):
    """Duration choice card in the Renew Plan modal (Annual, 6 Months, Monthly)."""
    billing_cycle: str  # "yearly", "six_month", "monthly"
    title: str          # "Annual", "6 Months", "Monthly"
    price_per_user: float
    savings_percent: Optional[int] = None
    badge: Optional[str] = None  # e.g. "Save 17%"
    is_selected: bool = False


class PlanRenewalPreviewResponse(BaseModel):
    """Dynamic preview payload powering the Renew Plan modal."""
    plan_id: int
    name: str
    tag: Optional[str] = "Active"
    icon: Optional[str] = "phone"
    description: Optional[str] = None
    status: str = "Active"
    current_seats: int
    assigned_seats: int
    current_expiry: Optional[datetime] = None
    selected_billing_cycle: str
    selected_seats: int
    new_expiry: Optional[datetime] = None
    durations: List[RenewalDurationOption] = Field(default_factory=list)
    # Price breakdown summary
    price_per_user: float
    base_subtotal: float
    discount_percent: float = 0.0
    discount_amount: float = 0.0
    net_taxable_amount: float
    tax_rate: float = 18.0
    tax_amount: float = 0.0
    total_payable: float


class PlanRenewalRequest(BaseModel):
    """Payload to trigger plan renewal."""
    billing_cycle: BillingCycle = Field(default=BillingCycle.YEARLY, description="Renewal duration: monthly, six_month, yearly")
    seats: Optional[int] = Field(None, ge=1, description="Number of user seats to renew (defaults to current allocated seats)")
    destination: str = Field(default="cart", description="'cart' to redirect to cart checkout, or 'direct' for immediate payment/extension")
    cart_token: Optional[str] = Field(None, description="Optional existing cart token")


class PlanRenewalResponse(BaseModel):
    """Response returned upon initiating or completing renewal."""
    message: str
    plan_id: int
    plan_name: str
    billing_cycle: str
    seats: int
    destination: str
    cart_token: Optional[str] = None
    checkout_url: Optional[str] = None
    subscription_status: Optional[str] = None
    period_start: Optional[datetime] = None
    period_end: Optional[datetime] = None
    invoice_no: Optional[str] = None
    total_amount: Optional[float] = None




class PlanBreakdownItem(BaseModel):
    plan_id: int
    plan_name: str
    user_count: int
    price_per_seat: float
    subtotal: float


class BillingPreviewResponse(BaseModel):
    billing_cycle: str
    breakdown: List[PlanBreakdownItem]
    unassigned_user_count: int
    total: float


class MockCheckoutRequest(BaseModel):
    amount: float


class MockCheckoutResponse(BaseModel):
    message: str
    subscription_status: str
    period_start: Optional[datetime] = None
    period_end: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class SubscriptionStatusResponse(BaseModel):
    organization_id: int
    org_name: str
    org_status: str
    subscription_status: str
    period_start: Optional[datetime] = None
    period_end: Optional[datetime] = None
    billing_cycle: str
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


# ==============================================================================
# CART & CHECKOUT SCHEMAS (leadlens.in public pricing & onboarding)
# ==============================================================================

class CartItemInput(BaseModel):
    """User-selected plan item and seat count for cart."""
    plan_id: int = Field(..., description="ID of subscription plan")
    quantity: int = Field(default=1, ge=0, description="Number of user seats / licenses")


class CartCalculateRequest(BaseModel):
    """Payload to calculate breakdown, discounts, GST, and totals for cart or checkout."""
    billing_cycle: BillingCycle = Field(default=BillingCycle.MONTHLY, description="Billing cycle: monthly or yearly")
    items: List[CartItemInput] = Field(default_factory=list, description="List of plan selections with seat counts")
    coupon_code: Optional[str] = Field(None, description="Optional discount code (e.g. LEAD20)")
    referral_code: Optional[str] = Field(None, description="Optional referral benefit code (e.g. REF123)")


class CartCalculatedItem(BaseModel):
    """Breakdown of an individual plan in the calculated cart."""
    plan_id: int
    name: str
    tag: Optional[str] = None
    icon: Optional[str] = None
    quantity: int
    unit_price: float
    total: float
    is_usage_based: bool = False
    usage_rates: Optional[Dict[str, float]] = None
    gst_rate: Optional[float] = 18.0
    gst_title: Optional[str] = "GST 18%"
    gst_amount: Optional[float] = 0.0


class CartCalculateResponse(BaseModel):
    """Computed pricing response matching the Your Cart and Checkout order summary."""
    billing_cycle: str
    items: List[CartCalculatedItem]
    plan_subtotal: float
    duration_discount: float = 0.0
    duration_discount_percent: float = 0.0
    duration_discount_message: Optional[str] = None
    coupon_code: Optional[str] = None
    coupon_discount: float = 0.0
    coupon_message: Optional[str] = None
    referral_code: Optional[str] = None
    referral_discount: float = 0.0
    referral_message: Optional[str] = None
    total_discount: float = 0.0
    net_taxable_amount: float
    taxes_gst: Optional[float] = None
    taxes_gst_18: float
    total_monthly: float
    total_amount: float


class CartSaveRequest(BaseModel):
    """Payload to create or update persistent cart in Master DB."""
    cart_token: Optional[str] = Field(None, description="Optional existing cart_token to update; omit to create new")
    email: Optional[EmailStr] = Field(None, description="Optional customer email associated with cart")
    billing_cycle: BillingCycle = Field(default=BillingCycle.MONTHLY)
    items: List[CartItemInput] = Field(default_factory=list, description="Cart plan items and quantities")
    coupon_code: Optional[str] = None
    referral_code: Optional[str] = None


class CartItemModifyRequest(BaseModel):
    """Payload to add or modify a specific item's quantity in a saved cart."""
    plan_id: int = Field(..., description="Plan ID")
    quantity: int = Field(..., ge=1, description="Quantity / seat count")


class CartResponse(CartCalculateResponse):
    """Full persistent cart response including database token and timestamps."""
    cart_token: str
    email: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class PublicCheckoutRequest(BaseModel):
    """Complete checkout submission from public checkout page."""
    cart_token: Optional[str] = Field(None, description="Optional saved cart token; if provided, loads items & discounts from DB")
    org_name: str = Field(..., min_length=2, max_length=255, description="Client company / organization name")
    legal_name: Optional[str] = Field(None, max_length=255)
    gst_number: Optional[str] = Field(None, description="Optional 15-char GSTIN")
    contact_name: str = Field(..., min_length=2, max_length=255, description="Primary admin contact full name")
    email: EmailStr = Field(..., description="Official contact/billing email")
    phone: str = Field(..., min_length=7, max_length=50, description="Contact phone number")
    address_line_1: Optional[str] = Field(None, max_length=255)
    address_line_2: Optional[str] = Field(None, max_length=255)
    city: Optional[str] = Field(None, max_length=100)
    state: Optional[str] = Field(None, max_length=100)
    pincode: Optional[str] = Field(None, max_length=20)
    country: Optional[str] = Field(default="India", max_length=100)
    billing_cycle: BillingCycle = Field(default=BillingCycle.MONTHLY)
    items: List[CartItemInput] = Field(default_factory=list, description="Selected plans and seat quantities (or loaded from cart_token)")
    coupon_code: Optional[str] = None
    referral_code: Optional[str] = None
    payment_method: str = Field(default="card", description="Payment method: card, upi, netbanking")
    enable_autopay: bool = Field(default=False, description="Enable AutoPay recurring renew")



class PublicCheckoutResponse(BaseModel):
    """Response returned upon successful mock checkout and tenant DB creation."""
    organization_id: int
    org_code: str
    invoice_no: str
    amount_paid: float
    status: str = "success"
    verification_status: str = "pending"
    plan_assignment_locked: bool = True
    tenant_db_name: str
    message: str
    items_breakdown: List[CartCalculatedItem]


class SubscribedProductItem(BaseModel):
    """Product subscription item displayed in the 'My Products' portal."""
    plan_id: int
    name: str
    tag: Optional[str] = None
    icon: Optional[str] = None
    description: Optional[str] = None
    seats: int
    billing_cycle: str
    status: str
    badge: str
    status_message: str
    can_assign: bool


class TransactionItem(BaseModel):
    """Transaction item displayed in recent transactions with invoice download link."""
    transaction_id: str
    date: datetime
    products: str
    amount: float
    status: str
    invoice_no: str
    invoice_download_url: str


class AccountReviewStatus(BaseModel):
    """Under review or verified status banner."""
    badge: str
    title: str
    message: str


class AccountStats(BaseModel):
    """Summary statistics for top bar."""
    active_plans_count: int
    total_users: int
    next_renewal: Optional[datetime] = None


class OrganizationAccountSummary(BaseModel):
    """Organization metadata summary."""
    id: int
    name: str
    org_code: str
    is_verified: bool
    verification_status: str
    plan_assignment_locked: bool
    rejection_reason: Optional[str] = None
    rejected_at: Optional[datetime] = None
    password_set: bool
    admin_dashboard_url: str


class OnboardingStatusResponse(BaseModel):
    """
    Consolidated response for 'leadlens.in' client portal:
    Supports drop-off resume and 'My Products' post-checkout review view.
    """
    stage: str  # "UNDER_REVIEW", "ACTIVE", "REJECTED", "CHECKOUT_PENDING", "PLAN_SELECTION_PENDING", "NOT_REGISTERED"
    resume_step: Optional[str] = None  # "MY_PRODUCTS", "REJECTED", "CART_CHECKOUT", "CHOOSE_PLANS", "REGISTER"
    message: Optional[str] = None
    rejection_reason: Optional[str] = None
    organization: Optional[OrganizationAccountSummary] = None
    review_status: Optional[AccountReviewStatus] = None
    stats: Optional[AccountStats] = None
    subscribed_products: List[SubscribedProductItem] = Field(default_factory=list)
    recent_transactions: List[TransactionItem] = Field(default_factory=list)
    cart_token: Optional[str] = None
    cart: Optional[CartResponse] = None


class InvoiceItemDetail(BaseModel):
    """Item detail inside an invoice."""
    plan_id: int
    name: str
    tag: Optional[str] = None
    seats: int
    unit_price: float
    total: float


class InvoiceDetailsResponse(BaseModel):
    """Complete downloadable invoice detail payload."""
    invoice_no: str
    transaction_id: str
    paid_at: datetime
    organization_name: str
    org_code: str
    gst_number: Optional[str] = None
    amount: float
    gateway: str
    status: str
    billing_cycle: str
    items: List[InvoiceItemDetail] = Field(default_factory=list)



