from typing import Optional, List, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete, text, or_
from sqlalchemy.orm import joinedload, selectinload
from app.modules.hierarchy.models import (
    Designation,
    DesignationPermission,
    DesignationAnalyticsWatch,
    Permission,
    PermissionScope,
    UserPermission,
    UserAnalyticsWatch,
    serialize_watch_entries,
)
from app.modules.hierarchy.schemas import (
    PermissionWithScope,
    OrgTreeNode,
    DesignationResponse,
    DesignationWatchUserItem,
    DesignationBulkUploadResponse,
    DesignationBulkUploadErrorItem,
)
from app.modules.tenant_users.models import User, UserRole
from app.shared.exceptions import NotFoundError, ValidationError, ForbiddenError, ConflictError

FIXED_PERMISSIONS = [
    {"key": "view_call_logs", "description": "View call logs"},
    {"key": "play_recordings", "description": "Play call audio recordings"},
    {"key": "manage_users", "description": "Manage organization users and reporting structure"},
    {"key": "manage_designations", "description": "Manage designations and role permissions"},
    {"key": "view_billing", "description": "View billing and subscription info"},
    {"key": "export_reports", "description": "Export analytics and data reports"},
    {"key": "change_own_password", "description": "Allows a user to change their own password"},
    {"key": "sync_call_logs", "description": "Upload your own call log history from a registered device"},
    {"key": "upload_recordings", "description": "Upload call recordings from a registered device"},
    {"key": "manage_integrations", "description": "Manage external integrations and webhook credentials"},
    {"key": "use_dialer", "description": "Use auto-dialer for calling"},
    {"key": "manage_campaigns", "description": "Create and manage campaigns"},
    {"key": "manage_leads", "description": "Manage and assign CRM leads"},
    {"key": "view_leads", "description": "View CRM leads and reports"},
    {"key": "view_dialer_activity", "description": "View auto-dialer activity and session logs"},
    {"key": "manage_autodialer_settings", "description": "Configure autodialer master settings and user permissions"},
    {"key": "watch_analytics", "description": "Watch analytics of other team members and cross-team members"},
    {"key": "manage_lead_stages", "description": "Manage and customize CRM lead stages"},
    {"key": "update_user_details", "description": "Update employee profile details, phone numbers, reporting line, and call duration targets"},
    {"key": "change_user_password", "description": "Change or reset employee login passwords"},
]


async def seed_permissions(db: AsyncSession) -> None:
    """Seeds the fixed permission catalog rows in the tenant database if missing."""
    for perm_data in FIXED_PERMISSIONS:
        stmt = select(Permission).where(Permission.key == perm_data["key"])
        res = await db.execute(stmt)
        if not res.scalar_one_or_none():
            db.add(Permission(key=perm_data["key"], description=perm_data["description"]))
    await db.flush()


ensure_permission_catalog = seed_permissions



async def list_permissions(db: AsyncSession) -> List[Permission]:
    """Returns the fixed permission catalog, ensuring new keys are seeded."""
    await seed_permissions(db)
    stmt = select(Permission).order_by(Permission.key)
    res = await db.execute(stmt)
    return list(res.scalars().all())


async def create_designation(db: AsyncSession, title: str, level: int = 1) -> Designation:
    """Creates a new client designation."""
    designation = Designation(title=title.strip(), level=level, is_system=False)
    db.add(designation)
    await db.flush()
    await db.refresh(designation)
    return designation


