import jwt
from typing import Optional, Any
from fastapi import APIRouter, Depends, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_master_db
from app.core.security import decode_access_token
from app.modules.owner_portal.models import OwnerUser
from app.modules.referrals.schemas import (
    ReferralCreateRequest,
    ReferralCreateResponse,
    ReferralListResponse,
    ReferralDeleteResponse,
    ReferralDetailResponse,
)
from app.modules.referrals.service import ReferralService
from app.shared.exceptions import UnauthorizedError, ForbiddenError

security_scheme = HTTPBearer(auto_error=False)


async def get_current_referral_admin(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_master_db),
) -> dict:
    """
    Validates JWT token for referral management in LEADLENS CONSOLE.
    Accepts:
    1. Internal staff / platform Owner (OwnerUser from /owner/login).
    2. Client Tenant Super Admin / Admin (from /auth/login).
    """
    if not credentials or not credentials.credentials:
        raise UnauthorizedError("Authentication token is required to manage referrals", code="AUTHENTICATION_REQUIRED")

    token = credentials.credentials
    try:
        claims = decode_access_token(token)
    except Exception as e:
        raise UnauthorizedError(f"Could not validate credentials: {str(e)}", code="INVALID_TOKEN")

    user_id = claims.get("sub")
    if not user_id:
        raise UnauthorizedError("Invalid token payload: missing subject", code="INVALID_TOKEN")

    role = str(claims.get("role", "")).lower()

    # Check if OwnerUser in master DB
    try:
        owner_id = int(user_id)
        stmt = select(OwnerUser).where(OwnerUser.id == owner_id)
        owner_user = (await db.execute(stmt)).scalar_one_or_none()
        if owner_user:
            return {
                "user_id": owner_user.id,
                "role": owner_user.role.value if hasattr(owner_user.role, "value") else str(owner_user.role),
                "is_owner": True,
            }
    except (ValueError, TypeError):
        pass

    # Tenant admin or super_admin
    allowed_roles = ["super_admin", "admin", "owner"]
    if role in allowed_roles:
        return {
            "user_id": int(user_id) if str(user_id).isdigit() else None,
            "role": role,
            "is_owner": False,
        }

    raise ForbiddenError("Only platform administrators or Super Admins can manage referrals", code="PERMISSION_DENIED")


router = APIRouter(tags=["Referral Program Management"])


@router.post(
    "/owner/referrals",
    response_model=ReferralCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a custom promotional referral coupon",
)
@router.post(
    "/owner/referral",
    response_model=ReferralCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a custom promotional referral coupon (singular alias)",
)
@router.post(
    "/api/v1/owner/referrals",
    response_model=ReferralCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a custom promotional referral coupon (API v1 alias)",
)
@router.post(
    "/admin/referrals",
    response_model=ReferralCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a custom promotional referral coupon (Admin alias)",
)
async def create_referral_endpoint(
    payload: ReferralCreateRequest,
    db: AsyncSession = Depends(get_master_db),
    admin: dict = Depends(get_current_referral_admin),
):
    """
    Creates a new promotional referral program in LeadLens Console.
    Submits the 'Create Referral Coupon' form and returns response powering the
    'Referral Program Created!' success modal.
    """
    return await ReferralService.create_referral(
        db=db,
        payload=payload,
        acting_user_id=admin.get("user_id"),
    )


@router.get(
    "/owner/referrals",
    response_model=ReferralListResponse,
    summary="Get referral programs list, 4 metric cards and pagination",
)
@router.get(
    "/owner/referral",
    response_model=ReferralListResponse,
    summary="Get referral programs list (singular alias)",
)
@router.get(
    "/api/v1/owner/referrals",
    response_model=ReferralListResponse,
    summary="Get referral programs list (API v1 alias)",
)
@router.get(
    "/admin/referrals",
    response_model=ReferralListResponse,
    summary="Get referral programs list (Admin alias)",
)
async def list_referrals_endpoint(
    status: Optional[str] = Query(None, description="Filter by status: 'all', 'active', 'scheduled', 'expired'"),
    search: Optional[str] = Query(None, description="Search by referral code, program name or description"),
    page: int = Query(1, ge=1, description="Page number (1-indexed)"),
    per_page: int = Query(10, ge=1, le=100, description="Items per page"),
    db: AsyncSession = Depends(get_master_db),
    admin: dict = Depends(get_current_referral_admin),
):
    """
    Powers the LeadLens Console 'Referral Program' screen:
    - 4 Metric Cards: Total Referrals, Successful Conversions, Rewards Given, Conversion Rate
    - Main Referral Table: List of referral programs matching filters, search & pagination
    """
    return await ReferralService.list_referrals(
        db=db,
        status=status,
        search=search,
        page=page,
        per_page=per_page,
    )


@router.get(
    "/owner/referrals/{id}",
    response_model=ReferralDetailResponse,
    summary="Get single referral program full details",
)
@router.get(
    "/owner/referral/{id}",
    response_model=ReferralDetailResponse,
    summary="Get single referral program full details (singular alias)",
)
@router.get(
    "/api/v1/owner/referrals/{id}",
    response_model=ReferralDetailResponse,
    summary="Get single referral program full details (API v1 alias)",
)
@router.get(
    "/admin/referrals/{id}",
    response_model=ReferralDetailResponse,
    summary="Get single referral program full details (Admin alias)",
)
async def get_referral_detail_endpoint(
    id: int,
    db: AsyncSession = Depends(get_master_db),
    admin: dict = Depends(get_current_referral_admin),
):
    """
    Powers 'View Referral Details' screen and pre-populates the 'Edit Referral' form.
    """
    return await ReferralService.get_referral_detail(
        db=db,
        referral_id=id,
    )



@router.delete(
    "/owner/referrals/{id}",
    response_model=ReferralDeleteResponse,
    summary="Delete a referral program from 3-dots row menu",
)
@router.delete(
    "/owner/referral/{id}",
    response_model=ReferralDeleteResponse,
    summary="Delete a referral program from 3-dots row menu (singular alias)",
)
@router.delete(
    "/api/v1/owner/referrals/{id}",
    response_model=ReferralDeleteResponse,
    summary="Delete a referral program (API v1 alias)",
)
@router.delete(
    "/admin/referrals/{id}",
    response_model=ReferralDeleteResponse,
    summary="Delete a referral program (Admin alias)",
)
async def delete_referral_endpoint(
    id: int,
    db: AsyncSession = Depends(get_master_db),
    admin: dict = Depends(get_current_referral_admin),
):
    """
    Deletes a promotional referral program from the LeadLens Console 3-dots row menu.
    """
    return await ReferralService.delete_referral(
        db=db,
        referral_id=id,
    )


