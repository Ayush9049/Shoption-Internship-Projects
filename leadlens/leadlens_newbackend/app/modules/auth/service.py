import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Tuple, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, func
from app.core.database import tenant_db_manager
from app.core.datetime_utils import now_ist, IST
from app.core.security import (
    verify_password,
    hash_password,
    create_access_token,
)
from app.modules.organizations.models import Organization, OrganizationStatus
from app.modules.tenant_users.models import User, TenantUserStatus, RefreshToken
from app.modules.auth.schemas import (
    SendLoginOtpResponse,
    VerifyLoginOtpResponse,
    SetInitialPasswordRequest,
    LoginResponse,
    CheckEmailResponse,
)
from app.shared.email.interface import EmailServiceInterface
from app.shared.exceptions import ForbiddenError, NotFoundError, UnauthorizedError, ValidationError


def validate_password_policy(password: str) -> None:
    """
    Validates password against security policy:
    - Minimum length of 8 characters
    - At least one alphabetic letter
    - At least one numeric digit
    """
    if len(password) < 8:
        raise ValidationError("Password must be at least 8 characters long")
    if not any(c.isalpha() for c in password):
        raise ValidationError("Password must contain at least one letter")
    if not any(c.isdigit() for c in password):
        raise ValidationError("Password must contain at least one digit")


async def login_client_user(
    master_session: AsyncSession,
    org_code: Optional[str],
    email: str,
    password: str,
    device_label: Optional[str] = None,
) -> Tuple[str, bool, Optional[str]]:
    """
    Authenticates a client tenant user using email and password (with optional org_code).
    1. If org_code is provided, looks up Organization by code.
       If org_code is omitted, looks up Organization via Master DB user_directory mapping.
    2. Validates Organization status.
    3. Resolves Tenant DB session and validates User credentials.
    4. Issues access token and (if fully active) a 30-day refresh token.
    """
    email_clean = email.strip().lower()

    # 1. Resolve Organization
    if org_code and str(org_code).strip():
        org_code_clean = str(org_code).strip()
        stmt_org = select(Organization).where(Organization.org_code == org_code_clean)
        res_org = await master_session.execute(stmt_org)
        org = res_org.scalar_one_or_none()
    else:
        from app.modules.directory.models import UserDirectory
        stmt_dir = select(UserDirectory).where(func.lower(UserDirectory.email) == email_clean)
        res_dir = await master_session.execute(stmt_dir)
        dir_entry = res_dir.scalar_one_or_none()
        if not dir_entry:
            raise UnauthorizedError("Invalid email or password", code="INVALID_CREDENTIALS")

        stmt_org = select(Organization).where(Organization.id == dir_entry.organization_id)
        res_org = await master_session.execute(stmt_org)
        org = res_org.scalar_one_or_none()

    if not org:
        # SECURITY REQUIREMENT: Generic error message to prevent enumeration probing
        raise UnauthorizedError("Invalid email or password", code="INVALID_CREDENTIALS")

    # 2. Validate Organization status
    if org.status not in (OrganizationStatus.ACTIVE, OrganizationStatus.SETUP):
        raise UnauthorizedError("Organization account is suspended or inactive", code="ORG_INACTIVE")

    # 3. Open session to target tenant database
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(
        org.id, master_session
    )

    async with tenant_session:
        stmt = select(User).where(User.email == email_clean)
        result = await tenant_session.execute(stmt)
        user = result.scalar_one_or_none()

        if not user or not user.password_hash or not verify_password(password, user.password_hash):
            raise UnauthorizedError("Invalid email or password", code="INVALID_CREDENTIALS")

        if user.status == TenantUserStatus.DISABLED:
            raise ForbiddenError(
                "Your user account has been deactivated. Please contact your organization Super Admin.",
                code="USER_DEACTIVATED",
            )

        # 4. Check credential expiration if must_change_password is True
        now = now_ist()
        if user.must_change_password and user.credential_expires_at is not None:
            expires = user.credential_expires_at
            if expires.tzinfo is None:
                expires = expires.replace(tzinfo=IST)

            if now > expires:
                raise UnauthorizedError("Your credentials have expired. Please contact support or your administrator.", code="CREDENTIALS_EXPIRED")

        # 5. Issue JWT based on must_change_password flag
        if user.must_change_password:
            token = create_access_token(
                data={
                    "sub": str(user.id),
                    "tenant_id": org.id,
                    "org_id": org.id,
                    "org_code": org.org_code,
                    "scope": "password_reset_only",
                    "role": user.role.value,
                },
                expires_delta=timedelta(minutes=15)
            )
            # Password-reset scoped tokens cannot refresh
            return token, True, None
        else:
            token = create_access_token(
                data={
                    "sub": str(user.id),
                    "tenant_id": org.id,
                    "org_id": org.id,
                    "org_code": org.org_code,
                    "scope": "full_access",
                    "role": user.role.value,
                }
            )

            # Generate 30-day rotating refresh token
            raw_refresh_token = secrets.token_urlsafe(48)
            token_hash = hashlib.sha256(raw_refresh_token.encode("utf-8")).hexdigest()
            refresh_record = RefreshToken(
                user_id=user.id,
                token_hash=token_hash,
                device_label=device_label,
                created_at=now,
                expires_at=now + timedelta(days=30),
            )
            tenant_session.add(refresh_record)
            await tenant_session.commit()

            return token, False, raw_refresh_token


