"""
Setup Invite Service & Token Lifecycle Management.

SECURITY & ARCHITECTURE RATIONALE:
-----------------------------------
1. Setup Token Generation:
   When an owner approves a client registration request, a cryptographically secure
   32-byte URL-safe string is generated via `secrets.token_urlsafe(32)`.
2. Hashing at Rest:
   Storing raw setup tokens in the database exposes client accounts to hijacking if a database
   dump or backup is compromised. We store only SHA-256 hashes of tokens in `setup_invites.token`.
3. Multi-DB Atomicity:
   Completing setup requires state updates across TWO physical databases:
   - Master Database: Mark `setup_invites.used_at = now()`, transition `organizations.status = ACTIVE`.
   - Tenant Database: Set `users.password_hash = hash(pwd)`, transition `users.status = ACTIVE`.
   Both transactions are flushed and committed cleanly.
"""

from datetime import datetime, timedelta, timezone
from typing import Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.config import settings
from app.core.database import tenant_db_manager
from app.core.datetime_utils import now_ist, IST
from app.core.security import generate_setup_token, hash_token, hash_password
from app.modules.organizations.models import Organization, OrganizationStatus
from app.modules.setup.models import SetupInvite
from app.modules.tenant_users.service import activate_tenant_user
from app.modules.tenant_users.models import User
from app.shared.exceptions import NotFoundError, ValidationError


async def create_setup_invite(
    master_session: AsyncSession,
    organization_id: int,
    email: str
) -> Tuple[str, SetupInvite]:
    """
    Generates a raw token and saves its SHA-256 hash into the master `setup_invites` table.
    
    Returns:
        Tuple[str, SetupInvite]: (raw_url_safe_token, setup_invite_record)
    """
    raw_token = generate_setup_token()
    token_hash = hash_token(raw_token)
    expires_at = now_ist() + timedelta(hours=settings.SETUP_TOKEN_EXPIRE_HOURS)

    invite = SetupInvite(
        organization_id=organization_id,
        email=email.strip().lower(),
        token=token_hash,
        expires_at=expires_at
    )
    master_session.add(invite)
    await master_session.flush()
    return raw_token, invite


async def validate_setup_token(
    master_session: AsyncSession,
    raw_token: str
) -> Tuple[SetupInvite, Organization]:
    """
    Validates a raw setup token provided by the client.
    Checks expiration, usage, and existence.
    
    Returns:
        Tuple[SetupInvite, Organization]
    """
    token_hash = hash_token(raw_token)
    stmt = select(SetupInvite).where(SetupInvite.token == token_hash)
    result = await master_session.execute(stmt)
    invite = result.scalar_one_or_none()

    if not invite:
        raise NotFoundError("Invalid setup token")

    if invite.used_at is not None:
        raise ValidationError("This setup token has already been used to configure an account")

    now = now_ist()
    # Handle timezone aware comparison
    expires = invite.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=IST)

    if expires < now:
        raise ValidationError("This setup invite token has expired. Please contact support")

    stmt_org = select(Organization).where(Organization.id == invite.organization_id)
    res_org = await master_session.execute(stmt_org)
    org = res_org.scalar_one_or_none()

    if not org:
        raise NotFoundError(f"Organization ID {invite.organization_id} associated with invite not found")

    return invite, org


async def complete_setup(
    master_session: AsyncSession,
    raw_token: str,
    password: str
) -> Tuple[Organization, str]:
    """
    Finalizes client onboarding:
    1. Validates raw setup token.
    2. Sets administrator password and activates Super Admin user in tenant database.
    3. Marks setup invite as used and Organization as ACTIVE in master database.
    """
    invite, org = await validate_setup_token(master_session, raw_token)

    # 1. Resolve active tenant session
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org.id, master_session)
    async with tenant_session:
        try:
            # 2. Find super admin user in tenant database
            stmt_user = select(User).where(User.email == invite.email)
            res_user = await tenant_session.execute(stmt_user)
            tenant_user = res_user.scalar_one_or_none()

            if not tenant_user:
                raise NotFoundError(f"Tenant user with email '{invite.email}' not found in client database")

            # 3. Update tenant user with hashed password and ACTIVE status
            pwd_hash = hash_password(password)
            await activate_tenant_user(tenant_session, tenant_user.id, pwd_hash)
            await tenant_session.commit()
        except Exception:
            await tenant_session.rollback()
            raise

    # 4. Update master database: mark invite used and organization active
    now = now_ist()
    invite.used_at = now
    org.status = OrganizationStatus.ACTIVE
    await master_session.commit()

    return org, invite.email
