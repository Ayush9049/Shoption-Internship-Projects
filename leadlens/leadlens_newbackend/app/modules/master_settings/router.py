import logging
from typing import Optional, List, Any
from fastapi import APIRouter, Body, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.core.database import get_master_db
from app.modules.hierarchy.dependencies import get_current_tenant_user, get_tenant_db
from app.modules.hierarchy.models import Designation
from app.modules.hierarchy.service import check_permission, get_subtree_user_ids
from app.modules.tenant_users.models import User, UserRole
from app.shared.exceptions import ForbiddenError
from app.modules.master_settings.schemas import (
    EXAMPLE_SETTINGS_PAYLOAD,
    SettingDefinitionResponse,
    GlobalSettingsResponse,
    GlobalSettingsUpdateRequest,
    GroupSettingsResponse,
    GroupSettingsUpdateRequest,
    EffectiveUserSettingsResponse,
    UserSettingOverrideRequest,
    BulkUserSettingRequest,
    BulkUserSettingResponse,
    EligibleUserResponse,
    ResetOverridesRequest,
    ResetOverridesResponse,
    AuditLogsListResponse,
)
from app.modules.master_settings.service import MasterSettingsService

logger = logging.getLogger("leadlens.master_settings")
router = APIRouter(prefix="/api/v1/admin/master-settings", tags=["Master Settings Management"])


async def _has_explicit_all_master_settings_perm(tenant_db: AsyncSession, user: User) -> bool:
    from app.modules.hierarchy.models import UserPermission

    ov_res = await tenant_db.execute(
        select(UserPermission).where(
            UserPermission.user_id == user.id,
            UserPermission.permission_key == "manage_autodialer_settings",
        )
    )
    ov = ov_res.scalar_one_or_none()
    if ov is not None:
        if not ov.granted:
            return False
        scope_val = ov.scope.value if hasattr(ov.scope, "value") else str(ov.scope)
        return scope_val.lower() == "all"

    if not getattr(user, "designation_id", None):
        return False
    stmt = (
        select(Designation)
        .options(selectinload(Designation.permissions))
        .where(Designation.id == user.designation_id)
    )
    desig = (await tenant_db.execute(stmt)).scalar_one_or_none()
    if not desig:
        return False
    if desig.is_system:
        return True
    for dp in (desig.permissions or []):
        if dp.permission_key == "manage_autodialer_settings":
            scope_val = dp.scope.value if hasattr(dp.scope, "value") else str(dp.scope)
            if scope_val.lower() == "all":
                return True
    return False


async def require_admin_role(
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
) -> User:
    if current_user.role in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        return current_user
    scope = await check_permission(tenant_db, current_user, "manage_autodialer_settings")
    if scope is not None:
        return current_user
    raise ForbiddenError("You must be an administrator or have manage_autodialer_settings permission to manage master settings.")


async def require_super_admin_role(
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
) -> User:
    if current_user.role == UserRole.SUPER_ADMIN:
        return current_user
    if await _has_explicit_all_master_settings_perm(tenant_db, current_user):
        return current_user
    raise ForbiddenError("Only Super Administrators or users with manage_autodialer_settings (all) permission can modify global organization settings.")


# ==========================================
# 0. ELIGIBLE USERS (SUBSCRIPTION PLAN-AWARE)
# ==========================================