async def refresh_access_token(
    master_session: AsyncSession,
    org_code: str,
    refresh_token: str,
) -> Tuple[str, str]:
    """
    Validates submitted refresh token and issues a new access token and rotated refresh token.
    Enforces security invariants:
    - Generic 401 on every failure.
    - Password-reset-scoped users cannot refresh.
    - Disabled users cannot refresh and their tokens are revoked.
    - Reusing an already-revoked token revokes ALL refresh tokens for that user.
    """
    generic_error = UnauthorizedError("Invalid or expired refresh token", code="INVALID_REFRESH_TOKEN")

    if not org_code or not refresh_token:
        raise generic_error

    org_code_clean = org_code.strip()
    stmt_org = select(Organization).where(Organization.org_code == org_code_clean)
    res_org = await master_session.execute(stmt_org)
    org = res_org.scalar_one_or_none()

    if not org or org.status not in (OrganizationStatus.ACTIVE, OrganizationStatus.SETUP):
        raise generic_error

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(
        org.id, master_session
    )

    token_hash = hashlib.sha256(refresh_token.strip().encode("utf-8")).hexdigest()
    now = now_ist()

    async with tenant_session:
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        res = await tenant_session.execute(stmt)
        record = res.scalar_one_or_none()

        if not record:
            raise generic_error

        # If token was ALREADY revoked -> reuse breach detected! Revoke all user's tokens.
        if record.revoked_at is not None:
            await tenant_session.execute(
                update(RefreshToken)
                .where(RefreshToken.user_id == record.user_id, RefreshToken.revoked_at.is_(None))
                .values(revoked_at=now)
            )
            await tenant_session.commit()
            raise generic_error

        # Check expiration
        rec_expires = record.expires_at
        if rec_expires.tzinfo is None:
            rec_expires = rec_expires.replace(tzinfo=IST)
        if now > rec_expires:
            record.revoked_at = now
            await tenant_session.commit()
            raise generic_error

        # Verify target user
        user = (await tenant_session.execute(select(User).where(User.id == record.user_id))).scalar_one_or_none()
        if not user or user.status == TenantUserStatus.DISABLED or user.must_change_password:
            # Revoke all tokens for disabled or invalid user
            await tenant_session.execute(
                update(RefreshToken)
                .where(RefreshToken.user_id == record.user_id, RefreshToken.revoked_at.is_(None))
                .values(revoked_at=now)
            )
            await tenant_session.commit()
            raise generic_error

        # Revoke current token on use
        record.last_used_at = now
        record.revoked_at = now

        # Rotate to new refresh token
        new_raw_token = secrets.token_urlsafe(48)
        new_hash = hashlib.sha256(new_raw_token.encode("utf-8")).hexdigest()
        new_record = RefreshToken(
            user_id=user.id,
            token_hash=new_hash,
            device_label=record.device_label,
            created_at=now,
            expires_at=now + timedelta(days=30),
        )
        tenant_session.add(new_record)
        await tenant_session.commit()

        new_access_token = create_access_token(
            data={
                "sub": str(user.id),
                "tenant_id": org.id,
                "org_id": org.id,
                "org_code": org.org_code,
                "scope": "full_access",
                "role": user.role.value,
            }
        )
        return new_access_token, new_raw_token


