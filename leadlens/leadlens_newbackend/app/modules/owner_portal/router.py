from typing import Optional
from fastapi import APIRouter, Depends, Query, UploadFile, File, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_master_db
from app.modules.owner_portal.dependencies import (
    get_current_owner_user,
    require_owner_role,
)
from app.modules.owner_portal.models import OwnerUser
from app.modules.owner_portal.schemas import (
    OwnerLoginRequest,
    OwnerUserResponse,
    RegistrationApproveResponse,
    RegistrationPaginatedListResponse,
    RegistrationRejectRequest,
    TokenResponse,
    OrganizationVerificationItem,
    OrganizationVerifyResponse,
    OrganizationRejectRequest,
    OrganizationRejectResponse,
    OrganizationVerificationDecisionRequest,
)
from app.modules.payment_flow.schemas import (
    FeatureItemResponse,
    IconLibraryItem,
    PlanIconUploadResponse,
    PlanCreateRequest,
    PlanResponse,
    PlanUpdateRequest,
    GSTRateResponse,
)
from app.modules.payment_flow.service import (
    create_plan,
    delete_plan,
    get_icon_library,
    get_plan_by_id,
    list_all_features,
    list_owner_plans,
    update_plan,
    upload_plan_icon,
    list_gst_rates,
)
from app.modules.owner_portal.service import (
    approve_registration_flow,
    authenticate_owner,
    list_registration_requests,
    reject_registration_flow,
    list_organizations_for_verification,
    verify_organization,
    reject_organization,
)
from app.modules.registration.models import RegistrationStatus
from app.modules.registration.schemas import RegistrationResponse
from app.modules.registration.service import get_registration_by_id
from app.shared.email.factory import get_email_service
from app.shared.email.interface import EmailServiceInterface