async def list_designations(
    db: AsyncSession,
    acting_user: Optional[User] = None,
    scope: Optional[str] = "all",
) -> List[Designation]:
    """Lists designations for this organization, ordered by rank level and scoped by permissions."""
    stmt = (
        select(Designation)
        .options(
            joinedload(Designation.permissions),
            joinedload(Designation.analytics_watches).joinedload(DesignationAnalyticsWatch.target_user).joinedload(User.designation),
        )
        .order_by(Designation.level.asc(), Designation.id.asc())
    )

    if scope == "team" and acting_user is not None:
        subtree_ids = await get_subtree_user_ids(db, acting_user.id)
        if not subtree_ids:
            return []
        desig_id_res = await db.execute(
            select(User.designation_id).where(
                User.id.in_(subtree_ids),
                User.designation_id.isnot(None),
            )
        )
        team_desig_ids = set(desig_id_res.scalars().all())
        if acting_user.designation_id:
            team_desig_ids.add(acting_user.designation_id)
        if not team_desig_ids:
            return []
        stmt = stmt.where(Designation.id.in_(team_desig_ids))

    res = await db.execute(stmt)
    return list(res.unique().scalars().all())


async def get_designation(db: AsyncSession, designation_id: int) -> Designation:
    """Gets designation by ID with permissions and watch users eagerly loaded."""
    stmt = (
        select(Designation)
        .options(
            joinedload(Designation.permissions),
            joinedload(Designation.analytics_watches).joinedload(DesignationAnalyticsWatch.target_user).joinedload(User.designation),
        )
        .where(Designation.id == designation_id)
    )
    res = await db.execute(stmt)
    desig = res.unique().scalar_one_or_none()
    if not desig:
        raise NotFoundError(f"Designation ID {designation_id} not found")
    return desig


async def update_designation(
    db: AsyncSession, designation_id: int, title: Optional[str] = None, level: Optional[int] = None
) -> Designation:
    """Updates designation title/level. Blocks editing system designations."""
    desig = await get_designation(db, designation_id)

    if desig.is_system:
        raise ValidationError("Cannot edit system designations")

    if title is not None:
        desig.title = title.strip()
    if level is not None:
        desig.level = level

    await db.flush()
    return desig


_SCOPE_RANK = {"own": 1, "team": 2, "all": 3}


def _scope_value(scope: object) -> str:
    return scope.value if hasattr(scope, "value") else str(scope).lower()


async def _replace_watch_entries(
    db: AsyncSession,
    watch_cls,
    owner_field: str,
    owner_id: int,
    watch_users: Optional[List[DesignationWatchUserItem]],
) -> None:
    """Replaces analytics watch entries for a designation or a user."""
    if watch_users is None:
        return

    owner_col = getattr(watch_cls, owner_field)
    await db.execute(delete(watch_cls).where(owner_col == owner_id))
    for w in watch_users:
        u_check = await db.execute(select(User).where(User.id == w.user_id))
        target_u = u_check.scalar_one_or_none()
        if not target_u:
            raise NotFoundError(f"User ID {w.user_id} not found to add as watch user")

        db.add(
            watch_cls(
                **{
                    owner_field: owner_id,
                    "target_user_id": w.user_id,
                    "can_view_call_sync": w.can_view_call_sync,
                    "can_view_autodialer": w.can_view_autodialer,
                }
            )
        )


async def _validate_permission_keys(db: AsyncSession, permissions: List[PermissionWithScope]) -> Dict[str, str]:
    """Validates permission keys against the catalog and returns a deduplicated key -> scope dict."""
    if not permissions:
        return {}
    catalog_keys = set((await db.execute(select(Permission.key))).scalars().all())
    desired_map: Dict[str, str] = {}
    for item in permissions:
        if item.permission_key not in catalog_keys:
            raise ValidationError(f"Invalid permission key: '{item.permission_key}'")
        desired_map[item.permission_key] = _scope_value(item.scope)
    return desired_map