async def logout_client_user(
    master_session: AsyncSession,
    org_code: Optional[str] = None,
    org_id: Optional[int] = None,
    user_id: Optional[int] = None,
    refresh_token: Optional[str] = None,
) -> None:
    """
    Revokes refresh tokens upon user logout.
    If refresh_token is provided, revokes that specific token.
    If user_id is provided, revokes all active refresh tokens for that user.
    """
    now = now_ist()
    target_org_id = org_id
    if not target_org_id and org_code:
        stmt_org = select(Organization.id).where(Organization.org_code == org_code.strip())
        res_org = await master_session.execute(stmt_org)
        target_org_id = res_org.scalar_one_or_none()

    if not target_org_id:
        return

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(
        target_org_id, master_session
    )

    async with tenant_session:
        if refresh_token:
            token_hash = hashlib.sha256(refresh_token.strip().encode("utf-8")).hexdigest()
            await tenant_session.execute(
                update(RefreshToken)
                .where(RefreshToken.token_hash == token_hash, RefreshToken.revoked_at.is_(None))
                .values(revoked_at=now)
            )
        elif user_id:
            await tenant_session.execute(
                update(RefreshToken)
                .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
                .values(revoked_at=now)
            )
        await tenant_session.commit()


async def change_client_user_password(
    master_session: AsyncSession,
    token_payload: dict,
    current_password: str,
    new_password: str
) -> str:
    """
    Validates current password, applies password policy, updates users.password_hash,
    resets must_change_password flag, revokes all existing refresh tokens, and returns a new full-access JWT.
    """
    user_id = int(token_payload["sub"])
    organization_id = int(token_payload["tenant_id"])

    # 1. Validate password policy & prevent identical password reuse
    validate_password_policy(new_password)
    if current_password == new_password:
        raise ValidationError("New password cannot be the same as the current password")

    # 2. Open tenant DB session
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(
        organization_id, master_session
    )

    async with tenant_session:
        stmt = select(User).where(User.id == user_id)
        result = await tenant_session.execute(stmt)
        user = result.scalar_one_or_none()

        if not user or not user.password_hash:
            raise NotFoundError("User record not found in tenant database")

        if user.status == TenantUserStatus.DISABLED:
            raise ForbiddenError(
                "Your user account has been deactivated. You do not have access to LeadLens.",
                code="USER_DEACTIVATED",
            )

        # Permission check: change_own_password
        from app.modules.hierarchy.service import check_permission
        perm_scope = await check_permission(tenant_session, user, "change_own_password")
        if perm_scope is None:
            raise ForbiddenError("You are not permitted to change your own password")

        if not verify_password(current_password, user.password_hash):
            raise ValidationError("Incorrect current password")

        # 3. Update user password hash and flags
        now = now_ist()
        user.password_hash = hash_password(new_password)
        user.must_change_password = False
        user.password_changed_at = now
        user.status = TenantUserStatus.ACTIVE

        # Revoke all existing refresh tokens on password change
        await tenant_session.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )

        await tenant_session.commit()

    # 4. Update Organization status in Master DB to ACTIVE if currently in SETUP status
    stmt_org = select(Organization).where(Organization.id == organization_id)
    res_org = await master_session.execute(stmt_org)
    org = res_org.scalar_one_or_none()
    if org and org.status == OrganizationStatus.SETUP:
        org.status = OrganizationStatus.ACTIVE
        await master_session.commit()

    # 5. Issue and return new full-access JWT
    resolved_org_code = org.org_code if org else token_payload.get("org_code")
    full_token = create_access_token(
        data={
            "sub": str(user_id),
            "tenant_id": organization_id,
            "org_id": organization_id,
            "org_code": resolved_org_code,
            "scope": "full_access",
            "role": token_payload.get("role", "super_admin"),
        }
    )
    return full_token


# ==============================================================================
# DUAL AUTHENTICATION SERVICES (leadlens.in & First-Time Admin Setup)
# ==============================================================================