@router.get(
    "/eligible-users",
    response_model=List[EligibleUserResponse],
    summary="Get Users Eligible for Master Settings (Filtered by Subscription Plan)",
)
@router.get(
    "/users/eligible",
    response_model=List[EligibleUserResponse],
    include_in_schema=False,
)
async def get_eligible_users_endpoint(
    feature: Optional[str] = Query(None, description="Feature key to check eligibility for (default: None returns all active users with their plan info)"),
    search: Optional[str] = Query(None, description="Search user by full name, email, or designation"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    admin_user: User = Depends(require_admin_role),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Returns only users whose subscription plans include the requested feature (default: autodialing).
    Integrates with GET Plan API to verify plan feature availability. Excludes plan-less and ineligible users.
    """
    return await MasterSettingsService.get_eligible_users(
        tenant_db=tenant_db,
        master_db=master_db,
        feature=feature,
        search=search,
        designation_id=designation_id,
    )


# ==========================================
# 1. CATALOG DEFINITIONS
# ==========================================

@router.get(
    "/definitions",
    response_model=List[SettingDefinitionResponse],
    summary="Get Configurable Master Settings Catalog",
)
async def get_setting_definitions_endpoint(
    admin_user: User = Depends(require_admin_role),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """Returns all active setting definitions and validation constraints."""
    return await MasterSettingsService.get_definitions(tenant_db)


# ==========================================
# 2. GLOBAL SETTINGS
# ==========================================

@router.get(
    "/global",
    response_model=GlobalSettingsResponse,
    summary="Get Global Organization Settings",
)
async def get_global_settings_endpoint(
    admin_user: User = Depends(require_admin_role),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """Returns global default settings alongside their definitions."""
    defs = await MasterSettingsService.get_definitions(tenant_db)
    global_map = await MasterSettingsService.get_global_settings(tenant_db)
    return {"settings": global_map, "definitions": defs}


@router.put(
    "/global",
    summary="Update Global Organization Settings (Super Admin Only)",
)
async def update_global_settings_endpoint(
    payload: GlobalSettingsUpdateRequest = Body(
        ...,
        openapi_examples={
            "default": {
                "summary": "Master Settings Example",
                "value": {
                    "settings": EXAMPLE_SETTINGS_PAYLOAD,
                },
            }
        },
    ),
    admin_user: User = Depends(require_super_admin_role),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """Updates organization-wide global settings and synchronizes autodialer config."""
    return await MasterSettingsService.update_global_settings(
        db=tenant_db, settings_dict=payload.settings, updated_by_id=admin_user.id
    )


# ==========================================
# 3. GROUP / DESIGNATION SETTINGS
# ==========================================

@router.get(
    "/groups/{designation_id}",
    response_model=GroupSettingsResponse,
    summary="Get Group Settings by Designation",
)
async def get_group_settings_endpoint(
    designation_id: int,
    admin_user: User = Depends(require_admin_role),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """Retrieves group settings configured for a specific designation with global fallback."""
    return await MasterSettingsService.get_group_settings(tenant_db, designation_id)


@router.put(
    "/groups/{designation_id}",
    response_model=GroupSettingsResponse,
    summary="Update Group Settings by Designation",
)
async def update_group_settings_endpoint(
    designation_id: int,
    payload: GroupSettingsUpdateRequest = Body(
        ...,
        openapi_examples={
            "default": {
                "summary": "Group Settings Example",
                "value": {
                    "settings": EXAMPLE_SETTINGS_PAYLOAD,
                },
            }
        },
    ),
    admin_user: User = Depends(require_admin_role),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
):
    """Sets or overrides settings for all users assigned to this designation with plan validation."""
    return await MasterSettingsService.update_group_settings(
        db=tenant_db,
        designation_id=designation_id,
        settings_dict=payload.settings,
        updated_by_id=admin_user.id,
        master_db=master_db,
    )


# ==========================================
# 4. INDIVIDUAL & EFFECTIVE USER SETTINGS
# ==========================================

async def _ensure_user_settings_access(
    tenant_db: AsyncSession,
    current_user: User,
    target_user_id: int,
    allow_update_user_details_view: bool = False,
) -> None:
    if current_user.role in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        return
    if current_user.id == target_user_id and allow_update_user_details_view:
        return

    ranks = {"all": 3, "team": 2, "own": 1}
    perm_keys = ["manage_autodialer_settings"]
    if allow_update_user_details_view:
        perm_keys.append("update_user_details")

    best_scope = max(
        [await check_permission(tenant_db, current_user, k) for k in perm_keys],
        key=lambda s: ranks.get(s or "", 0),
    )
    if best_scope is None:
        raise ForbiddenError("You do not have permission to manage or view user autodialer settings.")
    if best_scope == "team":
        subtree_ids = await get_subtree_user_ids(tenant_db, current_user.id)
        if target_user_id not in subtree_ids and target_user_id != current_user.id:
            raise ForbiddenError("Cannot access user autodialer settings outside your reporting subtree.")
    elif best_scope == "own" and target_user_id != current_user.id:
        raise ForbiddenError("You can only modify your own autodialer settings.")


@router.get(
    "/users/{user_id}/effective",
    response_model=EffectiveUserSettingsResponse,
    summary="Get Effective Settings for User (Resolved Precedence)",
)
async def get_effective_user_settings_endpoint(
    user_id: int,
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """
    Computes effective user settings through three-tier precedence:
    User Override > Designation Setting > Global Setting > System Default.
    """
    await _ensure_user_settings_access(
        tenant_db, current_user, user_id, allow_update_user_details_view=True
    )
    return await MasterSettingsService.get_effective_user_settings(tenant_db, user_id)


@router.put(
    "/users/{user_id}",
    response_model=EffectiveUserSettingsResponse,
    summary="Set Individual User Overrides",
)
async def update_user_settings_endpoint(
    user_id: int,
    payload: UserSettingOverrideRequest = Body(
        ...,
        openapi_examples={
            "default": {
                "summary": "User Overrides Example",
                "value": {
                    "settings": EXAMPLE_SETTINGS_PAYLOAD,
                },
            }
        },
    ),
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
):
    """Applies specific overrides to an individual user, validating their subscription plan entitlements."""
    await _ensure_user_settings_access(
        tenant_db, current_user, user_id, allow_update_user_details_view=False
    )
    return await MasterSettingsService.update_user_settings(
        db=tenant_db,
        user_id=user_id,
        settings_dict=payload.settings,
        updated_by_id=current_user.id,
        master_db=master_db,
    )


# ==========================================
# 5. BULK USER SETTINGS
# ==========================================

@router.post(
    "/bulk-users",
    response_model=BulkUserSettingResponse,
    summary="Bulk Apply Settings Overrides to Selected Users",
)
async def apply_bulk_user_settings_endpoint(
    payload: BulkUserSettingRequest = Body(
        ...,
        openapi_examples={
            "default": {
                "summary": "Bulk Users Example",
                "value": {
                    "user_ids": [2, 3, 4],
                    "settings": EXAMPLE_SETTINGS_PAYLOAD,
                    "atomic": True,
                },
            }
        },
    ),
    admin_user: User = Depends(require_admin_role),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
):
    """Applies setting overrides to multiple selected users with plan feature validation across all users."""
    return await MasterSettingsService.apply_bulk_user_settings(
        db=tenant_db,
        user_ids=payload.user_ids,
        settings_dict=payload.settings,
        updated_by_id=admin_user.id,
        master_db=master_db,
        atomic=payload.atomic,
    )


# ==========================================
# 6. RESET TO DEFAULT
# ==========================================

@router.delete(
    "/overrides",
    response_model=ResetOverridesResponse,
    summary="Reset User or Group Overrides to Inherited Defaults",
)
async def reset_overrides_endpoint(
    payload: ResetOverridesRequest,
    admin_user: User = Depends(require_admin_role),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """
    Removes user-level or group-level overrides, reverting back to parent inheritance.
    If 'keys' is specified, only resets those keys. Otherwise, resets all overrides.
    """
    return await MasterSettingsService.reset_overrides(
        db=tenant_db,
        scope_type=payload.scope_type,
        scope_id=payload.scope_id,
        keys=payload.keys,
        updated_by_id=admin_user.id,
    )


# ==========================================
# 7. AUDIT LOGS
# ==========================================

@router.get(
    "/audit-logs",
    response_model=AuditLogsListResponse,
    summary="View Settings Change Audit Logs",
)
async def get_audit_logs_endpoint(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    setting_key: Optional[str] = Query(None),
    scope_type: Optional[str] = Query(None),
    user_id: Optional[int] = Query(None),
    actor_id: Optional[int] = Query(None),
    admin_user: User = Depends(require_admin_role),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """Retrieves paginated audit log history of settings changes."""
    return await MasterSettingsService.get_audit_logs(
        db=tenant_db,
        page=page,
        page_size=page_size,
        setting_key=setting_key,
        scope_type=scope_type,
        user_id=user_id,
        actor_id=actor_id,
    )
