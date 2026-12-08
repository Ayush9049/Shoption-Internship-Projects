from typing import Callable, AsyncGenerator
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import joinedload
from app.core.database import get_master_db, tenant_db_manager
from app.modules.auth.dependencies import require_full_access_token
from app.modules.hierarchy.service import check_permission
from app.modules.tenant_users.models import User, TenantUserStatus
from app.shared.exceptions import ForbiddenError, UnauthorizedError


async def get_tenant_db(
    payload: dict = Depends(require_full_access_token),
    master_session: AsyncSession = Depends(get_master_db),
) -> AsyncGenerator[AsyncSession, None]:
    """
    FastAPI dependency yielding an active AsyncSession connected to the client tenant database.
    Resolves the organization ID or org_code from the authenticated JWT token payload and commits changes on clean exit.
    """
    org_id = payload.get("tenant_id") or payload.get("org_id")
    org_code = payload.get("org_code")

    if org_id is not None:
        tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(int(org_id), master_session)
    elif org_code:
        tenant_session = await tenant_db_manager.get_tenant_session_by_org_code(str(org_code), master_session)
    else:
        raise UnauthorizedError("Invalid token payload: missing organization identifier (tenant_id or org_code)")
    async with tenant_session:
        try:
            yield tenant_session
            await tenant_session.commit()
        except Exception:
            await tenant_session.rollback()
            raise


async def get_current_tenant_user(
    payload: dict = Depends(require_full_access_token),
    db: AsyncSession = Depends(get_tenant_db),
) -> User:
    """
    FastAPI dependency returning the User model instance of the currently authenticated tenant user.
    """
    user_id = int(payload["sub"])
    stmt = select(User).options(joinedload(User.designation)).where(User.id == user_id)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()
    if not user:
        raise UnauthorizedError("Authenticated tenant user account was not found")
    if user.status == TenantUserStatus.DISABLED:
        raise ForbiddenError(
            "Your user account has been deactivated. You do not have access to LeadLens.",
            code="USER_DEACTIVATED"
        )
    return user


def require_permission(permission_key: str) -> Callable:
    """
    Parameterized Dependency Factory for permission validation and scope resolution.

    Verifies the authenticated user's designation possesses `permission_key`.
    If not granted, raises HTTP 403 Forbidden (`ForbiddenError`).
    If granted, returns the resolved access scope string ("own", "team", or "all").

    EXAMPLE USAGE PATTERN:
    ----------------------
    ```python
    @router.get("/admin/call-logs")
    async def list_call_logs(
        scope: str = Depends(require_permission("view_call_logs")),
        current_user: User = Depends(get_current_tenant_user),
        db: AsyncSession = Depends(get_tenant_db),
    ):
        query = select(CallLog)

        if scope == "own":
            # Own scope: user can only access their own call logs
            query = query.where(CallLog.user_id == current_user.id)
        elif scope == "team":
            # Team scope: user can access call logs for all users in their reporting subtree
            team_user_ids = await get_subtree_user_ids(db, current_user.id)
            query = query.where(CallLog.user_id.in_(team_user_ids))
        elif scope == "all":
            # All scope: organization-wide access, no filter applied
            pass

        result = await db.execute(query)
        return result.scalars().all()
    ```
    """
    async def permission_checker(
        current_user: User = Depends(get_current_tenant_user),
        db: AsyncSession = Depends(get_tenant_db),
    ) -> str:
        scope = await check_permission(db, current_user, permission_key)
        if scope is None:
            raise ForbiddenError(f"You do not have permission to perform '{permission_key}'")
        return scope

    return permission_checker
