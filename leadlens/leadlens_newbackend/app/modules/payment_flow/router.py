from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_master_db
from app.modules.auth.dependencies import (
    require_full_access_token,
    get_account_auth_payload,
    require_verified_organization,
)
from app.modules.hierarchy.dependencies import get_current_tenant_user, get_tenant_db
from app.modules.organizations.models import Organization
from app.modules.payment_flow.models import BillingCycle, Plan
from app.modules.payment_flow.schemas import (
    FeatureItemResponse,
    IconLibraryItem,
    PlanResponse,
    TeamSummary,
    TeamMemberResponse,
    AssignTeamPlanRequest,
    UserPlanRow,
    SetUserPlanRequest,
    BillingPreviewResponse,
    MockCheckoutRequest,
    MockCheckoutResponse,
    SubscriptionStatusResponse,
    CartItemInput,
    CartCalculateRequest,
    CartCalculateResponse,
    CartSaveRequest,
    CartItemModifyRequest,
    CartResponse,
    PublicCheckoutRequest,
    PublicCheckoutResponse,
    GSTRateResponse,
    OnboardingStatusResponse,
    InvoiceDetailsResponse,
    PlanQuotasOverviewResponse,
    UserPlanAssignmentPaginatedResponse,
    BulkAssignPlanRequest,
    BulkAssignPlanResponse,
    PlanRenewalPreviewResponse,
    PlanRenewalRequest,
    PlanRenewalResponse,
)
from app.modules.payment_flow.service import (
    get_icon_library,
    list_published_plans,
    list_all_features,
    list_plans,
    list_teams,
    get_team_members,
    assign_plan_to_team,
    list_all_users_with_plans,
    set_user_plan,
    calculate_billing_preview,
    activate_subscription,
    get_subscription_status,
    calculate_cart,
    save_or_update_cart,
    get_cart_by_token,
    add_or_update_cart_item,
    remove_cart_item,
    clear_cart,
    execute_public_checkout,
    list_gst_rates,
    get_onboarding_account_status,
    get_invoice_details,
    get_organization_plan_quotas_overview,
    get_paginated_user_plan_assignments,
    bulk_assign_plan_to_users,
    get_plan_renewal_preview,
    execute_plan_renewal,
)
from app.modules.tenant_users.models import User
from app.shared.email.factory import get_email_service
from app.shared.email.interface import EmailServiceInterface
from app.shared.exceptions import NotFoundError

router = APIRouter(tags=["Payment Flow & Plan Assignment"])


