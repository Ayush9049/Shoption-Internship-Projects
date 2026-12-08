import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_master_db
from app.core.security import decode_access_token
from app.modules.organizations.models import Organization
from app.shared.exceptions import ForbiddenError, UnauthorizedError, NotFoundError

security_scheme = HTTPBearer(auto_error=True)


async def get_tenant_token_payload(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
) -> dict:
    """
    Decodes and validates a client tenant JWT access token.
    Ensures 'sub' (user_id) and 'tenant_id' claims exist in the token payload.
    """
    token = credentials.credentials
    try:
        payload = decode_access_token(token)
        has_org = "tenant_id" in payload or "org_id" in payload or "org_code" in payload
        if "sub" not in payload or not has_org:
            raise UnauthorizedError("Invalid token payload: missing sub or organization identifier (tenant_id/org_code)")
        return payload
    except jwt.PyJWTError as e:
        raise UnauthorizedError(f"Could not validate credentials: {str(e)}")


def require_full_access_token(
    payload: dict = Depends(get_tenant_token_payload),
) -> dict:
    """
    Central Auth Guard Dependency for protected client tenant routes.
    Rejects any token with scope="password_reset_only" with a 403 Forbidden error,
    forcing the user to call /auth/change-password first.
    """
    scope = payload.get("scope")
    if scope == "password_reset_only":
        raise ForbiddenError("Password change required. Please complete password change first via /auth/change-password.")
    return payload


def get_tenant_user_for_change_password(
    payload: dict = Depends(get_tenant_token_payload),
) -> dict:
    """
    Dependency for /auth/change-password route.
    Accepts both 'password_reset_only' scoped tokens and 'full_access' tokens,
    allowing both forced initial password change and voluntary password changes.
    """
    return payload


async def get_account_auth_payload(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
) -> dict:
    """
    Decodes and validates a JWT token for account / onboarding status checks.
    Accepts:
    - 'onboarding' scoped tokens
    - 'set_initial_password' scoped tokens
    - 'full_access' tokens
    """
    token = credentials.credentials
    try:
        payload = decode_access_token(token)
        if "email" not in payload and "sub" not in payload and "tenant_id" not in payload and "org_id" not in payload:
            raise UnauthorizedError("Invalid token payload: missing identity claims")
        return payload
    except jwt.PyJWTError as e:
        raise UnauthorizedError(f"Could not validate credentials: {str(e)}")


async def require_verified_organization(
    payload: dict = Depends(require_full_access_token),
    master_session: AsyncSession = Depends(get_master_db),
) -> Organization:
    """
    Central Verification Guard Dependency for tenant administrative operations.
    Validates that the client organization is fully approved & verified by LeadLens:
    1. If verification_status='rejected': raises 403 Forbidden with code 'ORGANIZATION_VERIFICATION_REJECTED'.
    2. If not verified (pending): raises 403 Forbidden with code 'ORGANIZATION_NOT_VERIFIED'.
    3. If verified (is_verified=True, verification_status='verified'): returns Organization.
    """
    tenant_id = payload.get("tenant_id") or payload.get("org_id")
    org_code = payload.get("org_code")

    if tenant_id is not None:
        stmt = select(Organization).where(Organization.id == int(tenant_id))
    elif org_code:
        stmt = select(Organization).where(Organization.org_code == str(org_code).strip())
    else:
        raise UnauthorizedError("No organization identifier in token payload")

    res = await master_session.execute(stmt)
    org = res.scalar_one_or_none()
    if not org:
        raise NotFoundError("Organization linked to this token was not found")

    v_status = str(org.verification_status or "pending").lower()
    if v_status == "rejected":
        rej_detail = f": {org.rejection_reason}" if org.rejection_reason else "."
        raise ForbiddenError(
            f"Organization verification was declined{rej_detail} This action is disabled. Please contact support.",
            code="ORGANIZATION_VERIFICATION_REJECTED",
        )

    if not org.is_verified or v_status != "verified":
        raise ForbiddenError(
            "Organization verification is pending approval by the LeadLens team. Adding designations, onboarding employees, and assigning plans are locked until verification is approved.",
            code="ORGANIZATION_NOT_VERIFIED",
        )

    return org