async def send_login_otp(
    master_session: AsyncSession,
    email: str,
    email_service: EmailServiceInterface,
) -> SendLoginOtpResponse:
    """
    Sends a 6-digit numeric login OTP for passwordless login on leadlens.in
    or first-time admin setup on the Admin Portal.
    """
    from app.modules.directory.models import UserDirectory
    from app.modules.auth.models import LoginOtp

    email_clean = email.strip().lower()

    # Verify user exists in Master DB user_directory OR has pending onboarding session (cart / registration)
    stmt = select(UserDirectory).where(func.lower(UserDirectory.email) == email_clean)
    res = await master_session.execute(stmt)
    dir_entry = res.scalar_one_or_none()
    if not dir_entry:
        from app.modules.payment_flow.models import Cart
        from app.modules.registration.models import RegistrationRequest

        stmt_c = select(Cart).where(func.lower(Cart.email) == email_clean)
        has_cart = (await master_session.execute(stmt_c)).scalars().first()

        stmt_r = select(RegistrationRequest).where(func.lower(RegistrationRequest.email) == email_clean)
        has_reg = (await master_session.execute(stmt_r)).scalars().first()

        if not (has_cart or has_reg):
            raise NotFoundError("No LeadLens account found for this email address.", code="USER_NOT_FOUND")

    # Generate 6-digit numeric OTP code
    code = f"{secrets.randbelow(900000) + 100000}"
    code_hash = hashlib.sha256(code.encode()).hexdigest()
    now = now_ist()
    expires_at = now + timedelta(minutes=10)

    # Upsert into LoginOtp table
    stmt_otp = select(LoginOtp).where(func.lower(LoginOtp.email) == email_clean)
    res_otp = await master_session.execute(stmt_otp)
    otp_record = res_otp.scalar_one_or_none()

    if otp_record:
        otp_record.otp_code_hash = code_hash
        otp_record.expires_at = expires_at
        otp_record.is_verified = False
        otp_record.verified_at = None
        otp_record.attempts = 0
    else:
        otp_record = LoginOtp(
            email=email_clean,
            otp_code_hash=code_hash,
            expires_at=expires_at,
            is_verified=False,
            attempts=0,
            created_at=now,
        )
        master_session.add(otp_record)

    await master_session.commit()

    # Dispatch email
    subject = f"Your LeadLens Login Code: {code}"
    body = (
        f"Hi,\n\n"
        f"Your one-time login verification code for LeadLens is: {code}\n\n"
        f"This code will expire in 10 minutes. If you did not request this, please ignore this email.\n\n"
        f"Best regards,\nLeadLens Team"
    )
    try:
        await email_service.send_email(to_email=email_clean, subject=subject, body=body)
    except Exception:
        pass

    return SendLoginOtpResponse(
        message="Login verification OTP sent successfully to your email address.",
        email=email_clean,
        expires_in_seconds=600,
    )


