from datetime import datetime, timedelta, timezone
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.datetime_utils import now_ist
from app.modules.hierarchy.models import Designation, DesignationPermission, Permission, PermissionScope
from app.modules.hierarchy.service import seed_permissions
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.shared.exceptions import ConflictError, NotFoundError


async def create_initial_super_admin(
    tenant_session: AsyncSession,
    full_name: str,
    email: str,
    temp_password_hash: str
) -> User:
    """
    Creates the first Super Admin user record inside a client's isolated database.
    1. Creates system Designation 'Super Admin' (level=1, is_system=True).
    2. Grants all catalog permissions with scope='all'.
    3. Creates User with this designation_id and reports_to_user_id=None.
    """
    email_clean = email.strip().lower()
    stmt = select(User).where(User.email == email_clean)
    result = await tenant_session.execute(stmt)
    if result.scalar_one_or_none():
        raise ConflictError(f"User with email '{email_clean}' already exists in tenant database")

    # Seed catalog permissions if missing
    await seed_permissions(tenant_session)

    # 1. Create or fetch system Super Admin designation
    desig_stmt = select(Designation).where(Designation.title == "Super Admin", Designation.is_system == True)
    desig_res = await tenant_session.execute(desig_stmt)
    super_admin_desig = desig_res.scalar_one_or_none()

    if not super_admin_desig:
        super_admin_desig = Designation(title="Super Admin", level=1, is_system=True)
        tenant_session.add(super_admin_desig)
        await tenant_session.flush()

    # 2. Grant all catalog permissions with scope="all"
    perms_res = await tenant_session.execute(select(Permission))
    all_perms = perms_res.scalars().all()
    for perm in all_perms:
        dp_stmt = select(DesignationPermission).where(
            DesignationPermission.designation_id == super_admin_desig.id,
            DesignationPermission.permission_key == perm.key
        )
        dp_res = await tenant_session.execute(dp_stmt)
        if not dp_res.scalar_one_or_none():
            tenant_session.add(
                DesignationPermission(
                    designation_id=super_admin_desig.id,
                    permission_key=perm.key,
                    scope=PermissionScope.ALL,
                )
            )
    await tenant_session.flush()

    # 3. Create Super Admin User
    now = now_ist()
    super_admin = User(
        full_name=full_name.strip(),
        email=email_clean,
        password_hash=temp_password_hash,
        role=UserRole.SUPER_ADMIN,
        status=TenantUserStatus.INVITED,
        must_change_password=True,
        credential_expires_at=now + timedelta(hours=72),
        designation_id=super_admin_desig.id,
        reports_to_user_id=None,
    )
    tenant_session.add(super_admin)
    await tenant_session.flush()
    return super_admin


async def activate_tenant_user(
    tenant_session: AsyncSession,
    user_id: int,
    hashed_password: str
) -> User:
    """
    Sets the password hash and transitions user status from INVITED to ACTIVE.
    """
    stmt = select(User).where(User.id == user_id)
    result = await tenant_session.execute(stmt)
    user = result.scalar_one_or_none()
    if not user:
        raise NotFoundError(f"User ID {user_id} not found in tenant database")

    user.password_hash = hashed_password
    user.status = TenantUserStatus.ACTIVE
    await tenant_session.flush()
    return user