async def set_designation_permissions(
    db: AsyncSession,
    designation_id: int,
    permissions: List[PermissionWithScope],
    watch_users: Optional[List[DesignationWatchUserItem]] = None,
) -> Designation:
    """Replaces permissions and watch users assigned to a designation. Blocks modifying system designations."""
    await seed_permissions(db)
    stmt = select(Designation).options(joinedload(Designation.permissions)).where(Designation.id == designation_id)
    res = await db.execute(stmt)
    desig = res.unique().scalar_one_or_none()

    if not desig:
        raise NotFoundError(f"Designation ID {designation_id} not found")

    if desig.is_system:
        raise ValidationError("Cannot modify permissions for system designations")

    desired_map = await _validate_permission_keys(db, permissions)

    # Clear old permissions
    await db.execute(delete(DesignationPermission).where(DesignationPermission.designation_id == designation_id))

    # Insert new permissions
    for perm_key, scope_str in desired_map.items():
        db.add(
            DesignationPermission(
                designation_id=designation_id,
                permission_key=perm_key,
                scope=PermissionScope(scope_str),
            )
        )

    await _replace_watch_entries(db, DesignationAnalyticsWatch, "designation_id", designation_id, watch_users)

    await db.flush()
    db.expire(desig)
    # Refresh designation permissions and watches
    res_updated = await db.execute(
        select(Designation)
        .options(
            joinedload(Designation.permissions),
            joinedload(Designation.analytics_watches).joinedload(DesignationAnalyticsWatch.target_user).joinedload(User.designation),
        )
        .where(Designation.id == designation_id)
    )
    return res_updated.unique().scalar_one()


async def delete_designation(db: AsyncSession, designation_id: int) -> None:
    """Deletes a designation if it is not system-defined and not assigned to any user."""
    stmt = select(Designation).where(Designation.id == designation_id)
    res = await db.execute(stmt)
    desig = res.scalar_one_or_none()

    if not desig:
        raise NotFoundError(f"Designation ID {designation_id} not found")

    if desig.is_system:
        raise ValidationError("Cannot delete system designations")

    # Check if any user has this designation
    user_check = await db.execute(select(User).where(User.designation_id == designation_id))
    if user_check.first():
        raise ConflictError(f"Cannot delete designation ID {designation_id} as it is currently assigned to one or more users")

    await db.delete(desig)
    await db.flush()


async def _get_catalog_keys(db: AsyncSession) -> List[str]:
    res = await db.execute(select(Permission.key))
    keys = list(res.scalars().all())
    if not keys:
        await seed_permissions(db)
        res = await db.execute(select(Permission.key))
        keys = list(res.scalars().all())
    return keys


async def _get_designation_base_map(
    db: AsyncSession,
    user: User,
    catalog_keys: Optional[List[str]] = None,
) -> tuple[Optional[Designation], Dict[str, str]]:
    """Returns (designation_or_none, base permission_key -> scope map from designation)."""
    desig = getattr(user, "designation", None)
    if getattr(user, "designation_id", None) and (
        desig is None or "permissions" not in getattr(desig, "__dict__", {})
    ):
        stmt = (
            select(Designation)
            .options(selectinload(Designation.permissions))
            .where(Designation.id == user.designation_id)
        )
        desig = (await db.execute(stmt)).scalar_one_or_none()

    if not desig:
        return None, {}
    if desig.is_system:
        keys = catalog_keys if catalog_keys is not None else await _get_catalog_keys(db)
        return desig, {k: "all" for k in keys}
    return desig, {dp.permission_key: _scope_value(dp.scope) for dp in (desig.permissions or [])}


async def resolve_user_effective_permission_map(
    db: AsyncSession,
    user: User,
) -> tuple[Dict[str, str], bool]:
    """
    Computes effective permission_key -> scope map for a user by merging:
    super_admin -> all catalog keys as 'all'
    otherwise -> designation base permissions + user_permissions overrides (grant/scope or explicit revoke).
    Returns (effective_map, has_custom_permissions).
    """
    user_role = getattr(user, "role", None)
    role_val = user_role.value if hasattr(user_role, "value") else str(user_role or "")
    role_lower = role_val.lower()

    if role_lower in ["super_admin", "superadmin"]:
        keys = await _get_catalog_keys(db)
        return {k: "all" for k in keys}, False

    _, base_map = await _get_designation_base_map(db, user)
    effective = dict(base_map)

    ov_res = await db.execute(select(UserPermission).where(UserPermission.user_id == user.id))
    overrides = list(ov_res.scalars().all())

    for ov in overrides:
        if ov.granted:
            effective[ov.permission_key] = _scope_value(ov.scope or PermissionScope.OWN)
        else:
            effective.pop(ov.permission_key, None)

    return effective, len(overrides) > 0