async def verify_login_otp(
    master_session: AsyncSession,
    email: str,
    code: str,
) -> VerifyLoginOtpResponse:
    """
    Verifies the 6-digit login OTP:
    - If user has NOT set password yet (password_set == False):
      returns first_time_login=True and a scoped setup_token for /auth/set-initial-password.
    - If user HAS set password (or passwordless login on leadlens.in):
      returns full JWT access_token & refresh_token.
    """
    from app.modules.directory.models import UserDirectory
    from app.modules.auth.models import LoginOtp

    email_clean = email.strip().lower()
    code_clean = code.strip()

    stmt_otp = select(LoginOtp).where(func.lower(LoginOtp.email) == email_clean)
    res_otp = await master_session.execute(stmt_otp)
    otp_record = res_otp.scalar_one_or_none()

    if not otp_record:
        raise UnauthorizedError("No verification OTP requested for this email address.", code="OTP_NOT_FOUND")

    now = now_ist()
    expires = otp_record.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=IST)

    if now > expires:
        raise UnauthorizedError("Verification code has expired. Please request a new code.", code="OTP_EXPIRED")

    if otp_record.attempts >= 5:
        raise UnauthorizedError("Maximum verification attempts exceeded. Please request a new code.", code="MAX_ATTEMPTS_EXCEEDED")

    submitted_hash = hashlib.sha256(code_clean.encode()).hexdigest()
    if submitted_hash != otp_record.otp_code_hash:
        otp_record.attempts += 1
        await master_session.commit()
        raise UnauthorizedError("Invalid verification code. Please check and try again.", code="INVALID_OTP")

    otp_record.is_verified = True
    otp_record.verified_at = now

    stmt_dir = select(UserDirectory).where(func.lower(UserDirectory.email) == email_clean)
    dir_entry = (await master_session.execute(stmt_dir)).scalar_one_or_none()
    if not dir_entry:
        # Check if prospect has an incomplete onboarding session (persistent cart or registration request)
        from app.modules.payment_flow.models import Cart
        from app.modules.registration.models import RegistrationRequest

        stmt_cart = select(Cart).where(func.lower(Cart.email) == email_clean).order_by(Cart.updated_at.desc())
        pending_cart = (await master_session.execute(stmt_cart)).scalars().first()

        stmt_reg = select(RegistrationRequest).where(func.lower(RegistrationRequest.email) == email_clean).order_by(RegistrationRequest.created_at.desc())
        pending_reg = (await master_session.execute(stmt_reg)).scalars().first()

        if pending_cart or pending_reg:
            await master_session.commit()
            onboarding_token = create_access_token(
                data={
                    "sub": email_clean,
                    "email": email_clean,
                    "scope": "onboarding",
                },
                expires_delta=timedelta(hours=2),
            )
            return VerifyLoginOtpResponse(
                verified=True,
                first_time_login=False,
                setup_token=onboarding_token,
                message="OTP verified successfully. Pending onboarding session found.",
            )

        raise NotFoundError("Account not found in user directory.", code="USER_NOT_FOUND")

    await master_session.commit()

    # Case 1: First-time admin login (password not set yet)
    if not dir_entry.password_set:
        setup_token = create_access_token(
            data={
                "sub": str(dir_entry.tenant_user_id),
                "tenant_id": dir_entry.organization_id,
                "org_id": dir_entry.organization_id,
                "org_code": dir_entry.org_code,
                "email": dir_entry.email,
                "scope": "set_initial_password",
                "role": dir_entry.role,
            },
            expires_delta=timedelta(minutes=30),
        )
        return VerifyLoginOtpResponse(
            verified=True,
            first_time_login=True,
            setup_token=setup_token,
            org_code=dir_entry.org_code,
            org_id=dir_entry.organization_id,
            message="OTP verified successfully. First-time login: please set your password to complete setup.",
        )

    # Case 2: Subsequent login / Passwordless public site login
    full_token = create_access_token(
        data={
            "sub": str(dir_entry.tenant_user_id),
            "tenant_id": dir_entry.organization_id,
            "org_id": dir_entry.organization_id,
            "org_code": dir_entry.org_code,
            "email": dir_entry.email,
            "scope": "full_access",
            "role": dir_entry.role,
        }
    )

    refresh_token = secrets.token_hex(32)
    refresh_hash = hashlib.sha256(refresh_token.encode()).hexdigest()
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(dir_entry.organization_id, master_session)
    async with tenant_session:
        rt_rec = RefreshToken(
            user_id=dir_entry.tenant_user_id,
            token_hash=refresh_hash,
            device_label="web-otp-login",
            expires_at=now + timedelta(days=30),
        )
        tenant_session.add(rt_rec)
        await tenant_session.commit()

    return VerifyLoginOtpResponse(
        verified=True,
        first_time_login=False,
        access_token=full_token,
        refresh_token=refresh_token,
        token_type="bearer",
        org_code=dir_entry.org_code,
        org_id=dir_entry.organization_id,
        message="Login successful",
    )


