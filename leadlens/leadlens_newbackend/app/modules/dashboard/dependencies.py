from typing import Optional, List, Tuple
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_master_db
from app.modules.hierarchy.dependencies import get_current_tenant_user, get_tenant_db
from app.modules.hierarchy.service import check_permission, resolve_scope_user_ids
from app.modules.payment_flow.service import require_active_org, org_has_feature
from app.modules.tenant_users.models import User
from app.modules.session.service import get_org_timezone
from app.shared.exceptions import ForbiddenError, PaymentRequiredError


from app.modules.auth.dependencies import require_full_access_token


async def require_dashboard_access(
    payload: dict = Depends(require_full_access_token),
    current_user: User = Depends(get_current_tenant_user),
    tenant_db=Depends(get_tenant_db),
    master_db=Depends(get_master_db),
):
    """
    Dashboard access gate:
    1. Org is active (require_active_org -> 402 SUBSCRIPTION_INACTIVE)
    2. User has 'view_call_logs' permission -> 403 PERMISSION_DENIED
    3. Org has 'admin_dashboard' feature -> 402 FEATURE_NOT_IN_PLAN
    Returns (current_user, tenant_db, master_db, org_timezone, allowed_user_ids).
    """
    org_id = int(payload.get("organization_id") or payload.get("tenant_id") or payload.get("org_id") or 0)

    # 1. Active org check
    await require_active_org(master_db, org_id)

    # 2. Permission check
    scope = await check_permission(tenant_db, current_user, "view_call_logs")
    if scope is None:
        raise ForbiddenError("You do not have permission to view call logs", code="PERMISSION_DENIED")

    # 3. Org-level feature check
    has_dash = await org_has_feature(master_db, tenant_db, org_id, "admin_dashboard")
    if not has_dash:
        raise PaymentRequiredError(
            "Your organization's active plan does not include the Admin Dashboard feature",
            code="FEATURE_NOT_IN_PLAN",
        )

    # 4. Resolve scope user IDs
    allowed_user_ids = await resolve_scope_user_ids(tenant_db, current_user, scope, analytics_type="call_sync")
    org_tz = await get_org_timezone(tenant_db)

    return current_user, tenant_db, master_db, org_tz, allowed_user_ids


async def require_autodialer_dashboard_access(
    payload: dict = Depends(require_full_access_token),
    current_user: User = Depends(get_current_tenant_user),
    tenant_db=Depends(get_tenant_db),
    master_db=Depends(get_master_db),
):
    """
    Dashboard access gate for Autodialer Reports (Tab 1-4):
    Resolves allowed_user_ids with analytics_type="autodialer".
    """
    org_id = int(payload.get("organization_id") or payload.get("tenant_id") or payload.get("org_id") or 0)
    await require_active_org(master_db, org_id)

    scope = await check_permission(tenant_db, current_user, "view_call_logs")
    if scope is None:
        raise ForbiddenError("You do not have permission to view call logs", code="PERMISSION_DENIED")

    has_dash = await org_has_feature(master_db, tenant_db, org_id, "admin_dashboard")
    if not has_dash:
        raise PaymentRequiredError(
            "Your organization's active plan does not include the Admin Dashboard feature",
            code="FEATURE_NOT_IN_PLAN",
        )

    allowed_user_ids = await resolve_scope_user_ids(tenant_db, current_user, scope, analytics_type="autodialer")
    org_tz = await get_org_timezone(tenant_db)

    return current_user, tenant_db, master_db, org_tz, allowed_user_ids