async def check_permission(db: AsyncSession, user: User, permission_key: str) -> Optional[str]:
    """
    Returns the scope string ("own"/"team"/"all") if user has the permission, or None if not granted.
    Evaluation order:
    1. Super Admins automatically receive "all".
    2. Explicit UserPermission override (granted=True returns override scope, granted=False returns None).
    3. Effective permissions map (designation permissions merged with user overrides).
    4. Implied permissions based on effective permissions.
    5. Tenant Admin role fallback ("all") unless explicitly revoked in step 2.
    """
    user_role = getattr(user, "role", None)
    role_val = user_role.value if hasattr(user_role, "value") else str(user_role or "")
    role_lower = role_val.lower()

    if role_lower in ["super_admin", "superadmin"]:
        return "all"

    # Explicit user-level override check takes precedence over role & admin fallback
    ov_res = await db.execute(
        select(UserPermission).where(
            UserPermission.user_id == user.id,
            UserPermission.permission_key == permission_key,
        )
    )
    direct_override = ov_res.scalar_one_or_none()
    if direct_override is not None:
        if not direct_override.granted:
            return None
        return _scope_value(direct_override.scope or PermissionScope.OWN)

    effective_map, _ = await resolve_user_effective_permission_map(db, user)
    if permission_key in effective_map:
        return effective_map[permission_key]

    # Implied permissions based on effective permissions
    if permission_key in ["view_leads", "view_campaigns"] and "manage_campaigns" in effective_map:
        return "all"
    if permission_key == "view_dialer_activity" and (
        "manage_campaigns" in effective_map or "manage_autodialer_settings" in effective_map
    ):
        return "all"

    # Admin role fallback: default to "all" scope so Admins without overrides are not locked out
    if role_lower == "admin":
        return "all"

    return None


async def get_subtree_user_ids(db: AsyncSession, root_user_id: int) -> List[int]:
    """
    Returns a list of all user IDs in root_user_id's reporting subtree (including root_user_id itself),
    using a recursive CTE.
    """
    sql = text("""
        WITH RECURSIVE subtree AS (
            SELECT id FROM users WHERE id = :root_id
            UNION ALL
            SELECT u.id FROM users u INNER JOIN subtree s ON u.reports_to_user_id = s.id
        )
        SELECT id FROM subtree
    """)
    res = await db.execute(sql, {"root_id": root_user_id})
    return [row[0] for row in res.fetchall()]


async def _fetch_watch_target_ids(
    db: AsyncSession,
    watch_cls,
    owner_field: str,
    owner_id: int,
    analytics_type: Optional[str],
) -> List[int]:
    """Queries watched target_user_id list for either a user or a designation."""
    stmt = select(watch_cls.target_user_id).where(getattr(watch_cls, owner_field) == owner_id)
    if analytics_type == "call_sync":
        stmt = stmt.where(watch_cls.can_view_call_sync == True)
    elif analytics_type == "autodialer":
        stmt = stmt.where(watch_cls.can_view_autodialer == True)
    elif analytics_type is None:
        stmt = stmt.where(
            or_(
                watch_cls.can_view_call_sync == True,
                watch_cls.can_view_autodialer == True,
            )
        )
    return list((await db.execute(stmt)).scalars().all())


