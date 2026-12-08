import jwt
from typing import Optional, Any
from fastapi import APIRouter, Depends, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_master_db
from app.core.security import decode_access_token
from app.modules.owner_portal.models import OwnerUser
from app.modules.coupons.schemas import (
    CouponCreateRequest,
    CouponCreateResponse,
    CouponListResponse,
    CouponStatusUpdateRequest,
    CouponStatusUpdateResponse,
    CouponDeleteResponse,
    CouponDetailResponse,
)
from app.modules.coupons.service import CouponService
from app.shared.exceptions import UnauthorizedError, ForbiddenError

security_scheme = HTTPBearer(auto_error=False)


async def get_current_coupon_admin(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_master_db),
) -> dict:
    """
    Validates JWT token for coupon management in LEADLENS CONSOLE.
    Accepts:
    1. Internal staff / platform Owner (OwnerUser from /owner/login).
    2. Client Tenant Super Admin / Admin (from /auth/login).
    """
    if not credentials or not credentials.credentials:
        raise UnauthorizedError("Authentication token is required to manage coupons", code="AUTHENTICATION_REQUIRED")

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

    raise ForbiddenError("Only platform administrators or Super Admins can manage coupons", code="PERMISSION_DENIED")


router = APIRouter(tags=["Coupon Management"])


@router.post(
    "/owner/coupons",
    response_model=CouponCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a custom promotional coupon",
)
@router.post(
    "/api/v1/owner/coupons",
    response_model=CouponCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a custom promotional coupon (API v1 alias)",
)
@router.post(
    "/admin/coupons",
    response_model=CouponCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a custom promotional coupon (Admin alias)",
)
async def create_coupon_endpoint(
    payload: CouponCreateRequest,
    db: AsyncSession = Depends(get_master_db),
    admin: dict = Depends(get_current_coupon_admin),
):
    """
    Creates a new promotional discount coupon in LeadLens Console.
    Validates coupon code uniqueness, validity dates, and discount rules.
    Returns response directly matching the 'Coupon Created Successfully!' modal.
    """
    return await CouponService.create_coupon(
        db=db,
        payload=payload,
        acting_user_id=admin.get("user_id"),
    )


@router.get(
    "/owner/coupons",
    response_model=CouponListResponse,
    summary="Get coupons list, 4 metric cards and status tab counts",
)
@router.get(
    "/owner/coupon",
    response_model=CouponListResponse,
    summary="Get coupons list, 4 metric cards and status tab counts (singular alias)",
)
@router.get(
    "/api/v1/owner/coupons",
    response_model=CouponListResponse,
    summary="Get coupons list (API v1 alias)",
)
@router.get(
    "/admin/coupons",
    response_model=CouponListResponse,
    summary="Get coupons list (Admin alias)",
)
async def list_coupons_endpoint(
    status: Optional[str] = Query(None, description="Filter by status: 'all', 'active', 'scheduled', 'expired'"),
    search: Optional[str] = Query(None, description="Search by coupon code, name or description"),
    page: int = Query(1, ge=1, description="Page number (1-indexed)"),
    per_page: int = Query(10, ge=1, le=100, description="Items per page"),
    db: AsyncSession = Depends(get_master_db),
    admin: dict = Depends(get_current_coupon_admin),
):
    """
    Powers the LeadLens Console 'Coupon & Referral' screen:
    - 4 Metric Cards: Total Coupons, Active, Scheduled, Expired
    - Status Tabs: Counters for All, Active, Scheduled, Expired
    - Main Table: Paginated list with search, status filters, and live usage counters
    """
    return await CouponService.list_coupons(
        db=db,
        status=status,
        search=search,
        page=page,
        per_page=per_page,
    )


@router.get(
    "/owner/coupons/{id}",
    response_model=CouponDetailResponse,
    summary="Get single coupon full details",
)
@router.get(
    "/owner/coupon/{id}",
    response_model=CouponDetailResponse,
    summary="Get single coupon full details (singular alias)",
)
@router.get(
    "/api/v1/owner/coupons/{id}",
    response_model=CouponDetailResponse,
    summary="Get single coupon full details (API v1 alias)",
)
@router.get(
    "/admin/coupons/{id}",
    response_model=CouponDetailResponse,
    summary="Get single coupon full details (Admin alias)",
)
async def get_coupon_detail_endpoint(
    id: int,
    db: AsyncSession = Depends(get_master_db),
    admin: dict = Depends(get_current_coupon_admin),
):
    """
    Powers 'View Coupon Details' screen and pre-populates the 'Edit Coupon' form.
    """
    return await CouponService.get_coupon_detail(
        db=db,
        coupon_id=id,
    )



@router.patch(
    "/owner/coupons/{id}/status",
    response_model=CouponStatusUpdateResponse,
    summary="Quick toggle coupon active/inactive status",
)
@router.patch(
    "/owner/coupon/{id}/status",
    response_model=CouponStatusUpdateResponse,
    summary="Quick toggle coupon active/inactive status (singular alias)",
)
@router.patch(
    "/api/v1/owner/coupons/{id}/status",
    response_model=CouponStatusUpdateResponse,
    summary="Quick toggle coupon active/inactive status (API v1 alias)",
)
@router.patch(
    "/admin/coupons/{id}/status",
    response_model=CouponStatusUpdateResponse,
    summary="Quick toggle coupon active/inactive status (Admin alias)",
)
async def toggle_coupon_status_endpoint(
    id: int,
    payload: Optional[CouponStatusUpdateRequest] = None,
    db: AsyncSession = Depends(get_master_db),
    admin: dict = Depends(get_current_coupon_admin),
):
    """
    Toggles or sets the active/inactive status of a promotional coupon:
    - Pass `{"is_enabled": false}` to deactivate.
    - Pass `{"is_enabled": true}` to activate.
    - Pass empty body `{}` to toggle the current state.
    """
    return await CouponService.toggle_coupon_status(
        db=db,
        coupon_id=id,
        payload=payload,
    )


@router.delete(
    "/owner/coupons/{id}",
    response_model=CouponDeleteResponse,
    summary="Delete a coupon from 3-dots row menu",
)
@router.delete(
    "/owner/coupon/{id}",
    response_model=CouponDeleteResponse,
    summary="Delete a coupon from 3-dots row menu (singular alias)",
)
@router.delete(
    "/api/v1/owner/coupons/{id}",
    response_model=CouponDeleteResponse,
    summary="Delete a coupon (API v1 alias)",
)
@router.delete(
    "/admin/coupons/{id}",
    response_model=CouponDeleteResponse,
    summary="Delete a coupon (Admin alias)",
)
async def delete_coupon_endpoint(
    id: int,
    db: AsyncSession = Depends(get_master_db),
    admin: dict = Depends(get_current_coupon_admin),
):
    """
    Deletes a promotional coupon from the LeadLens Console 3-dots row menu.
    """
    return await CouponService.delete_coupon(
        db=db,
        coupon_id=id,
    )


