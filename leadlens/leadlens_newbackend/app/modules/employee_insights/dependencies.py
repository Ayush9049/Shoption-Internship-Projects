from dataclasses import dataclass
from typing import Optional, List, Callable
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app.core.database import get_master_db
from app.modules.auth.dependencies import require_full_access_token
from app.modules.hierarchy.dependencies import get_current_tenant_user, get_tenant_db
from app.modules.hierarchy.service import check_permission, resolve_scope_user_ids
from app.modules.payment_flow.service import require_active_org, org_has_feature
from app.modules.tenant_users.models import User
from app.shared.exceptions import ForbiddenError, PaymentRequiredError, NotFoundError


@dataclass
class EmployeeAccessContext:
    user: User
    db: AsyncSession
    scope: Optional[str]
    allowed_user_ids: Optional[List[int]]
    master_db: AsyncSession
    org_id: int

    def __iter__(self):
        """Allows unpacking as (user, db, scope, allowed_user_ids)."""
        yield self.user
        yield self.db
        yield self.scope
        yield self.allowed_user_ids


def _broadest_scope(*scopes: Optional[str]) -> Optional[str]:
    """Computes the broadest of multiple permission scopes: all > team > own."""
    ranks = {"all": 3, "team": 2, "own": 1}
    max_rank = max((ranks.get(s or "", 0) for s in scopes), default=0)
    for k, v in ranks.items():
        if v == max_rank:
            return k
    return None


def employee_access(mode: str, require_export: bool = False) -> Callable:
    """
    Dependency factory returning ctx(user, db, scope, allowed_user_ids).
    - mode 'directory' (routes 1, 2, 3):
      * org active (402 SUBSCRIPTION_INACTIVE)
      * check_permission for BOTH manage_users and view_call_logs, at least one granted (else 403 PERMISSION_DENIED)
      * scope = broadest of the two (all > team > own)
      * org_has_feature('admin_dashboard') (402 FEATURE_NOT_IN_PLAN)
    - mode 'calls' (routes 4, 5, 6, 7):
      * org active (402 SUBSCRIPTION_INACTIVE)
      * view_call_logs required and its scope used (else 403 PERMISSION_DENIED)
      * org_has_feature('admin_dashboard') (402 FEATURE_NOT_IN_PLAN)
    - mode 'recording' (route 8):
      * org active (402 SUBSCRIPTION_INACTIVE)
      * play_recordings required and its scope used (else 403 PERMISSION_DENIED)
      * org_has_feature('call_recording') (402 FEATURE_NOT_IN_PLAN)
    - Exports (2, 7) also require export_reports (any scope).
    """
    async def _dependency(
        payload: dict = Depends(require_full_access_token),
        current_user: User = Depends(get_current_tenant_user),
        tenant_db: AsyncSession = Depends(get_tenant_db),
        master_db: AsyncSession = Depends(get_master_db),
    ) -> EmployeeAccessContext:
        org_id = int(payload.get("organization_id") or payload.get("tenant_id") or payload.get("org_id") or 0)

        # 1. Org active check (raises 402 SUBSCRIPTION_INACTIVE)
        await require_active_org(master_db, org_id)

        # 2. Mode-specific permissions and feature gates
        if mode == "directory":
            manage_scope = await check_permission(tenant_db, current_user, "manage_users")
            view_scope = await check_permission(tenant_db, current_user, "view_call_logs")
            update_details_scope = await check_permission(tenant_db, current_user, "update_user_details")
            change_pw_scope = await check_permission(tenant_db, current_user, "change_user_password")
            if all(s is None for s in (manage_scope, view_scope, update_details_scope, change_pw_scope)):
                raise ForbiddenError(
                    "You do not have permission to view employees directory",
                    code="PERMISSION_DENIED",
                )
            scope = _broadest_scope(manage_scope, view_scope, update_details_scope, change_pw_scope)

            # Feature gate: admin_dashboard
            has_feature = await org_has_feature(master_db, tenant_db, org_id, "admin_dashboard")
            if not has_feature:
                raise PaymentRequiredError(
                    "Your organization's active plan does not include the Admin Dashboard feature",
                    code="FEATURE_NOT_IN_PLAN",
                )

        elif mode == "calls":
            view_scope = await check_permission(tenant_db, current_user, "view_call_logs")
            if view_scope is None:
                raise ForbiddenError(
                    "You do not have permission to view call logs",
                    code="PERMISSION_DENIED",
                )
            scope = view_scope

            # Feature gate: admin_dashboard
            has_feature = await org_has_feature(master_db, tenant_db, org_id, "admin_dashboard")
            if not has_feature:
                raise PaymentRequiredError(
                    "Your organization's active plan does not include the Admin Dashboard feature",
                    code="FEATURE_NOT_IN_PLAN",
                )

        elif mode == "recording":
            play_scope = await check_permission(tenant_db, current_user, "play_recordings")
            if play_scope is None:
                raise ForbiddenError(
                    "You do not have permission to play call recordings",
                    code="PERMISSION_DENIED",
                )
            scope = play_scope

            # Feature gate: call_recording
            has_feature = await org_has_feature(master_db, tenant_db, org_id, "call_recording")
            if not has_feature:
                raise PaymentRequiredError(
                    "Your organization's active plan does not include the Call Recording feature",
                    code="FEATURE_NOT_IN_PLAN",
                )

        else:
            raise ValueError(f"Unsupported employee_access mode: '{mode}'")

        # 3. Export permission check for export routes (routes 2, 7)
        if require_export:
            export_scope = await check_permission(tenant_db, current_user, "export_reports")
            if export_scope is None:
                raise ForbiddenError(
                    "You do not have permission to export reports",
                    code="PERMISSION_DENIED",
                )

        # 4. Resolve allowed user IDs based on scope
        allowed_user_ids = await resolve_scope_user_ids(tenant_db, current_user, scope)

        return EmployeeAccessContext(
            user=current_user,
            db=tenant_db,
            scope=scope,
            allowed_user_ids=allowed_user_ids,
            master_db=master_db,
            org_id=org_id,
        )

    return _dependency


async def ensure_employee_visible(ctx: EmployeeAccessContext, employee_id: int) -> User:
    """
    Validates visibility of target employee:
    - 404 NOT_FOUND if the user doesn't exist
    - 403 PERMISSION_DENIED if outside allowed_user_ids
    """
    stmt = (
        select(User)
        .options(
            joinedload(User.designation),
            joinedload(User.manager).joinedload(User.designation),
        )
        .where(User.id == employee_id)
    )
    res = await ctx.db.execute(stmt)
    target_user = res.unique().scalar_one_or_none()
    if not target_user:
        raise NotFoundError(f"Employee ID {employee_id} not found", code="NOT_FOUND")

    if ctx.allowed_user_ids is not None and employee_id not in ctx.allowed_user_ids:
        raise ForbiddenError(
            f"Employee ID {employee_id} is outside your permitted access scope",
            code="PERMISSION_DENIED",
        )

    return target_user