async def resolve_scope_user_ids(
    db: AsyncSession,
    user: User,
    scope: Optional[str],
    analytics_type: Optional[str] = None,
) -> Optional[List[int]]:
    """
    Resolves permission scope to a list of allowed user IDs:
    - 'all' or super_admin -> None (no restriction)
    - 'team' -> subtree user IDs + effective watch users (user override or designation)
    - 'own' or other -> [user.id] + effective watch users (user override or designation)
    """
    user_role = getattr(user, "role", None)
    role_val = user_role.value if hasattr(user_role, "value") else str(user_role or "")
    role_lower = role_val.lower()
    if scope == "all" or role_lower in ["super_admin", "superadmin", "admin"]:
        return None

    allowed_ids = set()
    if scope == "team":
        team_ids = await get_subtree_user_ids(db, user.id)
        allowed_ids.update(team_ids)
    else:
        allowed_ids.add(user.id)

    if getattr(user, "custom_watch_users_enabled", False):
        watch_ids = await _fetch_watch_target_ids(
            db, UserAnalyticsWatch, "user_id", user.id, analytics_type
        )
        allowed_ids.update(watch_ids)
    elif getattr(user, "designation_id", None):
        watch_ids = await _fetch_watch_target_ids(
            db, DesignationAnalyticsWatch, "designation_id", user.designation_id, analytics_type
        )
        allowed_ids.update(watch_ids)

    return list(allowed_ids)


async def assign_reporting_line(
    db: AsyncSession,
    user_id: int,
    new_manager_id: Optional[int],
    acting_user: User,
    permission_keys: Optional[tuple[str, ...]] = None,
) -> User:
    """
    Assigns or updates a user's manager (reports_to_user_id) with validation:
    a. new_manager_id != user_id
    b. CYCLE CHECK: walk upward from new_manager_id; if user_id reached, raise ValidationError.
    c. SCOPE CHECK: if acting_user's manage_users scope is "team", verify new_manager_id is within acting_user's subtree.
    """
    target_res = await db.execute(select(User).where(User.id == user_id))
    target_user = target_res.scalar_one_or_none()
    if not target_user:
        raise NotFoundError(f"User ID {user_id} not found")

    if new_manager_id is not None:
        # a. Same user check
        if new_manager_id == user_id:
            raise ValidationError("User cannot report to themselves")

        # Verify new manager exists
        mgr_res = await db.execute(select(User).where(User.id == new_manager_id))
        new_manager = mgr_res.scalar_one_or_none()
        if not new_manager:
            raise NotFoundError(f"Manager User ID {new_manager_id} not found")

        # b. Cycle check: walk upward from new_manager_id
        curr_id = new_manager_id
        visited = {user_id}
        while curr_id is not None:
            if curr_id in visited:
                raise ValidationError("Reporting line assignment would create a circular hierarchy cycle")
            visited.add(curr_id)
            parent_res = await db.execute(select(User.reports_to_user_id).where(User.id == curr_id))
            curr_id = parent_res.scalar_one_or_none()

        # c. Scope check for acting_user
        rank = {"all": 3, "team": 2, "own": 1, None: 0}
        keys_to_check = permission_keys or ("manage_users",)
        scopes = [await check_permission(db, acting_user, k) for k in keys_to_check]
        acting_scope = max(scopes, key=lambda s: rank.get(s, 0))
        if acting_scope == "team":
            subtree_ids = await get_subtree_user_ids(db, acting_user.id)
            if new_manager_id not in subtree_ids:
                raise ForbiddenError("Team-scoped managers cannot assign reporting lines outside their own reporting branch")

    target_user.reports_to_user_id = new_manager_id
    await db.flush()
    return target_user


async def get_direct_reports(db: AsyncSession, user_id: int) -> List[User]:
    """Returns direct reports for a given user."""
    stmt = select(User).where(User.reports_to_user_id == user_id).order_by(User.id.asc())
    res = await db.execute(stmt)
    return list(res.scalars().all())


