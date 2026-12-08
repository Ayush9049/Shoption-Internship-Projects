import time
from dataclasses import dataclass
from typing import Callable, Optional, Dict, Tuple, Set, List
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_master_db
from app.modules.auth.dependencies import require_full_access_token
from app.modules.hierarchy.dependencies import get_current_tenant_user, get_tenant_db
from app.modules.hierarchy.service import check_permission
from app.modules.payment_flow.models import PlanFeature
from app.modules.payment_flow.service import check_org_active, check_feature_access
from app.modules.tenant_users.models import User, TenantUserStatus
from app.shared.exceptions import ForbiddenError, PaymentRequiredError, UnauthorizedError


@dataclass
class DialerUserContext:
    user: User
    db: AsyncSession
    scope: Optional[str] = "own"
    allowed_user_ids: Optional[List[int]] = None


# 60-second in-memory cache per tenant org_id for entitlement checks: org_id -> (timestamp, is_entitled)
_TENANT_ENTITLEMENT_CACHE: Dict[int, Tuple[float, bool]] = {}

# Cached set of plan_ids that include 'auto_dialer': (timestamp, set_of_plan_ids)
_AUTO_DIALER_PLANS_CACHE: Tuple[float, Set[int]] = (0.0, set())


async def get_auto_dialer_plan_ids(master_db: AsyncSession) -> Set[int]:
    """Retrieves plan_ids that include the 'auto_dialer' feature, cached for 60 seconds."""
    global _AUTO_DIALER_PLANS_CACHE
    now = time.time()
    last_time, cached_ids = _AUTO_DIALER_PLANS_CACHE
    if now - last_time < 60.0 and cached_ids:
        return cached_ids

    stmt = select(PlanFeature.plan_id).where(PlanFeature.feature_key == "auto_dialer")
    res = await master_db.execute(stmt)
    plan_ids = set(res.scalars().all())
    _AUTO_DIALER_PLANS_CACHE = (now, plan_ids)
    return plan_ids


async def check_tenant_dialer_entitlement(
    org_id: int, master_db: AsyncSession, tenant_db: AsyncSession
) -> bool:
    """
    Checks if the tenant organization has at least one active user whose plan includes 'auto_dialer'.
    Cached per tenant organization_id for 60 seconds.
    """
    now = time.time()
    if org_id in _TENANT_ENTITLEMENT_CACHE:
        cached_time, is_entitled = _TENANT_ENTITLEMENT_CACHE[org_id]
        if now - cached_time < 60.0:
            return is_entitled

    plan_ids = await get_auto_dialer_plan_ids(master_db)
    if not plan_ids:
        _TENANT_ENTITLEMENT_CACHE[org_id] = (now, False)
        return False

    stmt = select(User.id).where(
        User.status == TenantUserStatus.ACTIVE,
        User.plan_id.in_(plan_ids)
    ).limit(1)
    res = await tenant_db.execute(stmt)
    is_entitled = res.scalar_one_or_none() is not None

    _TENANT_ENTITLEMENT_CACHE[org_id] = (now, is_entitled)
    return is_entitled


from app.modules.payment_flow.service import require_active_org, org_has_feature
from app.modules.master_settings.service import get_plans_cached, plan_has_feature, MasterSettingsService


def require_dialer_manager(permission_key: str) -> Callable:
    """
    Dependency factory for manager autodialer routes.
    Checks:
    1. JWT is a full-access token (rejects password-reset tokens).
    2. Organization is active (402 SUBSCRIPTION_INACTIVE).
    3. User has permission `permission_key` (403 PERMISSION_DENIED, returns scope).
    4. Tenant DB has at least one active user with auto_dialer plan (402 FEATURE_NOT_IN_PLAN).
    """
    async def manager_checker(
        payload: dict = Depends(require_full_access_token),
        master_db: AsyncSession = Depends(get_master_db),
        tenant_db: AsyncSession = Depends(get_tenant_db),
        current_user: User = Depends(get_current_tenant_user),
    ) -> DialerUserContext:
        org_id = int(payload.get("tenant_id") or payload.get("org_id") or 0)
        if not org_id:
            raise UnauthorizedError("Missing organization identifier in token", code="INVALID_TOKEN")

        # 1. Org active check (402 SUBSCRIPTION_INACTIVE)
        await require_active_org(master_db, org_id)

        # 2. Permission check (403 PERMISSION_DENIED)
        scope = await check_permission(tenant_db, current_user, permission_key)
        if scope is None:
            raise ForbiddenError(f"You do not have permission to perform '{permission_key}'", code="PERMISSION_DENIED")

        # 3. Org dialer entitlement check (402 FEATURE_NOT_IN_PLAN)
        plans = await get_plans_cached(master_db)
        eligible_plan_ids = {
            p["id"] for p in plans if plan_has_feature(p.get("features", []), "auto_dialer")
        }
        if not eligible_plan_ids:
            raise PaymentRequiredError("Auto-dialer is not included in your organization's subscription", code="FEATURE_NOT_IN_PLAN")

        stmt = select(User.id).where(
            User.status == TenantUserStatus.ACTIVE,
            User.plan_id.in_(eligible_plan_ids)
        ).limit(1)
        res = await tenant_db.execute(stmt)
        if res.scalar_one_or_none() is None:
            has_dialer = await org_has_feature(master_db, tenant_db, org_id, "auto_dialer")
            if not has_dialer:
                raise PaymentRequiredError("No active user in this organization holds a plan with auto-dialer", code="FEATURE_NOT_IN_PLAN")

        allowed_user_ids = await resolve_scope_user_ids(tenant_db, current_user, scope)
        return DialerUserContext(user=current_user, db=tenant_db, scope=scope, allowed_user_ids=allowed_user_ids)

    return manager_checker


