import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_master_db
from app.core.security import decode_access_token
from app.modules.owner_portal.models import OwnerUser, OwnerRole
from app.shared.exceptions import ForbiddenError, UnauthorizedError

security_scheme = HTTPBearer(auto_error=True)


async def get_current_owner_user(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
    db: AsyncSession = Depends(get_master_db),
) -> OwnerUser:
    """
    FastAPI dependency validating JWT bearer token for internal owner portal routes.
    Resolves the associated OwnerUser record from the master database.
    """
    token = credentials.credentials
    try:
        payload = decode_access_token(token)
        owner_id = payload.get("sub")
        if owner_id is None:
            raise UnauthorizedError("Invalid token payload: missing subject")
        owner_id = int(owner_id)
    except (jwt.PyJWTError, ValueError) as e:
        raise UnauthorizedError(f"Could not validate credentials: {str(e)}")

    stmt = select(OwnerUser).where(OwnerUser.id == owner_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        raise UnauthorizedError("Owner user account associated with token no longer exists")

    return user


def require_owner_role(
    current_user: OwnerUser = Depends(get_current_owner_user),
) -> OwnerUser:
    """
    Role-based access control dependency.
    Ensures the current authenticated user has the 'owner' role.
    Reviewers are prohibited from performing mutation actions like approval/rejection.
    """
    if current_user.role != OwnerRole.OWNER:
        raise ForbiddenError("Only users with 'owner' role can execute registration approvals or rejections")
    return current_user
