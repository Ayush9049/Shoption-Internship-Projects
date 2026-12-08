from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, status, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_master_db
from app.modules.auth.dependencies import (
    get_tenant_user_for_change_password,
    require_full_access_token,
)
from app.modules.auth.schemas import (
    ChangePasswordRequest,
    ChangePasswordResponse,
    LoginRequest,
    LoginResponse,
    RefreshTokenRequest,
    RefreshTokenResponse,
    LogoutRequest,
    SendLoginOtpRequest,
    SendLoginOtpResponse,
    VerifyLoginOtpRequest,
    VerifyLoginOtpResponse,
    SetInitialPasswordRequest,
    CheckEmailRequest,
    CheckEmailResponse,
)
from app.modules.auth.service import (
    change_client_user_password,
    login_client_user,
    refresh_access_token,
    logout_client_user,
    send_login_otp,
    verify_login_otp,
    set_initial_password,
    check_user_email,
)
from app.shared.email.factory import get_email_service
from app.shared.email.interface import EmailServiceInterface
from app.modules.tenant_users.onboarding import UserDurationProgressResponse

router = APIRouter(prefix="/auth", tags=["Client Authentication"])

@router.post(
    "/check-email",
    response_model=CheckEmailResponse,
    status_code=status.HTTP_200_OK,
    summary="Check if user exists and determine login method (OTP or Password)",
)
async def check_email_route(
    payload: CheckEmailRequest,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Called by frontend when user enters email on the login screen.
    Returns:
    - exists: bool (True if account or active onboarding order exists)
    - first_time_user: bool (True if password is not set yet -> trigger OTP flow)
    - password_set: bool (True if password exists -> prompt password input)
    - auth_method: 'otp' | 'password' | 'none'
    - org_code & org_name (if linked to an organization)
    """
    return await check_user_email(master_session=db, email=payload.email)


@router.post(
    "/login",
    response_model=LoginResponse,
    status_code=status.HTTP_200_OK,
    summary="Client tenant user login",
)
async def login(
    payload: LoginRequest,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Client user login endpoint.
    - If user must change password: returns a limited-scope access token (valid only for /auth/change-password) and must_change_password=True.
    - If user has already changed password: returns a standard full-access JWT, refresh_token, and must_change_password=False.
    """
    token, must_change, refresh_token = await login_client_user(
        db, payload.org_code, payload.email, payload.password, device_label=payload.device_label
    )
    from app.core.security import decode_access_token
    claims = decode_access_token(token)
    resolved_org_code = claims.get("org_code") or (payload.org_code.strip() if payload.org_code else None)
    return LoginResponse(
        access_token=token,
        token_type="bearer",
        must_change_password=must_change,
        org_code=resolved_org_code,
        org_id=claims.get("tenant_id") or claims.get("org_id"),
        refresh_token=refresh_token,
    )


@router.post(
    "/send-login-otp",
    response_model=SendLoginOtpResponse,
    status_code=status.HTTP_200_OK,
    summary="Send 6-digit login OTP code to email",
)
async def send_login_otp_route(
    payload: SendLoginOtpRequest,
    db: AsyncSession = Depends(get_master_db),
    email_service: EmailServiceInterface = Depends(get_email_service),
):
    """
    Sends a 6-digit numeric OTP code for passwordless login on leadlens.in
    or first-time login verification on Admin Portal.
    """
    return await send_login_otp(
        master_session=db,
        email=payload.email,
        email_service=email_service,
    )


@router.post(
    "/verify-login-otp",
    response_model=VerifyLoginOtpResponse,
    status_code=status.HTTP_200_OK,
    summary="Verify login OTP code (Passwordless login or First-time setup)",
)
async def verify_login_otp_route(
    payload: VerifyLoginOtpRequest,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Verifies 6-digit OTP code:
    - If first-time admin login (password_set=False): returns first_time_login=True with scoped setup token.
    - If subsequent login / leadlens.in passwordless login: returns access_token & refresh_token directly.
    """
    return await verify_login_otp(
        master_session=db,
        email=payload.email,
        code=payload.code,
    )


@router.post(
    "/set-initial-password",
    response_model=LoginResponse,
    status_code=status.HTTP_200_OK,
    summary="First-time admin setup: establish permanent password",
)
async def set_initial_password_route(
    payload: SetInitialPasswordRequest,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Called by first-time admin after OTP verification to set their permanent password.
    Updates password in tenant database, flips password_set=True in user directory,
    and returns full JWT access and refresh tokens.
    """
    return await set_initial_password(
        master_session=db,
        payload=payload,
    )



@router.post(
    "/refresh",
    response_model=RefreshTokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Refresh and rotate client access and refresh tokens",
)
async def refresh_token_endpoint(
    payload: RefreshTokenRequest,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Rotates refresh tokens for long-lived unattended devices.
    Returns new access token and rotated refresh token.
    Generic 401 on every failure; reuse of revoked token revokes all user refresh tokens.
    """
    new_access, new_refresh = await refresh_access_token(
        master_session=db,
        org_code=payload.org_code,
        refresh_token=payload.refresh_token,
    )
    return RefreshTokenResponse(
        access_token=new_access,
        refresh_token=new_refresh,
        token_type="bearer",
    )


@router.post(
    "/logout",
    status_code=status.HTTP_200_OK,
    summary="Client tenant user logout and token revocation",
)
async def logout_endpoint(
    payload: Optional[LogoutRequest] = None,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Revokes refresh token(s) upon client logout.
    """
    if payload and (payload.refresh_token or payload.org_code):
        await logout_client_user(
            master_session=db,
            org_code=payload.org_code,
            refresh_token=payload.refresh_token,
        )
    return {"message": "Logged out successfully"}



@router.post(
    "/change-password",
    response_model=ChangePasswordResponse,
    status_code=status.HTTP_200_OK,
    summary="Change client user password (forced initial or voluntary)",
)
async def change_password(
    payload: ChangePasswordRequest,
    token_payload: dict = Depends(get_tenant_user_for_change_password),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Validates current password, enforces password strength policy, updates user password hash,
    resets must_change_password flag, and returns a new full-access JWT.
    """
    new_token = await change_client_user_password(
        db,
        token_payload,
        payload.current_password,
        payload.new_password,
    )
    return ChangePasswordResponse(
        access_token=new_token,
        token_type="bearer",
        message="Password updated successfully. You now have full access to your account.",
    )


def _build_verification_metadata(org) -> dict:
    """Builds structured verification metadata and permission flags for frontend."""
    v_status = str(org.verification_status or "pending").lower() if org else "pending"
    is_ver = bool(org.is_verified) if org else False
    can_operate = is_ver and v_status == "verified"

    banner_title = (
        "Account Verified"
        if can_operate
        else ("Verification Declined" if v_status == "rejected" else "Organization Verification Pending")
    )
    if can_operate:
        banner_msg = "Your organization is fully verified. All features are active."
    elif v_status == "rejected":
        banner_msg = f"Your organization verification was declined: {org.rejection_reason or 'Please contact support.'}"
    else:
        banner_msg = (
            "Your organization details are currently being verified by the LeadLens team. "
            "Adding designations, onboarding team members, and assigning plans will be unlocked once approved."
        )

    return {
        "is_verified": is_ver,
        "status": v_status,
        "can_add_designation": can_operate,
        "can_onboard_users": can_operate,
        "can_assign_plans": can_operate and not bool(org.plan_assignment_locked if org else True),
        "plan_assignment_locked": bool(org.plan_assignment_locked) if org else True,
        "rejection_reason": org.rejection_reason if (org and v_status == "rejected") else None,
        "banner_title": banner_title,
        "banner_message": banner_msg,
    }


@router.get(
    "/me",
    summary="Protected tenant user profile route",
)
async def get_current_user_profile(
    token_payload: dict = Depends(require_full_access_token),
    master_session: AsyncSession = Depends(get_master_db),
):
    """
    Protected tenant route requiring full_access JWT scope.
    Rejects password_reset_only tokens with 403 Forbidden.
    """
    from sqlalchemy import select
    from app.modules.organizations.models import Organization

    tenant_id = token_payload.get("tenant_id") or token_payload.get("org_id")
    org_code = token_payload.get("org_code")
    org = None
    if tenant_id:
        res = await master_session.execute(select(Organization).where(Organization.id == int(tenant_id)))
        org = res.scalar_one_or_none()
        if org and not org_code:
            org_code = org.org_code
    elif org_code:
        res = await master_session.execute(select(Organization).where(Organization.org_code == str(org_code).strip()))
        org = res.scalar_one_or_none()

    user_data = {
        "user_id": token_payload["sub"],
        "tenant_id": tenant_id,
        "org_id": tenant_id,
        "org_code": org_code,
        "role": token_payload.get("role"),
        "scope": token_payload.get("scope"),
        "full_name": None,
        "email": None,
        "company_phone": None,
        "personal_phone": None,
        "phone": None,
        "is_verified": org.is_verified if org else False,
        "verification_status": org.verification_status if org else None,
        "plan_assignment_locked": org.plan_assignment_locked if org else False,
        "rejection_reason": org.rejection_reason if org else None,
        "verification": _build_verification_metadata(org),
    }

    if tenant_id:
        try:
            from app.modules.organizations.models import TenantDatabase, ProvisioningStatus
            from app.core.database import tenant_db_manager
            from app.modules.tenant_users.models import User

            tdb_stmt = select(TenantDatabase).where(
                TenantDatabase.organization_id == int(tenant_id),
                TenantDatabase.provisioning_status == ProvisioningStatus.READY,
            )
            tdb_res = await master_session.execute(tdb_stmt)
            tdb = tdb_res.scalar_one_or_none()
            if tdb:
                sm = tenant_db_manager.get_tenant_sessionmaker(tdb.db_server, tdb.db_name)
                async with sm() as t_session:
                    u_stmt = select(User).where(User.id == int(token_payload["sub"]))
                    u_res = await t_session.execute(u_stmt)
                    user_obj = u_res.scalar_one_or_none()
                    if user_obj:
                        user_data["full_name"] = user_obj.full_name
                        user_data["email"] = user_obj.email
                        user_data["company_phone"] = user_obj.company_phone or user_obj.phone
                        user_data["personal_phone"] = user_obj.personal_phone
                        user_data["phone"] = user_obj.phone
        except Exception as e:
            logger.warning(f"Could not enrich /auth/me with tenant user profile: {e}")

    return user_data


@router.get(
    "/me/duration-progress",
    response_model=UserDurationProgressResponse,
    status_code=status.HTTP_200_OK,
    summary="Get current authenticated candidate's duration progress",
)
async def get_my_duration_progress(
    target_date: Optional[date] = Query(None, alias="date", description="Target date in YYYY-MM-DD format (defaults to today in IST)"),
    token_payload: dict = Depends(require_full_access_token),
    master_session: AsyncSession = Depends(get_master_db),
):
    """
    Enables any authenticated user (e.g. candidate) to see their own talking hours and progress.
    Does not require admin permissions.
    """
    from sqlalchemy import select
    from app.core.database import tenant_db_manager
    from app.modules.tenant_users.models import User, TenantUserStatus
    from app.modules.tenant_users.onboarding import compute_duration_progress_for_user
    from app.shared.exceptions import UnauthorizedError, NotFoundError, ForbiddenError

    org_id = token_payload.get("tenant_id") or token_payload.get("org_id")
    org_code = token_payload.get("org_code")
    user_id = int(token_payload["sub"])

    if org_id is not None:
        tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(int(org_id), master_session)
    elif org_code:
        tenant_session = await tenant_db_manager.get_tenant_session_by_org_code(str(org_code), master_session)
    else:
        raise UnauthorizedError("No organization identifier in token payload")

    async with tenant_session:
        stmt = select(User).where(User.id == user_id)
        res = await tenant_session.execute(stmt)
        user = res.scalar_one_or_none()
        if not user:
            raise NotFoundError(f"User ID {user_id} not found in tenant database")
        if user.status == TenantUserStatus.DISABLED:
            raise ForbiddenError(
                "Your user account has been deactivated. You do not have access to LeadLens.",
                code="USER_DEACTIVATED",
            )

        return await compute_duration_progress_for_user(tenant_session, user, org_code=org_code, target_date=target_date)


@router.get(
    "/organization",
    summary="Get organization details linked to current user Bearer token",
)
async def get_current_user_organization(
    token_payload: dict = Depends(require_full_access_token),
    master_session: AsyncSession = Depends(get_master_db),
):
    """
    Resolves organization details linked to the caller's authenticated Bearer token.
    Returns org_code, organization name, ID, GST, and status.
    """
    from sqlalchemy import select
    from app.modules.organizations.models import Organization
    from app.shared.exceptions import NotFoundError, UnauthorizedError

    tenant_id = token_payload.get("tenant_id") or token_payload.get("org_id")
    org_code = token_payload.get("org_code")

    if tenant_id:
        stmt = select(Organization).where(Organization.id == int(tenant_id))
    elif org_code:
        stmt = select(Organization).where(Organization.org_code == str(org_code).strip())
    else:
        raise UnauthorizedError("No organization identifier in token payload")

    res = await master_session.execute(stmt)
    org = res.scalar_one_or_none()
    if not org:
        raise NotFoundError("Organization linked to this token was not found")

    return {
        "id": org.id,
        "org_code": org.org_code,
        "org_name": org.org_name,
        "gst_number": org.gst_number,
        "status": org.status.value,
        "verification_status": org.verification_status,
        "is_verified": org.is_verified,
        "plan_assignment_locked": org.plan_assignment_locked,
        "rejection_reason": org.rejection_reason,
        "rejected_at": org.rejected_at,
        "verified_at": org.verified_at,
        "created_at": org.created_at,
        "verification": _build_verification_metadata(org),
    }
