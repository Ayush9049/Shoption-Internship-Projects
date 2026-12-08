from dataclasses import dataclass
from typing import Optional, List, Callable
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_master_db
from app.modules.auth.dependencies import require_full_access_token
from app.modules.hierarchy.dependencies import get_current_tenant_user, get_tenant_db
from app.modules.hierarchy.service import check_permission, resolve_scope_user_ids
from app.modules.payment_flow.service import require_active_org, org_has_feature
from app.modules.tenant_users.models import User
from app.shared.exceptions import ForbiddenError, PaymentRequiredError


@dataclass
class CallLogAccessContext:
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


def call_log_access(
    mode: str,
    require_export: bool = False,
    require_sentiment: bool = False,
    analytics_type: str = "call_sync",
) -> Callable:
    """
    Dependency factory returning ctx(user, db, scope, allowed_user_ids):
    - mode 'page' (routes 1, 2, 3):
      * org active (402 SUBSCRIPTION_INACTIVE)
      * check_permission view_call_logs (403 PERMISSION_DENIED) and its scope
      * org_has_feature('admin_dashboard') (402 FEATURE_NOT_IN_PLAN)
      * export also requires export_reports (403 PERMISSION_DENIED)
    - mode 'recording' (routes 4, 5):
      * org active (402 SUBSCRIPTION_INACTIVE)
      * check_permission play_recordings and its scope (403 PERMISSION_DENIED)
      * org_has_feature('call_recording') (402 FEATURE_NOT_IN_PLAN)
      * route 5 also requires org_has_feature('sentiment_analysis') (402 FEATURE_NOT_IN_PLAN)
    """
    async def _dependency(
        payload: dict = Depends(require_full_access_token),
        current_user: User = Depends(get_current_tenant_user),
        tenant_db: AsyncSession = Depends(get_tenant_db),
        master_db: AsyncSession = Depends(get_master_db),
    ) -> CallLogAccessContext:
        org_id = int(payload.get("organization_id") or payload.get("tenant_id") or payload.get("org_id") or 0)

        # 1. Org active check (402 SUBSCRIPTION_INACTIVE)
        await require_active_org(master_db, org_id)

        # 2. Mode-specific permissions and feature gates
        if mode == "page":
            scope = await check_permission(tenant_db, current_user, "view_call_logs")
            if scope is None:
                raise ForbiddenError(
                    "You do not have permission to view call logs",
                    code="PERMISSION_DENIED",
                )

            # Feature gate: admin_dashboard (402 FEATURE_NOT_IN_PLAN)
            has_dash = await org_has_feature(master_db, tenant_db, org_id, "admin_dashboard")
            if not has_dash:
                raise PaymentRequiredError(
                    "Your organization's plan does not include the Admin Dashboard feature",
                    code="FEATURE_NOT_IN_PLAN",
                )

            # Export permission requirement
            if require_export:
                export_scope = await check_permission(tenant_db, current_user, "export_reports")
                if export_scope is None:
                    raise ForbiddenError(
                        "You do not have permission to export reports",
                        code="PERMISSION_DENIED",
                    )

        elif mode == "recording":
            scope = await check_permission(tenant_db, current_user, "play_recordings")
            if scope is None:
                raise ForbiddenError(
                    "You do not have permission to play call recordings",
                    code="PERMISSION_DENIED",
                )

            # Feature gate: call_recording (402 FEATURE_NOT_IN_PLAN)
            has_rec = await org_has_feature(master_db, tenant_db, org_id, "call_recording")
            if not has_rec:
                raise PaymentRequiredError(
                    "Your organization's plan does not include the Call Recording feature",
                    code="FEATURE_NOT_IN_PLAN",
                )

            # Route 5: sentiment_analysis requirement
            if require_sentiment:
                has_sentiment = await org_has_feature(master_db, tenant_db, org_id, "sentiment_analysis")
                if not has_sentiment:
                    raise PaymentRequiredError(
                        "Your organization's plan does not include the Sentiment Analysis feature",
                        code="FEATURE_NOT_IN_PLAN",
                    )

        else:
            raise ValueError(f"Unsupported call_log_access mode: '{mode}'")

        # 3. Resolve allowed user IDs based on scope (None = all users in org)
        allowed_user_ids = await resolve_scope_user_ids(
            tenant_db, current_user, scope, analytics_type=analytics_type
        )

        return CallLogAccessContext(
            user=current_user,
            db=tenant_db,
            scope=scope,
            allowed_user_ids=allowed_user_ids,
            master_db=master_db,
            org_id=org_id,
        )

    return _dependency