router = APIRouter(prefix="/owner", tags=["Owner Portal"])


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Owner portal login",
)
async def owner_login(
    payload: OwnerLoginRequest,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Authenticates internal staff users against owner_users and returns a JWT access token.
    """
    token, user = await authenticate_owner(db, payload.email, payload.password)
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=OwnerUserResponse.model_validate(user),
    )


@router.get(
    "/registrations",
    response_model=RegistrationPaginatedListResponse,
    summary="List client registration requests",
)
async def list_registrations(
    status: Optional[RegistrationStatus] = Query(None, description="Filter by registration status"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    current_user: OwnerUser = Depends(get_current_owner_user),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Lists registration requests in the owner portal queue.
    Supports filtering by status (pending, approved, rejected) and pagination.
    """
    items, total, total_pages = await list_registration_requests(
        db, status_filter=status, page=page, page_size=page_size
    )
    return RegistrationPaginatedListResponse(
        items=[RegistrationResponse.model_validate(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get(
    "/registrations/{id}",
    response_model=RegistrationResponse,
    summary="View details of a registration request",
)
async def get_registration_detail(
    id: int,
    current_user: OwnerUser = Depends(get_current_owner_user),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Returns full details for a specific registration request.
    """
    req = await get_registration_by_id(db, id)
    return RegistrationResponse.model_validate(req)


@router.post(
    "/registrations/{id}/approve",
    response_model=RegistrationApproveResponse,
    summary="Approve client registration request (Runs steps 5a-5f)",
)
async def approve_registration(
    id: int,
    reviewer: OwnerUser = Depends(require_owner_role),
    db: AsyncSession = Depends(get_master_db),
    email_service: EmailServiceInterface = Depends(get_email_service),
):
    """
    Executes the full approval sequence:
    1. Creates organization record & unique org_code.
    2. Provisions dedicated PostgreSQL client database & applies schema.
    3. Inserts initial Super Admin user into client DB.
    4. Writes entry to master user_directory table.
    5. Generates 48-hour setup token (hashed at rest).
    6. Dispatches credentials/setup email to client.
    """
    res = await approve_registration_flow(db, id, reviewer, email_service)
    return res


@router.post(
    "/registrations/{id}/reject",
    response_model=RegistrationResponse,
    summary="Reject client registration request",
)
async def reject_registration(
    id: int,
    payload: RegistrationRejectRequest,
    reviewer: OwnerUser = Depends(require_owner_role),
    db: AsyncSession = Depends(get_master_db),
    email_service: EmailServiceInterface = Depends(get_email_service),
):
    """
    Rejects a client registration request with a specified reason and emails the applicant.
    """
    req = await reject_registration_flow(db, id, payload.reason, reviewer, email_service)
    return RegistrationResponse.model_validate(req)


@router.get(
    "/verifications",
    response_model=list[OrganizationVerificationItem],
    summary="List organizations awaiting or completed verification",
)
async def list_verifications_endpoint(
    status: Optional[str] = Query(None, description="Filter by verification_status (pending, verified)"),
    current_user: OwnerUser = Depends(get_current_owner_user),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Returns organizations awaiting verification after checkout / payment.
    Includes payment amount, invoice number, and seat quotas purchased.
    """
    return await list_organizations_for_verification(db, status_filter=status)


@router.post(
    "/organizations/{id}/verify",
    response_model=OrganizationVerifyResponse,
    summary="Verify organization (accept or reject decision)",
)
async def verify_organization_endpoint(
    id: int,
    decision: Optional[OrganizationVerificationDecisionRequest] = None,
    reviewer: OwnerUser = Depends(require_owner_role),
    db: AsyncSession = Depends(get_master_db),
    email_service: EmailServiceInterface = Depends(get_email_service),
):
    """
    Owner Portal action to approve/verify or reject a client organization:
    - If decision.action is 'reject' or 'decline': declines verification with the given reason.
    - If decision.action is 'accept'/'approve' (or omitted): sets verification_status='verified', unlocks plan assignment, and emails Super Admin.
    """
    if decision and decision.action and decision.action.strip().lower() in ["reject", "decline"]:
        reason = decision.reason or "Verification declined by LeadLens team."
        res = await reject_organization(db, id, reason, reviewer, email_service)
        return OrganizationVerifyResponse(
            message=res["message"],
            organization_id=res["organization_id"],
            org_code=res["org_code"],
            verification_status=res["verification_status"],
            is_verified=res["is_verified"],
            plan_assignment_locked=res["plan_assignment_locked"],
            rejection_reason=res["rejection_reason"],
        )

    res = await verify_organization(db, id, reviewer, email_service)
    return OrganizationVerifyResponse(
        message=res["message"],
        organization_id=res["organization_id"],
        org_code=res["org_code"],
        verification_status=res["verification_status"],
        is_verified=res["is_verified"],
        plan_assignment_locked=res["plan_assignment_locked"],
        rejection_reason=None,
    )


@router.post(
    "/organizations/{id}/reject",
    response_model=OrganizationRejectResponse,
    summary="Decline/reject organization verification with reason",
)
@router.post(
    "/organizations/{id}/decline",
    response_model=OrganizationRejectResponse,
    include_in_schema=False,
)
async def reject_organization_endpoint(
    id: int,
    payload: OrganizationRejectRequest,
    reviewer: OwnerUser = Depends(require_owner_role),
    db: AsyncSession = Depends(get_master_db),
    email_service: EmailServiceInterface = Depends(get_email_service),
):
    """
    Owner Portal action to decline/reject a client organization verification:
    1. Sets verification_status='rejected', is_verified=False, plan_assignment_locked=True.
    2. Records rejection reason, rejected_by, and timestamp.
    3. Dispatches decline notification email to client Super Admin with reason.
    """
    res = await reject_organization(db, id, payload.reason, reviewer, email_service)
    return OrganizationRejectResponse(
        message=res["message"],
        organization_id=res["organization_id"],
        org_code=res["org_code"],
        verification_status=res["verification_status"],
        is_verified=res["is_verified"],
        plan_assignment_locked=res["plan_assignment_locked"],
        rejection_reason=res["rejection_reason"],
    )



# ============================================================================
# PLAN MANAGEMENT ENDPOINTS (OWNER PORTAL)
# ============================================================================

@router.get(
    "/features",
    response_model=list[FeatureItemResponse],
    summary="List all system features/modules for the Plan Builder",
)
async def list_features_endpoint(
    current_user: OwnerUser = Depends(get_current_owner_user),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Returns available modules/features for checkboxes in the Plan Builder.
    """
    return await list_all_features(db)


@router.get(
    "/plans/icon-library",
    response_model=list[IconLibraryItem],
    summary="List available icons in the built-in icon library",
)
async def list_icon_library_endpoint(
    current_user: OwnerUser = Depends(get_current_owner_user),
):
    """
    Returns built-in icons for the 'Choose from icon library' selector.
    """
    return get_icon_library()


@router.post(
    "/plans/upload-icon",
    response_model=PlanIconUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload custom plan icon image to Blob Storage",
)
async def upload_plan_icon_endpoint(
    file: UploadFile = File(..., description="Icon image file (PNG, SVG, JPG, WebP - Max 2MB)"),
    current_user: OwnerUser = Depends(require_owner_role),
):
    """
    Uploads a plan icon to Azure Blob Storage (or local storage fallback in development).
    Returns the public image URL to be placed into the 'icon' field of POST /owner/plans.
    """
    icon_url, filename, is_cloud = await upload_plan_icon(file)
    return PlanIconUploadResponse(
        icon_url=icon_url,
        filename=filename,
        is_cloud=is_cloud,
        message="Icon uploaded successfully",
    )


@router.get(
    "/gst-rates",
    response_model=list[GSTRateResponse],
    summary="List all fixed platform GST rates for plan assignment",
)
async def get_gst_rates_endpoint(
    current_user: OwnerUser = Depends(get_current_owner_user),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Returns the fixed list of GST rates and treatments (e.g. GST 18%, GST 12%, Non-GST, Exempted)
    used when creating or editing plans on the Owner Portal.
    """
    return await list_gst_rates(db)


@router.get(
    "/plans",
    response_model=list[PlanResponse],
    summary="List all subscription plans for the Owner Portal",
)
async def list_plans_endpoint(
    status: Optional[str] = Query(None, description="Filter by status: published, draft, archived, or all"),
    current_user: OwnerUser = Depends(get_current_owner_user),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Lists subscription plans with optional status filtering.
    """
    return await list_owner_plans(db, status_filter=status)


@router.post(
    "/plans",
    response_model=PlanResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new subscription plan",
)
async def create_plan_endpoint(
    payload: PlanCreateRequest,
    current_user: OwnerUser = Depends(require_owner_role),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Creates a new plan with module inclusions and pricing matrix.
    Supports status='published' or status='draft'.
    """
    return await create_plan(db, payload)


@router.get(
    "/plans/{id}",
    response_model=PlanResponse,
    summary="Get single plan details",
)
async def get_plan_endpoint(
    id: int,
    current_user: OwnerUser = Depends(get_current_owner_user),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Fetches full details of a specific plan by ID.
    """
    return await get_plan_by_id(db, id)


@router.put(
    "/plans/{id}",
    response_model=PlanResponse,
    summary="Update an existing subscription plan",
)
async def update_plan_endpoint(
    id: int,
    payload: PlanUpdateRequest,
    current_user: OwnerUser = Depends(require_owner_role),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Updates plan metadata, pricing rates, or included modules.
    """
    return await update_plan(db, id, payload)


@router.delete(
    "/plans/{id}",
    summary="Archive or delete a subscription plan",
)
async def delete_plan_endpoint(
    id: int,
    hard_delete: bool = Query(False, description="If True, permanently deletes the plan; otherwise archives it"),
    current_user: OwnerUser = Depends(require_owner_role),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Archives a plan by setting status='archived' (default), or permanently removes it.
    """
    return await delete_plan(db, id, hard_delete=hard_delete)