@router.get(
    "/public/plans",
    response_model=List[PlanResponse],
    summary="List published subscription plans for public site (leadlens.in)",
)
async def get_public_plans_route(
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Public endpoint: Returns all published subscription plans with pricing, savings percentage,
    tags, and feature lists. Does not require authentication.
    """
    return await list_published_plans(master_db)


@router.get(
    "/public/gst-rates",
    response_model=List[GSTRateResponse],
    summary="List active platform GST rates and treatments",
)
async def get_public_gst_rates_route(
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Public endpoint: Returns all enabled fixed GST rates and treatments.
    """
    return await list_gst_rates(master_db)


@router.get(
    "/public/features",
    response_model=List[FeatureItemResponse],
    summary="List available features/modules across all plans",
)
async def get_public_features_route(
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Public endpoint: Returns list of available system modules and features.
    """
    return await list_all_features(master_db)


@router.get(
    "/public/plans/icon-library",
    response_model=List[IconLibraryItem],
    summary="List built-in library icons for plan display",
)
async def get_public_icon_library_route():
    """
    Public endpoint: Returns the available built-in icons for plan presentation.
    """
    return get_icon_library()


@router.get(
    "/public/cart/calculate",
    response_model=CartCalculateResponse,
    status_code=status.HTTP_200_OK,
    summary="Calculate pricing breakdown via GET (Browser inspection & query params)",
)
async def calculate_cart_get_route(
    billing_cycle: str = Query(default="yearly", description="monthly or yearly"),
    plan_id: Optional[int] = Query(default=None, description="Optional plan ID"),
    seats: Optional[int] = Query(default=None, description="Seats for the plan"),
    coupon_code: Optional[str] = Query(default=None, description="Coupon code"),
    referral_code: Optional[str] = Query(default=None, description="Referral code"),
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Public GET endpoint: Allows inspecting calculations directly in browser address bars or via GET requests.
    Defaults to demo cart (Connect: 10 seats, Insight: 5 seats) if no plan_id is provided.
    """
    items = []
    if plan_id is not None:
        items.append(CartItemInput(plan_id=plan_id, quantity=seats or 1))
    else:
        p_conn = (await master_db.execute(select(Plan.id).where(Plan.name.ilike("%Connect%")))).scalars().first() or 4
        p_ins = (await master_db.execute(select(Plan.id).where(Plan.name.ilike("%Insight%")))).scalars().first() or 5
        items = [
            CartItemInput(plan_id=p_conn, quantity=seats or 10),
            CartItemInput(plan_id=p_ins, quantity=5),
        ]

    cycle = BillingCycle.YEARLY if billing_cycle.lower() in ("yearly", "annual") else BillingCycle.MONTHLY
    payload = CartCalculateRequest(
        billing_cycle=cycle,
        items=items,
        coupon_code=coupon_code,
        referral_code=referral_code,
    )
    return await calculate_cart(master_db=master_db, request=payload)


@router.post(
    "/public/cart/calculate",
    response_model=CartCalculateResponse,
    status_code=status.HTTP_200_OK,
    summary="Calculate pricing breakdown, coupons, taxes, and totals for Your Cart & Checkout",
)
async def calculate_cart_route(
    payload: CartCalculateRequest,
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Public endpoint: Computes line items, unit prices, discounts (e.g. LEAD20, REF123),
    18% GST taxes, and totals for selected plan seat quantities.
    Does not require authentication.
    """
    return await calculate_cart(master_db=master_db, request=payload)


@router.post(
    "/public/cart",
    response_model=CartResponse,
    status_code=status.HTTP_200_OK,
    summary="Create or update persistent shopping cart in Master DB",
)
async def save_cart_route(
    payload: CartSaveRequest,
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Public endpoint: Saves or updates shopping cart in the Master Database.
    Returns persistent cart_token and calculated breakdown.
    """
    return await save_or_update_cart(master_db=master_db, payload=payload)


@router.get(
    "/public/cart/{cart_token}",
    response_model=CartResponse,
    status_code=status.HTTP_200_OK,
    summary="Get saved shopping cart by token from Master DB",
)
@router.get(
    "/cart/{cart_token}",
    response_model=CartResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
async def get_cart_route(
    cart_token: str,
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Public endpoint: Retrieves saved cart and calculates live order breakdown.
    """
    return await get_cart_by_token(master_db=master_db, cart_token=cart_token)


@router.post(
    "/public/cart/{cart_token}/items",
    response_model=CartResponse,
    status_code=status.HTTP_200_OK,
    summary="Add or update a plan seat quantity in saved cart",
)
async def add_item_to_cart_route(
    cart_token: str,
    payload: CartItemModifyRequest,
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Public endpoint: Adds or updates quantity of a plan in the persistent cart.
    """
    return await add_or_update_cart_item(
        master_db=master_db,
        cart_token=cart_token,
        plan_id=payload.plan_id,
        quantity=payload.quantity,
    )


@router.delete(
    "/public/cart/{cart_token}/items/{plan_id}",
    response_model=CartResponse,
    status_code=status.HTTP_200_OK,
    summary="Remove a plan from saved cart (Confirmation modal)",
)
async def remove_item_from_cart_route(
    cart_token: str,
    plan_id: int,
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Public endpoint: Removes a specific plan from the persistent cart in Master DB.
    """
    return await remove_cart_item(master_db=master_db, cart_token=cart_token, plan_id=plan_id)


@router.delete(
    "/public/cart/{cart_token}",
    status_code=status.HTTP_200_OK,
    summary="Clear saved cart from Master DB",
)
async def clear_cart_route(
    cart_token: str,
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Public endpoint: Clears all items in the persistent cart in Master DB.
    """
    return await clear_cart(master_db=master_db, cart_token=cart_token)



@router.post(
    "/public/checkout",
    response_model=PublicCheckoutResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Process public checkout, mock payment, and auto-provision tenant database",
)
async def public_checkout_route(
    payload: PublicCheckoutRequest,
    master_db: AsyncSession = Depends(get_master_db),
    email_service: EmailServiceInterface = Depends(get_email_service),
):
    """
    Public endpoint: Processes checkout order, completes mock payment simulation,
    creates dedicated client database, sets up Super Admin account, records plan quotas,
    locks plan assignments pending owner verification, and sends welcome email.
    """
    return await execute_public_checkout(
        master_db=master_db,
        payload=payload,
        email_service=email_service,
    )


@router.get(
    "/public/account/onboarding-status",
    response_model=OnboardingStatusResponse,
    status_code=status.HTTP_200_OK,
    summary="Retrieve current onboarding resume status or 'My Products' overview for leadlens.in",
)
async def get_onboarding_account_status_route(
    auth_payload: dict = Depends(get_account_auth_payload),
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Public portal account status endpoint:
    - If organization is under review (verification pending), returns 'UNDER_REVIEW' stage
      with subscribed products, quantities, status 'pending_activation', and invoices.
    - If organization is verified, returns 'ACTIVE' stage with full dashboard and assignment links.
    - If prospect dropped off at checkout, returns 'CHECKOUT_PENDING' with saved cart token and items.
    - If prospect dropped off after registration, returns 'PLAN_SELECTION_PENDING'.
    """
    return await get_onboarding_account_status(master_db=master_db, auth_payload=auth_payload)


@router.get(
    "/public/invoices/{invoice_no}",
    response_model=InvoiceDetailsResponse,
    status_code=status.HTTP_200_OK,
    summary="Download or view invoice breakdown details",
)
async def get_invoice_details_route(
    invoice_no: str,
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Retrieves full invoice details by unique invoice number for client download and audit.
    """
    return await get_invoice_details(master_db=master_db, invoice_no=invoice_no)




@router.get("/plans", response_model=List[PlanResponse], summary="List all subscription plans and pricing matrix")
async def get_plans_route(
    master_db: AsyncSession = Depends(get_master_db),
    _: dict = Depends(require_full_access_token),
):
    """
    Returns available platform subscription plans with feature lists and pricing matrix.
    """
    return await list_plans(master_db)


@router.get("/admin/teams", response_model=List[TeamSummary], summary="List all team leaders and their team sizes")
async def get_teams_route(
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Lists all users who act as team leaders (have direct reports) along with their total team size.
    """
    return await list_teams(db)


@router.get("/admin/teams/{leader_id}/members", response_model=List[TeamMemberResponse], summary="Get team members under a leader")
async def get_team_members_route(
    leader_id: int,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Returns full user records for all employees in a leader's reporting subtree.
    """
    members = await get_team_members(db, leader_id)
    return [
        TeamMemberResponse(
            id=m.id,
            full_name=m.full_name,
            designation_title=m.designation.title if m.designation else None,
            plan_id=m.plan_id,
        )
        for m in members
    ]


@router.post("/admin/teams/{leader_id}/assign-plan", status_code=status.HTTP_200_OK, summary="Assign plan to selected team members")
async def assign_team_plan_route(
    leader_id: int,
    payload: AssignTeamPlanRequest,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Assigns a plan_id to a checked subset of team members in a leader's reporting subtree.
    Unchecked/excluded subtree members are left completely untouched.
    """
    await assign_plan_to_team(
        tenant_db=db,
        master_db=master_db,
        leader_id=leader_id,
        plan_id=payload.plan_id,
        included_user_ids=payload.included_user_ids,
        acting_user=current_user,
    )
    return {"message": "Plan assigned to team members successfully"}


@router.get("/admin/users/plans", response_model=List[UserPlanRow], summary="List all active employees and their current plan assignment")
async def list_user_plans_route(
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Returns every active organization user with their current plan assignment status (standalone individual table view).
    """
    return await list_all_users_with_plans(db)


@router.patch("/admin/users/{id}/plan", status_code=status.HTTP_200_OK, summary="Set or clear plan assignment for an individual user")
@router.patch("/users/{id}/plan", status_code=status.HTTP_200_OK, include_in_schema=False)
async def set_individual_plan_route(
    id: int,
    payload: SetUserPlanRequest,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    verified_org: Organization = Depends(require_verified_organization),
):
    """
    Sets or clears (plan_id=null) the plan assignment for an individual employee.
    Requires verified organization status.
    """
    await set_user_plan(
        tenant_db=db,
        master_db=master_db,
        user_id=id,
        plan_id=payload.plan_id,
        acting_user=current_user,
    )
    p_name = None
    if payload.plan_id is not None:
        stmt_p = select(Plan.name).where(Plan.id == payload.plan_id)
        p_name = (await master_db.execute(stmt_p)).scalar_one_or_none()
    
    action_msg = f"Plan '{p_name}' assigned to User ID {id} successfully" if payload.plan_id else f"Plan cleared for User ID {id} successfully"
    return {
        "message": action_msg,
        "user_id": id,
        "plan_id": payload.plan_id,
        "plan_name": p_name,
    }


@router.get(
    "/admin/plans/quotas",
    response_model=PlanQuotasOverviewResponse,
    summary="Get purchased plan quota overview, active assigned counts, and renewal details",
)
@router.get(
    "/plans/quotas",
    response_model=PlanQuotasOverviewResponse,
    include_in_schema=False,
)
async def get_organization_plan_quotas_overview_route(
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Returns active purchased plan quotas for the organization:
    - total_seats, assigned_seats, available_seats
    - billing_cycle, period_start, next renewal date
    - detailed plan features checklist
    """
    org_id = int(token_payload["tenant_id"])
    return await get_organization_plan_quotas_overview(
        tenant_db=db,
        master_db=master_db,
        org_id=org_id,
    )


@router.get(
    "/admin/users/plan-assignments",
    response_model=UserPlanAssignmentPaginatedResponse,
    summary="Get paginated list of users with assigned plan tags, search and role filtering",
)
@router.get(
    "/users/plan-assignments",
    response_model=UserPlanAssignmentPaginatedResponse,
    include_in_schema=False,
)
async def get_paginated_user_plan_assignments_route(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    search: Optional[str] = Query(None, description="Search term for name or email"),
    role: Optional[str] = Query(None, description="Filter by user role"),
    plan_id: Optional[int] = Query(None, description="Filter by assigned plan ID"),
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    High-performance paginated users list tailored for the Plan Assignment UI:
    - Supports fast server-side pagination (LIMIT/OFFSET)
    - Filter by search keyword (name or email)
    - Filter by role (e.g. Sales, Telecaller, Manager)
    - Filter by plan_id
    """
    return await get_paginated_user_plan_assignments(
        tenant_db=db,
        master_db=master_db,
        page=page,
        page_size=page_size,
        search=search,
        role=role,
        plan_id=plan_id,
    )


@router.post(
    "/admin/users/bulk-assign-plan",
    response_model=BulkAssignPlanResponse,
    status_code=status.HTTP_200_OK,
    summary="Bulk assign a purchased plan to multiple users",
)
@router.post(
    "/admin/plans/assign",
    response_model=BulkAssignPlanResponse,
    include_in_schema=False,
)
@router.post(
    "/plans/assign",
    response_model=BulkAssignPlanResponse,
    include_in_schema=False,
)
@router.post(
    "/users/bulk-assign-plan",
    response_model=BulkAssignPlanResponse,
    include_in_schema=False,
)
async def bulk_assign_plan_route(
    payload: BulkAssignPlanRequest,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    verified_org: Organization = Depends(require_verified_organization),
):
    """
    Bulk assigns a plan to one or more users in the organization:
    - Validates quota availability against total allocated seats in master DB
    - Verifies organization is verified
    - Assigns users in tenant DB
    - Returns updated seat counts and list of updated user IDs
    """
    org_id = verified_org.id
    return await bulk_assign_plan_to_users(
        tenant_db=db,
        master_db=master_db,
        org_id=org_id,
        user_ids=payload.user_ids,
        plan_id=payload.plan_id,
        acting_user=current_user,
    )


@router.get(
    "/admin/plans/{plan_id}/renew-preview",
    response_model=PlanRenewalPreviewResponse,
    summary="Get dynamic renewal preview breakdown for Renew Plan modal",
)
async def get_plan_renewal_preview_route(
    plan_id: int,
    billing_cycle: Optional[str] = Query(None, description="Selected duration: yearly, six_month, monthly"),
    seats: Optional[int] = Query(None, ge=1, description="Number of user seats to renew for"),
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Dynamic preview endpoint for Renew Plan modal:
    - Computes new expiry date (+1 year, +6 months, etc.)
    - Returns pricing for duration cards with savings %
    - Validates seat count against currently assigned employees
    - Computes live subtotal, discount, GST, and total payable
    """
    org_id = int(token_payload["tenant_id"])
    return await get_plan_renewal_preview(
        tenant_db=db,
        master_db=master_db,
        org_id=org_id,
        plan_id=plan_id,
        billing_cycle=billing_cycle,
        seats=seats,
    )


@router.post(
    "/admin/plans/{plan_id}/renew",
    response_model=PlanRenewalResponse,
    status_code=status.HTTP_200_OK,
    summary="Renew plan (add to cart for checkout, or process direct extension)",
)
async def renew_plan_route(
    plan_id: int,
    payload: PlanRenewalRequest,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    verified_org: Organization = Depends(require_verified_organization),
):
    """
    Initiates or completes subscription plan renewal:
    - destination='cart': adds renewal item to cart and returns checkout URL (matches 'View Cart ->' button)
    - destination='direct': immediately extends subscription period_end, updates quotas, and logs payment & invoice
    """
    org_id = verified_org.id
    return await execute_plan_renewal(
        tenant_db=db,
        master_db=master_db,
        org_id=org_id,
        plan_id=plan_id,
        payload=payload,
        acting_user=current_user,
    )


@router.get("/admin/billing/preview", response_model=BillingPreviewResponse, summary="Calculate billing preview breakdown and total")
async def get_billing_preview_route(
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Calculates organization billing preview based on active user plan assignments and organization billing cycle.
    """
    org_id = int(token_payload["tenant_id"])
    stmt_org = select(Organization).where(Organization.id == org_id)
    res_org = await master_db.execute(stmt_org)
    org = res_org.scalar_one_or_none()

    if not org:
        raise NotFoundError(f"Organization ID {org_id} not found in master database")

    cycle = org.billing_cycle or BillingCycle.MONTHLY
    return await calculate_billing_preview(
        tenant_db=db,
        master_db=master_db,
        organization_billing_cycle=cycle,
    )


# TEMP: remove or disable once Razorpay integration replaces this.
# Real payment confirmation must come from a verified gateway webhook, never directly from the frontend.
@router.post(
    "/admin/billing/mock-checkout",
    response_model=MockCheckoutResponse,
    status_code=status.HTTP_200_OK,
    summary="[TEMPORARY MOCK] Process payment and activate subscription",
)
async def mock_checkout_route(
    payload: MockCheckoutRequest,
    current_user: User = Depends(get_current_tenant_user),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    TEMP: Temporary mock payment checkout endpoint for local development/testing.
    Activates organization subscription and records mock payment.
    Real payment confirmation must come from a verified gateway webhook.
    """
    org_id = int(token_payload["tenant_id"])
    sub = await activate_subscription(
        master_db=master_db,
        organization_id=org_id,
        amount=payload.amount,
        gateway="mock",
    )
    sub_status = sub.status.value if hasattr(sub.status, 'value') else str(sub.status)
    return MockCheckoutResponse(
        message="Payment processed and subscription activated successfully",
        subscription_status=sub_status,
        period_start=sub.period_start,
        period_end=sub.period_end,
    )


@router.get(
    "/admin/billing/status",
    response_model=SubscriptionStatusResponse,
    status_code=status.HTTP_200_OK,
    summary="Get organization current subscription status and period",
)
async def get_subscription_status_route(
    current_user: User = Depends(get_current_tenant_user),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Returns current subscription status, period_start, period_end, and active flag for the organization.
    """
    org_id = int(token_payload["tenant_id"])
    return await get_subscription_status(master_db=master_db, organization_id=org_id)