async def get_org_tree(
    db: AsyncSession,
    acting_user: Optional[User] = None,
    scope: Optional[str] = "all",
) -> List[OrgTreeNode]:
    """
    Fetches users and builds the organizational chart tree structure in memory.
    If scope is 'team' and acting_user is provided, filters users to acting_user's subtree
    so the tree is rooted at acting_user.
    """
    stmt = select(User).options(
        joinedload(User.designation).joinedload(Designation.permissions)
    ).order_by(User.id.asc())

    if scope == "team" and acting_user is not None:
        subtree_ids = await get_subtree_user_ids(db, acting_user.id)
        if not subtree_ids:
            return []
        stmt = stmt.where(User.id.in_(subtree_ids))
    elif scope == "own" and acting_user is not None:
        stmt = stmt.where(User.id == acting_user.id)

    res = await db.execute(stmt)
    users = list(res.unique().scalars().all())

    # Build lookup map of node instances
    node_map: Dict[int, OrgTreeNode] = {}
    for u in users:
        desig_resp = None
        if u.designation:
            desig_resp = DesignationResponse(
                id=u.designation.id,
                title=u.designation.title,
                level=u.designation.level,
                is_system=u.designation.is_system,
                created_at=u.designation.created_at,
                permissions=[
                    PermissionWithScope(
                        permission_key=dp.permission_key,
                        scope=dp.scope if isinstance(dp.scope, PermissionScope) else PermissionScope(dp.scope)
                    )
                    for dp in u.designation.permissions
                ]
            )

        node_map[u.id] = OrgTreeNode(
            id=u.id,
            full_name=u.full_name,
            email=u.email,
            role=u.role.value if hasattr(u.role, 'value') else str(u.role),
            status=u.status.value if hasattr(u.status, 'value') else str(u.status),
            designation=desig_resp,
            reports_to_user_id=u.reports_to_user_id,
            children=[]
        )

    # Assemble parent-child tree relationships
    roots: List[OrgTreeNode] = []
    for u in users:
        node = node_map[u.id]
        if u.reports_to_user_id and u.reports_to_user_id in node_map:
            parent_node = node_map[u.reports_to_user_id]
            parent_node.children.append(node)
        else:
            roots.append(node)

    return roots


async def _load_user_for_permissions(db: AsyncSession, user_id: int) -> User:
    stmt = (
        select(User)
        .options(
            joinedload(User.designation).joinedload(Designation.permissions),
            joinedload(User.designation)
            .joinedload(Designation.analytics_watches)
            .joinedload(DesignationAnalyticsWatch.target_user)
            .joinedload(User.designation),
            joinedload(User.user_permissions),
            joinedload(User.analytics_watches)
            .joinedload(UserAnalyticsWatch.target_user)
            .joinedload(User.designation),
        )
        .where(User.id == user_id)
    )
    res = await db.execute(stmt)
    user = res.unique().scalar_one_or_none()
    if not user:
        raise NotFoundError(f"User ID {user_id} not found")
    return user


async def get_user_effective_permissions(db: AsyncSession, user_id: int) -> dict:
    """
    Returns resolved permissions (designation + user overrides) and watch users
    (user override when enabled, else designation watch users) for a given user.
    """
    user = await _load_user_for_permissions(db, user_id)
    role_str = user.role if isinstance(user.role, str) else user.role.value
    desig = user.designation

    effective_map, has_custom_perms = await resolve_user_effective_permission_map(db, user)
    perms_list = [
        {"permission_key": k, "scope": PermissionScope(v)}
        for k, v in sorted(effective_map.items())
    ]

    if getattr(user, "custom_watch_users_enabled", False):
        watch_users = serialize_watch_entries(user.analytics_watches)
        has_custom_watches = True
    else:
        watch_users = desig.watch_users if desig else []
        has_custom_watches = False

    return {
        "user_id": user.id,
        "role": role_str,
        "designation_id": user.designation_id,
        "designation_title": desig.title if desig else ("Super Admin" if role_str == "super_admin" else None),
        "has_custom_permissions": has_custom_perms,
        "has_custom_watch_users": has_custom_watches,
        "permissions": perms_list,
        "watch_users": watch_users,
    }


