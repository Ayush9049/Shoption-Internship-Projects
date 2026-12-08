from typing import Optional, List, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import joinedload

from app.modules.tenant_users.models import User, TenantUserStatus
from app.modules.hierarchy.models import Designation
from app.modules.hierarchy.service import resolve_user_effective_permission_map
from app.modules.organizations.models import Organization
from app.modules.payment_flow.models import Payment, PaymentStatus
from app.modules.payment_flow.service import (
    get_subscription_state,
    get_plan_features,
    get_org_features,
)
from app.shared.exceptions import UnauthorizedError, NotFoundError
from app.shared.phone import normalize_phone  # ensures shared.phone exists
from app.modules.autodialer.models import OrgSetting
from app.modules.session.schemas import (
    SessionResponse,
    UserInfo,
    UserDesignationInfo,
    OrganizationInfo,
    SubscriptionStateInfo,
    SetupInfo,
)


async def get_org_timezone(tenant_db: AsyncSession) -> str:
    """Returns the tenant organization timezone from org_settings, defaulting to Asia/Kolkata."""
    stmt = select(OrgSetting.value).where(OrgSetting.key == "timezone")
    res = await tenant_db.execute(stmt)
    tz = res.scalar_one_or_none()
    return tz.strip() if tz and tz.strip() else "Asia/Kolkata"


async def get_user_session(
    master_db: AsyncSession,
    tenant_db: AsyncSession,
    payload: dict,
) -> SessionResponse:
    # 1. Handle password reset scoped token
    if payload.get("scope") == "password_reset_only":
        return SessionResponse(
            must_change_password=True,
            next_step="change_password",
        )

    # 2. Get current tenant user
    user_id = int(payload["sub"])
    org_id = int(payload.get("tenant_id") or payload.get("org_id"))

    stmt_user = (
        select(User)
        .options(
            joinedload(User.designation).joinedload(Designation.permissions)
        )
        .where(User.id == user_id)
    )
    res_user = await tenant_db.execute(stmt_user)
    user = res_user.unique().scalar_one_or_none()
    if not user:
        raise UnauthorizedError("Authenticated tenant user account was not found", code="INVALID_TOKEN")

    if user.status == TenantUserStatus.DISABLED:
        from app.shared.exceptions import ForbiddenError
        raise ForbiddenError(
            "Your user account has been deactivated. You do not have access to LeadLens.",
            code="USER_DEACTIVATED",
        )

    # 3. Master DB organization
    stmt_org = select(Organization).where(Organization.id == org_id)
    res_org = await master_db.execute(stmt_org)
    org = res_org.scalar_one_or_none()
    if not org:
        raise NotFoundError(f"Organization ID {org_id} not found", code="NOT_FOUND")

    # 4. Subscription state & timezone
    sub_state = await get_subscription_state(master_db, org_id)
    tz = await get_org_timezone(tenant_db)

    # 5. Compute user permissions (designation base + per-user overrides)
    desig_info: Optional[UserDesignationInfo] = None

    if user.designation:
        desig_info = UserDesignationInfo(
            id=user.designation.id,
            title=user.designation.title,
            is_system=user.designation.is_system,
        )

    permissions, _ = await resolve_user_effective_permission_map(tenant_db, user)

    # 6. Caller's own features & org features
    features: List[str] = []
    if user.plan_id:
        features = await get_plan_features(master_db, user.plan_id)

    org_features: List[str] = await get_org_features(master_db, tenant_db, org_id)

    # 7. Setup metrics
    # has_hierarchy
    stmt_h = select(func.count(Designation.id)).where(Designation.is_system == False)
    has_hierarchy = bool((await tenant_db.execute(stmt_h)).scalar_one_or_none() or 0)

    # user_count (active)
    stmt_uc = select(func.count(User.id)).where(User.status == TenantUserStatus.ACTIVE)
    user_count = int((await tenant_db.execute(stmt_uc)).scalar_one_or_none() or 0)

    # users_without_plan (active)
    stmt_uwp = select(func.count(User.id)).where(
        User.status == TenantUserStatus.ACTIVE,
        User.plan_id.is_(None),
    )
    users_without_plan = int((await tenant_db.execute(stmt_uwp)).scalar_one_or_none() or 0)

    # can_manage_billing
    can_manage_billing = "view_billing" in permissions

    # ever_activated
    stmt_pay = select(func.count(Payment.id)).where(
        Payment.organization_id == org_id,
        Payment.status == PaymentStatus.SUCCESS,
    )
    ever_activated = bool((await master_db.execute(stmt_pay)).scalar_one_or_none() or 0)

    # 8. Determine next_step
    effective_status = sub_state["effective_status"]

    if effective_status == "active":
        if "view_call_logs" in permissions:
            next_step = "dashboard"
        elif "manage_users" in permissions:
            next_step = "employees"
        else:
            next_step = "no_access"
    elif not can_manage_billing:
        next_step = "contact_admin"
    elif effective_status == "expired":
        next_step = "renew"
    else:  # unpaid / never paid wizard
        if not has_hierarchy:
            next_step = "create_hierarchy"
        elif user_count <= 1:
            next_step = "onboard_users"
        elif users_without_plan > 0:
            next_step = "assign_plans"
        else:
            next_step = "payment"

    return SessionResponse(
        must_change_password=False,
        user=UserInfo(
            id=user.id,
            full_name=user.full_name,
            email=user.email,
            designation=desig_info,
        ),
        permissions=permissions,
        features=features,
        org_features=org_features,
        organization=OrganizationInfo(
            id=org.id,
            name=org.org_name,
            org_code=org.org_code,
            status=org.status.value if hasattr(org.status, "value") else str(org.status),
            timezone=tz,
            subscription=SubscriptionStateInfo(
                status=effective_status,
                period_start=sub_state["period_start"],
                period_end=sub_state["period_end"],
                billing_cycle=sub_state["billing_cycle"],
                in_grace=sub_state["in_grace"],
                days_left=sub_state["days_left"],
            ),
        ),
        setup=SetupInfo(
            has_hierarchy=has_hierarchy,
            user_count=user_count,
            users_without_plan=users_without_plan,
            can_manage_billing=can_manage_billing,
            ever_activated=ever_activated,
        ),
        next_step=next_step,
    )
