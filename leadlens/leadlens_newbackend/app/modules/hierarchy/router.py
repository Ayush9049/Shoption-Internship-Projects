from typing import List
from fastapi import APIRouter, Depends, status, UploadFile, File, Response
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.hierarchy.dependencies import (
    get_current_tenant_user,
    get_tenant_db,
    require_permission,
)
from app.core.database import get_master_db
from app.modules.auth.dependencies import require_verified_organization, require_full_access_token
from app.modules.hierarchy.schemas import (
    DesignationCreate,
    DesignationPermissionSet,
    DesignationResponse,
    DesignationUpdate,
    DesignationBulkUploadResponse,
    OrgTreeNode,
    PermissionResponse,
    ReportingLineUpdate,
    UserEffectivePermissionsResponse,
    UserPermissionSet,
    UserSummaryResponse,
)
from app.modules.hierarchy.service import (
    assign_reporting_line,
    check_permission,
    create_designation,
    bulk_create_designations,
    get_designation_template_bytes,
    delete_designation,
    get_designation,
    get_direct_reports,
    get_org_tree,
    get_subtree_user_ids,
    get_user_effective_permissions,
    list_designations,
    list_permissions,
    reset_user_permissions,
    set_designation_permissions,
    set_user_permissions,
    update_designation,
)
from app.modules.tenant_users.models import User
from app.shared.exceptions import ForbiddenError
from sqlalchemy import select

router = APIRouter(prefix="/admin", tags=["Client Organization Hierarchy & Permissions"])