async def _enforce_user_permission_edit_guardrails(
    db: AsyncSession,
    acting_user: Optional[User],
    acting_scope: Optional[str],
    target_user: User,
    desired_map: Optional[Dict[str, str]] = None,
) -> None:
    """Prevents team-scoped or non-admin actors from editing outside subtree or escalating privileges."""
    if not acting_user:
        return

    acting_role = getattr(acting_user, "role", None)
    acting_role_val = acting_role.value if hasattr(acting_role, "value") else str(acting_role or "")
    acting_role_lower = acting_role_val.lower()
    is_privileged = acting_role_lower in ["super_admin", "superadmin", "admin"] or bool(
        getattr(acting_user, "designation", None) and acting_user.designation.is_system
    )

    if acting_scope == "team" and not is_privileged:
        if target_user.id == acting_user.id:
            raise ForbiddenError("You cannot modify your own permissions")
        subtree_ids = await get_subtree_user_ids(db, acting_user.id)
        if target_user.id not in subtree_ids:
            raise ForbiddenError("You do not have permission to modify permissions for users outside your team")
        if desired_map is not None:
            acting_map, _ = await resolve_user_effective_permission_map(db, acting_user)
            for perm_key, desired_scope in desired_map.items():
                held_scope = acting_map.get(perm_key)
                if held_scope is None or _SCOPE_RANK[desired_scope] > _SCOPE_RANK.get(held_scope, 0):
                    raise ForbiddenError(
                        f"Cannot grant '{perm_key}' with scope '{desired_scope}' exceeding your own access"
                    )


async def set_user_permissions(
    db: AsyncSession,
    user_id: int,
    permissions: List[PermissionWithScope],
    watch_users: Optional[List[DesignationWatchUserItem]] = None,
    acting_user: Optional[User] = None,
    acting_scope: Optional[str] = None,
) -> dict:
    """
    Option A: Accepts the full desired permissions list for a user, auto-diffs against
    their designation permissions, and stores user-level overrides (grants & revocations).
    Also replaces per-user analytics watches when watch_users is provided.
    """
    await seed_permissions(db)
    target_user = await _load_user_for_permissions(db, user_id)

    target_role = target_user.role if isinstance(target_user.role, str) else target_user.role.value
    if target_role.lower() in ["super_admin", "superadmin"]:
        raise ValidationError("Cannot modify permissions for super_admin users")

    desired_map = await _validate_permission_keys(db, permissions)
    await _enforce_user_permission_edit_guardrails(
        db, acting_user, acting_scope, target_user, desired_map=desired_map
    )

    catalog_keys = await _get_catalog_keys(db)
    _, base_map = await _get_designation_base_map(db, target_user, catalog_keys=catalog_keys)

    # Clear existing per-user permission overrides and store exact diff against role
    await db.execute(delete(UserPermission).where(UserPermission.user_id == user_id))

    for perm_key, desired_scope in desired_map.items():
        if base_map.get(perm_key) != desired_scope:
            db.add(
                UserPermission(
                    user_id=user_id,
                    permission_key=perm_key,
                    granted=True,
                    scope=PermissionScope(desired_scope),
                )
            )

    for base_key in base_map:
        if base_key not in desired_map:
            db.add(
                UserPermission(
                    user_id=user_id,
                    permission_key=base_key,
                    granted=False,
                    scope=None,
                )
            )

    if watch_users is not None:
        target_user.custom_watch_users_enabled = True
        await _replace_watch_entries(db, UserAnalyticsWatch, "user_id", user_id, watch_users)

    await db.flush()
    db.expire(target_user)
    return await get_user_effective_permissions(db, user_id=user_id)


