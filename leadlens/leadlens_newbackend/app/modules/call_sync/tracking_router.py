import logging
from typing import Optional, Tuple
from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response, StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_master_db
from app.modules.hierarchy.dependencies import get_current_tenant_user, get_tenant_db
from app.modules.auth.dependencies import require_full_access_token
from app.modules.tenant_users.models import User
from app.modules.payment_flow.service import require_active_org
from app.modules.master_settings.service import get_plans_cached, plan_has_feature
from app.shared.exceptions import PaymentRequiredError, ForbiddenError
from app.modules.call_sync.tracking_schemas import (
    TrackingSummaryResponse,
    TrackingCallLogsResponse,
)
from app.modules.call_sync.tracking_service import TrackingService

logger = logging.getLogger("leadlens.tracking")

router = APIRouter(prefix="/mobile/tracking", tags=["Mobile Tracking"])


async def require_tracking_access(
    current_user: User = Depends(get_current_tenant_user),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
) -> User:
    """
    Gating dependency for Mobile Tracking screen:
    1. Full-access token required (password-reset tokens rejected via require_full_access_token).
    2. Organization active required (402 SUBSCRIPTION_INACTIVE).
    3. Caller's OWN plan includes feature 'app_access_main' (402 FEATURE_NOT_IN_PLAN).
    4. No designation permission required (caller reads only their own data).
    5. Disallows any user_id or org parameter overrides.
    """
    org_id = int(token_payload.get("tenant_id") or current_user.org_id)
    await require_active_org(master_db, org_id)

    if not current_user.plan_id:
        raise PaymentRequiredError(
            "Tracking feature not included in plan", code="FEATURE_NOT_IN_PLAN"
        )

    plans = await get_plans_cached(master_db)
    plan_map = {p["id"]: p for p in plans}
    user_plan = plan_map.get(current_user.plan_id)
    if not user_plan or not plan_has_feature(user_plan.get("features", []), "app_access_main"):
        raise PaymentRequiredError(
            "Tracking feature 'app_access_main' not included in your current plan",
            code="FEATURE_NOT_IN_PLAN",
        )

    return current_user


@router.get(
    "/summary",
    response_model=TrackingSummaryResponse,
    status_code=status.HTTP_200_OK,
    summary="Get My Tracking summary metrics, counts, and weekly trend",
)
async def get_tracking_summary_endpoint(
    range: str = Query("all", description="Range preset: all, today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    week_start: str = Query("sun", description="Week start day: 'sun' or 'mon'"),
    current_user: User = Depends(require_tracking_access),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """
    Retrieves summary for the authenticated user's own call logs.
    Includes totals, counts (all, missed, unresponded), current weekly trend, and sync timestamps.
    """
    return await TrackingService.get_tracking_summary(
        db=tenant_db,
        user_id=current_user.id,
        preset=range,
        from_str=from_date,
        to_str=to_date,
        week_start=week_start,
    )


@router.get(
    "/call-logs",
    response_model=TrackingCallLogsResponse,
    status_code=status.HTTP_200_OK,
    summary="List paginated call logs with keyset pagination",
)
async def get_tracking_call_logs_endpoint(
    range: str = Query("all", description="Range preset: all, today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    filter: str = Query("all", description="Filter by: all, missed, responded, unresponded"),
    direction: Optional[str] = Query(None, description="Direction filter: incoming or outgoing"),
    cursor: Optional[str] = Query(None, description="Opaque base64 cursor from previous page"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page (max 100)"),
    current_user: User = Depends(require_tracking_access),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """
    Returns keyset-paginated call logs strictly owned by the caller.
    Ordered by call_timestamp DESC, id DESC.
    """
    return await TrackingService.get_tracking_call_logs(
        db=tenant_db,
        user_id=current_user.id,
        preset=range,
        from_str=from_date,
        to_str=to_date,
        filter_type=filter,
        direction=direction,
        cursor=cursor,
        page_size=page_size,
    )


@router.get(
    "/export",
    summary="Export call logs to CSV, XLSX, or PDF",
)
async def export_tracking_call_logs_endpoint(
    format: str = Query(..., description="Export format: csv, xlsx, pdf"),
    range: str = Query("all", description="Range preset: all, today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom end date (YYYY-MM-DD)"),
    filter: str = Query("all", description="Filter: all, missed, responded, unresponded"),
    current_user: User = Depends(require_tracking_access),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """
    Streams exported call logs with correct Content-Type, Content-Disposition, caps,
    and audit logging. Rate limited to 5 exports per user per minute.
    """
    content_or_gen, headers = await TrackingService.export_call_logs(
        db=tenant_db,
        user_id=current_user.id,
        user_name=current_user.full_name or current_user.email,
        export_format=format,
        preset=range,
        from_str=from_date,
        to_str=to_date,
        filter_type=filter,
    )

    fmt_lower = format.lower().strip()
    if fmt_lower == "csv":
        return StreamingResponse(
            content_or_gen,
            status_code=status.HTTP_200_OK,
            headers=headers,
            media_type="text/csv",
        )
    elif fmt_lower == "xlsx":
        return Response(
            content=content_or_gen,
            status_code=status.HTTP_200_OK,
            headers=headers,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
    else:  # pdf
        return Response(
            content=content_or_gen,
            status_code=status.HTTP_200_OK,
            headers=headers,
            media_type="application/pdf",
        )

@router.get(
    "/colleagues",
    summary="List organization colleagues for call categorization and directory lookup",
    status_code=status.HTTP_200_OK,
)
async def get_organization_colleagues(
    current_user: User = Depends(require_tracking_access),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """
    Returns all active employees in the organization with their admin-configured phone numbers
    (both company_phone and personal_phone) and designation for local call categorization.
    """
    from sqlalchemy import select
    from sqlalchemy.orm import joinedload
    from app.modules.tenant_users.models import TenantUserStatus

    stmt = (
        select(User)
        .options(joinedload(User.designation))
        .where(User.status == TenantUserStatus.ACTIVE)
        .order_by(User.full_name.asc())
    )
    result = await tenant_db.execute(stmt)
    users = result.unique().scalars().all()

    colleagues = []
    for u in users:
        desig_title = u.designation.title if u.designation else "Team Member"
        colleagues.append({
            "id": u.id,
            "full_name": u.full_name,
            "designation": desig_title,
            "designation_title": desig_title,
            "email": u.email,
            "phone": u.phone,
            "company_phone": u.company_phone or u.phone or "",
            "personal_phone": u.personal_phone or "",
        })
    return colleagues