# 60-second in-memory cache for user dialer eligibility: (org_id, user_id) -> (timestamp, is_eligible)
_AGENT_ELIGIBILITY_CACHE: Dict[Tuple[int, int], Tuple[float, bool]] = {}


def invalidate_agent_eligibility_cache(user_id: Optional[int] = None, org_id: Optional[int] = None) -> None:
    """Invalidates the in-memory eligibility cache when settings or subscription plans change."""
    global _AGENT_ELIGIBILITY_CACHE
    if user_id is None and org_id is None:
        _AGENT_ELIGIBILITY_CACHE.clear()
    else:
        keys_to_del = [
            k for k in _AGENT_ELIGIBILITY_CACHE.keys()
            if (org_id is None or k[0] == org_id) and (user_id is None or k[1] == user_id)
        ]
        for k in keys_to_del:
            _AGENT_ELIGIBILITY_CACHE.pop(k, None)


async def require_dialer_agent(
    payload: dict = Depends(require_full_access_token),
    master_db: AsyncSession = Depends(get_master_db),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
) -> DialerUserContext:
    """
    Dependency for agent autodialer routes.
    Gating order:
    1. Org active (402 SUBSCRIPTION_INACTIVE)
    2. Caller's OWN plan includes auto_dialer (402 FEATURE_NOT_IN_PLAN)
    3. Effective autodialing is on (403 AUTODIALING_DISABLED)
    4. Route checks proceed

    Hot paths (heartbeat, next-lead, call-log, schedule) utilize a 60-second per-user cache
    of the eligibility result, invalidated when settings or subscription plans change.
    """
    org_id = int(payload.get("tenant_id") or payload.get("org_id") or 0)
    if not org_id:
        raise UnauthorizedError("Missing organization identifier in token", code="INVALID_TOKEN")

    now = time.time()
    cache_key = (org_id, current_user.id)
    if cache_key in _AGENT_ELIGIBILITY_CACHE:
        cached_time, is_eligible = _AGENT_ELIGIBILITY_CACHE[cache_key]
        if now - cached_time < 60.0 and is_eligible:
            return DialerUserContext(user=current_user, db=tenant_db, scope="own", allowed_user_ids=[current_user.id])

    # 1. Org active check (402 SUBSCRIPTION_INACTIVE)
    await require_active_org(master_db, org_id)

    # 2. Caller's OWN plan includes auto_dialer (402 FEATURE_NOT_IN_PLAN)
    if not current_user.plan_id:
        raise PaymentRequiredError("Your plan does not include the auto-dialer feature", code="FEATURE_NOT_IN_PLAN")

    plans = await get_plans_cached(master_db)
    plan_map = {p["id"]: p for p in plans}
    user_plan = plan_map.get(current_user.plan_id)
    if not user_plan or not plan_has_feature(user_plan.get("features", []), "auto_dialer"):
        raise PaymentRequiredError("Your plan does not include the auto-dialer feature", code="FEATURE_NOT_IN_PLAN")

    # 3. Effective autodialing is on (403 AUTODIALING_DISABLED)
    effective_data = await MasterSettingsService.get_effective_user_settings(tenant_db, current_user.id)
    autodialing_enabled = effective_data.get("settings", {}).get("autodialing", {}).get("value", True)
    if not autodialing_enabled:
        raise ForbiddenError("Autodialing is disabled for your account or organization", code="AUTODIALING_DISABLED")

    _AGENT_ELIGIBILITY_CACHE[cache_key] = (now, True)
    return DialerUserContext(user=current_user, db=tenant_db, scope="own", allowed_user_ids=[current_user.id])




async def resolve_scope_user_ids(
    db: AsyncSession,
    user: User,
    scope: Optional[str],
    analytics_type: Optional[str] = "autodialer",
) -> Optional[List[int]]:
    """
    Scope user IDs resolver delegating to hierarchy resolver with autodialer analytics type.
    """
    from app.modules.hierarchy.service import resolve_scope_user_ids as hierarchy_resolver
    return await hierarchy_resolver(db, user, scope, analytics_type=analytics_type)