async def reset_user_permissions(
    db: AsyncSession,
    user_id: int,
    acting_user: Optional[User] = None,
    acting_scope: Optional[str] = None,
) -> dict:
    """Clears all per-user permission and watch-user overrides, reverting to role defaults."""
    target_user = await _load_user_for_permissions(db, user_id)
    await _enforce_user_permission_edit_guardrails(
        db, acting_user, acting_scope, target_user, desired_map=None
    )

    await db.execute(delete(UserPermission).where(UserPermission.user_id == user_id))
    await db.execute(delete(UserAnalyticsWatch).where(UserAnalyticsWatch.user_id == user_id))
    target_user.custom_watch_users_enabled = False

    await db.flush()
    db.expire(target_user)
    return await get_user_effective_permissions(db, user_id=user_id)


async def bulk_create_designations(
    db: AsyncSession,
    file_bytes: bytes,
    filename: str,
) -> DesignationBulkUploadResponse:
    """
    Parses an uploaded Excel (.xlsx) or CSV (.csv) file and creates designations in bulk.
    Skips duplicates gracefully, validates titles, and returns a detailed execution summary.
    """
    from app.shared.excel_parser import parse_tabular_file

    rows = parse_tabular_file(file_bytes, filename)
    if not rows:
        raise ValidationError("Uploaded file contains no data rows.")

    existing_list = await list_designations(db)
    existing_titles = {d.title.strip().lower() for d in existing_list}
    seen_in_file = set()

    created: List[Designation] = []
    skipped_count = 0
    errors: List[DesignationBulkUploadErrorItem] = []

    for row in rows:
        row_num = row.get("__row_number__", 0)
        title_val = (
            row.get("title")
            or row.get("designation")
            or row.get("designation_title")
            or row.get("name")
        )
        if not title_val or not str(title_val).strip():
            errors.append(
                DesignationBulkUploadErrorItem(
                    row=row_num,
                    title=None,
                    reason="Designation title is required",
                )
            )
            continue

        clean_title = str(title_val).strip()
        lower_title = clean_title.lower()

        level_val = row.get("level") or row.get("hierarchy_level") or row.get("rank") or 1
        try:
            level_int = int(level_val)
            if level_int < 1:
                level_int = 1
        except (ValueError, TypeError):
            level_int = 1

        if lower_title in existing_titles or lower_title in seen_in_file:
            skipped_count += 1
            errors.append(
                DesignationBulkUploadErrorItem(
                    row=row_num,
                    title=clean_title,
                    reason=f"Designation '{clean_title}' already exists (skipped)",
                )
            )
            continue

        seen_in_file.add(lower_title)
        new_desig = Designation(
            title=clean_title,
            level=level_int,
            is_system=False,
        )
        db.add(new_desig)
        created.append(new_desig)

    if created:
        await db.flush()
        for d in created:
            await db.refresh(d)

    actual_error_count = len(errors) - skipped_count

    return DesignationBulkUploadResponse(
        total_rows=len(rows),
        created_count=len(created),
        skipped_count=skipped_count,
        error_count=actual_error_count,
        errors=errors,
        created_designations=[
            DesignationResponse(
                id=d.id,
                title=d.title,
                level=d.level,
                is_system=d.is_system,
                created_at=d.created_at,
                permissions=[],
                watch_users=[],
            )
            for d in created
        ],
    )


def get_designation_template_bytes() -> bytes:
    """Builds a styled Excel template for bulk designation creation."""
    from app.shared.excel_parser import generate_styled_excel_template
    headers = ["title", "level"]
    sample_rows = [
        ["Sales Executive", 1],
        ["Senior Sales Executive", 2],
        ["Team Leader", 3],
        ["Area Sales Manager", 4],
        ["Zonal Head", 5],
    ]
    return generate_styled_excel_template(headers, sample_rows, sheet_name="Designations")