async def set_initial_password(
    master_session: AsyncSession,
    payload: SetInitialPasswordRequest,
) -> LoginResponse:
    """
    Sets the permanent password for a first-time admin:
    1. Validates password matching and password complexity policy.
    2. Validates scoped setup token.
    3. Hashes and updates password in tenant DB users table.
    4. Marks user_directory.password_set = True.
    5. Issues full JWT and 30-day refresh token.
    """
    from app.modules.directory.models import UserDirectory
    from app.core.security import decode_access_token

    if payload.password != payload.confirm_password:
        raise ValidationError("Passwords do not match")

    validate_password_policy(payload.password)

    claims = decode_access_token(payload.setup_token)
    if not claims or claims.get("scope") != "set_initial_password":
        raise UnauthorizedError("Invalid or expired setup token", code="INVALID_SETUP_TOKEN")

    user_id = int(claims["sub"])
    org_id = int(claims.get("tenant_id") or claims.get("org_id"))

    # Update tenant DB user
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org_id, master_session)
    async with tenant_session:
        stmt = select(User).where(User.id == user_id)
        user = (await tenant_session.execute(stmt)).scalar_one_or_none()
        if not user:
            raise NotFoundError("User not found in tenant database")

        now = now_ist()
        user.password_hash = hash_password(payload.password)
        user.must_change_password = False
        user.password_changed_at = now
        user.status = TenantUserStatus.ACTIVE

        refresh_token = secrets.token_hex(32)
        refresh_hash = hashlib.sha256(refresh_token.encode()).hexdigest()
        rt = RefreshToken(
            user_id=user.id,
            token_hash=refresh_hash,
            device_label="initial-password-setup",
            expires_at=now + timedelta(days=30),
        )
        tenant_session.add(rt)
        await tenant_session.commit()

    # Update master DB user_directory
    stmt_dir = select(UserDirectory).where(
        UserDirectory.organization_id == org_id,
        UserDirectory.tenant_user_id == user_id
    )
    dir_entry = (await master_session.execute(stmt_dir)).scalar_one_or_none()
    if dir_entry:
        dir_entry.password_set = True
        await master_session.commit()

    org_code = claims.get("org_code")
    token = create_access_token(
        data={
            "sub": str(user_id),
            "tenant_id": org_id,
            "org_id": org_id,
            "org_code": org_code,
            "scope": "full_access",
            "role": claims.get("role", "super_admin"),
        }
    )

    return LoginResponse(
        access_token=token,
        token_type="bearer",
        must_change_password=False,
        org_code=org_code,
        org_id=org_id,
        refresh_token=refresh_token,
    )


async def check_user_email(
    master_session: AsyncSession,
    email: str,
) -> CheckEmailResponse:
    """
    Checks if an email exists in LeadLens and returns whether the user is a first-time user:
    - If user exists in UserDirectory:
      * password_set=False: first_time_user=True, auth_method="otp"
      * password_set=True: first_time_user=False, auth_method="password"
    - If user does not exist in UserDirectory, checks for active onboarding cart / registration request:
      * found: exists=True, first_time_user=True, auth_method="otp"
      * not found: exists=False, first_time_user=False, auth_method="none"
    """
    from app.modules.directory.models import UserDirectory
    from app.modules.organizations.models import Organization

    email_clean = email.strip().lower()

    stmt_dir = select(UserDirectory).where(func.lower(UserDirectory.email) == email_clean)
    dir_entry = (await master_session.execute(stmt_dir)).scalar_one_or_none()

    if dir_entry:
        is_pwd_set = bool(dir_entry.password_set)
        is_first_time = not is_pwd_set
        auth_method = "otp" if is_first_time else "password"
        msg = (
            "First-time user: Please verify with OTP to set your password."
            if is_first_time
            else "Existing user: Please enter your password to log in."
        )

        org_name = None
        if dir_entry.organization_id:
            stmt_org = select(Organization.org_name).where(Organization.id == dir_entry.organization_id)
            org_name = (await master_session.execute(stmt_org)).scalar_one_or_none()

        return CheckEmailResponse(
            exists=True,
            email=email_clean,
            first_time_user=is_first_time,
            password_set=is_pwd_set,
            auth_method=auth_method,
            org_code=dir_entry.org_code,
            org_name=org_name,
            message=msg,
        )

    # Check for onboarding prospect (Cart or RegistrationRequest)
    from app.modules.payment_flow.models import Cart
    from app.modules.registration.models import RegistrationRequest

    stmt_cart = select(Cart).where(func.lower(Cart.email) == email_clean).order_by(Cart.updated_at.desc())
    cart = (await master_session.execute(stmt_cart)).scalars().first()

    stmt_reg = select(RegistrationRequest).where(func.lower(RegistrationRequest.email) == email_clean).order_by(RegistrationRequest.created_at.desc())
    reg = (await master_session.execute(stmt_reg)).scalars().first()

    if cart or reg:
        return CheckEmailResponse(
            exists=True,
            email=email_clean,
            first_time_user=True,
            password_set=False,
            auth_method="otp",
            org_code=None,
            org_name=reg.org_name if reg else None,
            message="Pending onboarding order found. Please verify with OTP to complete setup.",
        )

    return CheckEmailResponse(
        exists=False,
        email=email_clean,
        first_time_user=False,
        password_set=False,
        auth_method="none",
        org_code=None,
        org_name=None,
        message="No account found with this email address.",
    )