@router.get(
    "/permissions",
    response_model=List[PermissionResponse],
    status_code=status.HTTP_200_OK,
    summary="List fixed system permission catalog",
)
async def get_permission_catalog(
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Returns the fixed catalog of permissions available in LeadLens."""
    return await list_permissions(db)


@router.post(
    "/designations",
    response_model=DesignationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new custom designation",
)
async def create_new_designation(
    payload: DesignationCreate,
    scope: str = Depends(require_permission("manage_designations")),
    db: AsyncSession = Depends(get_tenant_db),
    verified_org=Depends(require_verified_organization),
):
    """Creates a new client designation. Requires 'manage_designations' permission and verified organization."""
    return await create_designation(db, title=payload.title, level=payload.level)


@router.post(
    "/designations/bulk-upload",
    response_model=DesignationBulkUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Bulk upload and create client designations via Excel or CSV",
)
async def bulk_upload_designations_route(
    file: UploadFile = File(...),
    scope: str = Depends(require_permission("manage_designations")),
    db: AsyncSession = Depends(get_tenant_db),
    verified_org=Depends(require_verified_organization),
):
    """
    Uploads an Excel (.xlsx/.xls) or CSV (.csv) file to create multiple designations at once.
    Requires 'manage_designations' permission.
    """
    file_bytes = await file.read()
    return await bulk_create_designations(db, file_bytes=file_bytes, filename=file.filename or "upload.xlsx")


@router.get(
    "/designations/bulk-template",
    status_code=status.HTTP_200_OK,
    summary="Download Excel template for bulk designation creation",
)
async def download_designation_template_route(
    current_user: User = Depends(get_current_tenant_user),
):
    """Returns a ready-to-use styled Excel template for bulk designation upload."""
    content = get_designation_template_bytes()
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="designations_template.xlsx"'},
    )


@router.get(
    "/designations",
    response_model=List[DesignationResponse],
    status_code=status.HTTP_200_OK,
    summary="List organization designations ordered by level rank",
)
async def get_designations(
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Returns organization designations scoped by user permissions ('all' or 'team')."""
    scope = await check_permission(db, current_user, "manage_designations")
    if scope is None:
        scope = await check_permission(db, current_user, "manage_users")
    if scope is None:
        raise ForbiddenError("You do not have permission to view designations ('manage_designations')")
    return await list_designations(db, acting_user=current_user, scope=scope)


@router.get(
    "/designations/{id}",
    response_model=DesignationResponse,
    status_code=status.HTTP_200_OK,
    summary="Get single designation details with permissions and watch users",
)
async def get_single_designation(
    id: int,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Returns single designation details including its assigned permissions and watch users."""
    scope = await check_permission(db, current_user, "manage_designations")
    if scope is None:
        scope = await check_permission(db, current_user, "manage_users")
    if scope is None:
        raise ForbiddenError("You do not have permission to view designation details ('manage_designations')")
    if scope == "team":
        subtree_ids = await get_subtree_user_ids(db, current_user.id)
        desig_id_res = await db.execute(
            select(User.designation_id).where(
                User.id.in_(subtree_ids),
                User.designation_id == id,
            )
        )
        is_in_team = desig_id_res.scalar_one_or_none() is not None
        if not is_in_team and current_user.designation_id != id:
            raise ForbiddenError("You do not have permission to access designations outside your team")
    return await get_designation(db, designation_id=id)


@router.patch(
    "/designations/{id}",
    response_model=DesignationResponse,
    status_code=status.HTTP_200_OK,
    summary="Update designation title or level rank",
)
async def modify_designation(
    id: int,
    payload: DesignationUpdate,
    scope: str = Depends(require_permission("manage_designations")),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Updates designation attributes. Rejects editing system designations."""
    return await update_designation(db, designation_id=id, title=payload.title, level=payload.level)


@router.delete(
    "/designations/{id}",
    status_code=status.HTTP_200_OK,
    summary="Delete a designation",
)
async def remove_designation(
    id: int,
    scope: str = Depends(require_permission("manage_designations")),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Deletes a designation. Rejects system designations and designations currently assigned to users."""
    await delete_designation(db, designation_id=id)
    return {"message": f"Designation ID {id} deleted successfully"}


@router.get(
    "/designations/{id}/permissions",
    response_model=DesignationResponse,
    status_code=status.HTTP_200_OK,
    summary="Get designation permissions and watch users",
)
async def get_designation_permissions(
    id: int,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Returns permissions and watch users configured for the specified designation."""
    return await get_designation(db, designation_id=id)


@router.patch(
    "/designations/{id}/permissions",
    response_model=DesignationResponse,
    status_code=status.HTTP_200_OK,
    summary="Set or replace designation permissions and access scopes",
)
async def update_designation_permissions(
    id: int,
    payload: DesignationPermissionSet,
    scope: str = Depends(require_permission("manage_designations")),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Sets or replaces designation permissions. Rejects modifying system designations."""
    return await set_designation_permissions(
        db, designation_id=id, permissions=payload.permissions, watch_users=payload.watch_users
    )


@router.get(
    "/users/me/permissions",
    response_model=UserEffectivePermissionsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get current user effective permissions and watch users",
)
async def get_my_permissions(
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Returns effective permissions and watch users for the currently authenticated user."""
    return await get_user_effective_permissions(db, user_id=current_user.id)


@router.get(
    "/users/{id}/permissions",
    response_model=UserEffectivePermissionsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get user effective permissions and watch users by user ID",
)
async def get_user_permissions(
    id: int,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Returns effective permissions and watch users for the specified user."""
    return await get_user_effective_permissions(db, user_id=id)


@router.patch(
    "/users/{id}/permissions",
    response_model=UserEffectivePermissionsResponse,
    status_code=status.HTTP_200_OK,
    summary="Set custom permissions and watch users for a specific user",
)
@router.put(
    "/users/{id}/permissions",
    response_model=UserEffectivePermissionsResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
async def update_user_permissions(
    id: int,
    payload: UserPermissionSet,
    acting_user: User = Depends(get_current_tenant_user),
    scope: str = Depends(require_permission("manage_designations")),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Sets custom effective permissions (auto-diffed against the user's designation)
    and optional per-user watch users for the specified user.
    """
    return await set_user_permissions(
        db,
        user_id=id,
        permissions=payload.permissions,
        watch_users=payload.watch_users,
        acting_user=acting_user,
        acting_scope=scope,
    )


@router.delete(
    "/users/{id}/permissions",
    response_model=UserEffectivePermissionsResponse,
    status_code=status.HTTP_200_OK,
    summary="Reset user permissions and watch users back to designation defaults",
)
async def clear_user_permissions(
    id: int,
    acting_user: User = Depends(get_current_tenant_user),
    scope: str = Depends(require_permission("manage_designations")),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Clears all per-user permission and watch-user overrides, reverting to role defaults."""
    return await reset_user_permissions(
        db,
        user_id=id,
        acting_user=acting_user,
        acting_scope=scope,
    )


@router.patch(
    "/users/{id}/reporting-line",
    response_model=UserSummaryResponse,
    status_code=status.HTTP_200_OK,
    summary="Assign or reassign user manager / reporting line",
)
async def update_user_reporting_line(
    id: int,
    payload: ReportingLineUpdate,
    acting_user: User = Depends(get_current_tenant_user),
    scope: str = Depends(require_permission("manage_users")),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Updates a user's reports_to_user_id. Rejects self-reporting, circular hierarchy cycles,
    and out-of-subtree assignments for team-scoped managers.
    """
    updated_user = await assign_reporting_line(
        db, user_id=id, new_manager_id=payload.new_manager_id, acting_user=acting_user
    )
    return UserSummaryResponse.model_validate(updated_user)


@router.get(
    "/users/{id}/direct-reports",
    response_model=List[UserSummaryResponse],
    status_code=status.HTTP_200_OK,
    summary="List direct reports for a user",
)
async def list_direct_reports(
    id: int,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Returns users whose reports_to_user_id directly matches the specified user ID."""
    reports = await get_direct_reports(db, user_id=id)
    return [UserSummaryResponse.model_validate(u) for u in reports]


@router.get(
    "/users/{id}/team",
    response_model=List[UserSummaryResponse],
    status_code=status.HTTP_200_OK,
    summary="List full reporting subtree for a user",
)
async def list_team_subtree(
    id: int,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Returns all users within the specified user's reporting subtree (at any depth)."""
    subtree_ids = await get_subtree_user_ids(db, root_user_id=id)
    if not subtree_ids:
        return []
    res = await db.execute(select(User).where(User.id.in_(subtree_ids)).order_by(User.id.asc()))
    users = list(res.scalars().all())
    return [UserSummaryResponse.model_validate(u) for u in users]


@router.get(
    "/hierarchy/tree",
    response_model=List[OrgTreeNode],
    status_code=status.HTTP_200_OK,
    summary="Get nested organizational chart tree",
)
async def get_full_org_tree(
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """Returns the nested organizational hierarchy tree scoped by user permission ('all' or 'team')."""
    scope = await check_permission(db, current_user, "manage_users")
    if scope is None:
        raise ForbiddenError("You do not have permission to view organizational hierarchy ('manage_users')")
    return await get_org_tree(db, acting_user=current_user, scope=scope)


@router.get(
    "/organization/details",
    summary="Get organization details linked to current user Bearer token",
)
@router.get(
    "/organization",
    summary="Get organization details linked to current user Bearer token",
    include_in_schema=False,
)
async def get_admin_organization_details(
    token_payload: dict = Depends(require_full_access_token),
    master_session: AsyncSession = Depends(get_master_db),
):
    """
    Returns organization profile, verification status, and permission flags
    for the admin console.
    """
    from app.modules.auth.router import get_current_user_organization
    return await get_current_user_organization(token_payload=token_payload, master_session=master_session)
