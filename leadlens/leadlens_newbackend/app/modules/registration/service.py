import hashlib
import secrets
from datetime import timedelta
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.config import settings
from app.core.datetime_utils import now_ist
from app.core.security import create_access_token, decode_access_token
from app.modules.organizations.models import Organization
from app.modules.directory.models import UserDirectory
from app.modules.registration.models import (
    RegistrationRequest,
    RegistrationStatus,
    EmailVerification,
)
from app.modules.registration.schemas import (
    RegistrationCreate,
    CheckGstResponse,
    SendOtpResponse,
    VerifyOtpResponse,
    GSTIN_REGEX,
)
from app.shared.email.interface import EmailServiceInterface
from app.shared.email.factory import get_email_service
from app.shared.exceptions import ConflictError, NotFoundError, ValidationError, RateLimitError


async def check_email_uniqueness(db: AsyncSession, email: str) -> None:
    """Verifies that an email is not already registered in UserDirectory or pending in RegistrationRequests."""
    email_clean = email.strip().lower()

    # 1. Check Master DB UserDirectory
    stmt_dir = select(UserDirectory).where(func.lower(UserDirectory.email) == email_clean)
    res_dir = await db.execute(stmt_dir)
    if res_dir.scalar_one_or_none():
        raise ConflictError(f"A user account with email '{email_clean}' is already registered")

    # 2. Check active/pending Registration Requests
    stmt_reg = select(RegistrationRequest).where(
        func.lower(RegistrationRequest.email) == email_clean,
        RegistrationRequest.status.in_([RegistrationStatus.PENDING, RegistrationStatus.APPROVED]),
    )
    res_reg = await db.execute(stmt_reg)
    if res_reg.scalar_one_or_none():
        raise ConflictError(f"A registration request with email '{email_clean}' already exists or is pending review")


async def check_gst_uniqueness(db: AsyncSession, gst_number: str) -> None:
    """Verifies that a GST number is not already registered across Organizations or pending RegistrationRequests."""
    gst_clean = gst_number.strip().upper()

    # 1. Check Organizations table
    stmt_org = select(Organization).where(func.upper(Organization.gst_number) == gst_clean)
    res_org = await db.execute(stmt_org)
    if res_org.scalar_one_or_none():
        raise ConflictError(f"An organization with GST number '{gst_clean}' is already registered")

    # 2. Check active/pending Registration Requests
    stmt_reg = select(RegistrationRequest).where(
        func.upper(RegistrationRequest.gst_number) == gst_clean,
        RegistrationRequest.status.in_([RegistrationStatus.PENDING, RegistrationStatus.APPROVED]),
    )
    res_reg = await db.execute(stmt_reg)
    if res_reg.scalar_one_or_none():
        raise ConflictError(f"A registration request with GST number '{gst_clean}' already exists or is pending review")


async def check_gst_availability(db: AsyncSession, gst_number: str) -> CheckGstResponse:
    """
    Checks whether a GST number is valid in format and available (not already registered).
    """
    if not gst_number or not gst_number.strip():
        return CheckGstResponse(
            gst_number="",
            available=False,
            message="GST number is required.",
        )

    gst_clean = gst_number.strip().upper()
    if not GSTIN_REGEX.match(gst_clean):
        return CheckGstResponse(
            gst_number=gst_clean,
            available=False,
            message="Invalid GSTIN format. Must be a 15-character string matching pattern '27ABCDE1234F1Z5'.",
        )

    try:
        await check_gst_uniqueness(db, gst_clean)
        return CheckGstResponse(
            gst_number=gst_clean,
            available=True,
            message="GST number is available.",
        )
    except ConflictError as e:
        return CheckGstResponse(
            gst_number=gst_clean,
            available=False,
            message=str(e),
        )


async def send_registration_otp(
    db: AsyncSession,
    email: str,
    email_service: Optional[EmailServiceInterface] = None,
) -> SendOtpResponse:
    """
    Validates uniqueness of email, generates a secure 6-digit OTP,
    records it in Master DB email_verifications table, and dispatches the code via email.
    """
    email_clean = email.strip().lower()

    # Pre-flight uniqueness check
    await check_email_uniqueness(db, email_clean)

    # Rate limiting: 60-second cooldown between requests for the same email
    cooldown_cutoff = now_ist() - timedelta(seconds=settings.OTP_RESEND_COOLDOWN_SECONDS)
    stmt_recent = select(EmailVerification).where(
        func.lower(EmailVerification.email) == email_clean,
        EmailVerification.created_at >= cooldown_cutoff,
    ).order_by(EmailVerification.id.desc())
    res_recent = await db.execute(stmt_recent)
    if res_recent.scalar_one_or_none():
        raise RateLimitError(
            f"Please wait {settings.OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting a new verification code."
        )

    # Generate 6-digit cryptographically secure numeric OTP
    code = f"{secrets.randbelow(900000) + 100000}"
    code_hash = hashlib.sha256(code.encode("utf-8")).hexdigest()
    expires_at = now_ist() + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)

    verification = EmailVerification(
        email=email_clean,
        otp_code_hash=code_hash,
        expires_at=expires_at,
        is_verified=False,
        attempts=0,
        created_at=now_ist(),
    )
    db.add(verification)
    await db.commit()

    # Dispatch email
    if email_service is None:
        email_service = get_email_service()

    subject = "LeadLens - Organization Registration Verification Code"
    body = (
        f"Hello,\n\n"
        f"Your verification code for LeadLens organization registration is: {code}\n\n"
        f"This code will expire in {settings.OTP_EXPIRE_MINUTES} minutes.\n"
        f"If you did not request this verification code, please ignore this email.\n\n"
        f"Best regards,\nLeadLens Team"
    )
    await email_service.send_email(to_email=email_clean, subject=subject, body=body)

    return SendOtpResponse(
        message="Verification code sent successfully to your email",
        email=email_clean,
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
    )


async def verify_registration_otp(
    db: AsyncSession,
    email: str,
    code: str,
) -> VerifyOtpResponse:
    """
    Verifies the 6-digit OTP code against the latest unexpired record in Master DB.
    On success, marks is_verified=True and returns a signed verification token.
    """
    email_clean = email.strip().lower()
    code_clean = code.strip()

    # Look up latest unexpired verification for this email
    now = now_ist()
    stmt = (
        select(EmailVerification)
        .where(
            func.lower(EmailVerification.email) == email_clean,
            EmailVerification.expires_at >= now,
            EmailVerification.is_verified == False,
        )
        .order_by(EmailVerification.id.desc())
    )
    res = await db.execute(stmt)
    verification = res.scalars().first()

    if not verification:
        raise ValidationError(
            "Verification code has expired or was not requested. Please request a new verification code."
        )

    if verification.attempts >= settings.OTP_MAX_ATTEMPTS:
        raise ValidationError("Too many incorrect attempts. Please request a new verification code.")

    code_hash = hashlib.sha256(code_clean.encode("utf-8")).hexdigest()
    if verification.otp_code_hash != code_hash:
        verification.attempts += 1
        await db.commit()
        remaining = max(0, settings.OTP_MAX_ATTEMPTS - verification.attempts)
        raise ValidationError(f"Invalid verification code. {remaining} attempt(s) remaining.")

    # Mark as verified
    verification.is_verified = True
    verification.verified_at = now
    await db.commit()

    # Issue signed verification token (valid for 30 minutes)
    verification_token = create_access_token(
        {"sub": email_clean, "purpose": "registration_email_verification"},
        expires_delta=timedelta(minutes=30),
    )

    return VerifyOtpResponse(
        message="Email verified successfully",
        verified=True,
        email=email_clean,
        verification_token=verification_token,
    )


async def create_registration_request(
    db: AsyncSession, payload: RegistrationCreate
) -> RegistrationRequest:
    """
    Creates a new registration request with status = PENDING.
    Enforces uniqueness of GST number and Email, and verifies that the email was verified.
    """
    email_clean = payload.email.strip().lower()
    gst_clean = payload.gst_number.strip().upper()

    # 1. Enforce uniqueness
    await check_gst_uniqueness(db, gst_clean)
    await check_email_uniqueness(db, email_clean)

    # 2. Enforce email verification (if required by configuration)
    if getattr(settings, "REQUIRE_EMAIL_VERIFICATION", True):
        is_verified = False

        # Check A: Valid signed verification token provided
        if payload.verification_token:
            try:
                claims = decode_access_token(payload.verification_token)
                if (
                    claims.get("sub", "").lower() == email_clean
                    and claims.get("purpose") == "registration_email_verification"
                ):
                    is_verified = True
            except Exception:
                pass

        # Check B: Look up recent verified record in email_verifications table
        if not is_verified:
            recent_verified_cutoff = now_ist() - timedelta(minutes=30)
            stmt_v = select(EmailVerification).where(
                func.lower(EmailVerification.email) == email_clean,
                EmailVerification.is_verified == True,
                EmailVerification.verified_at >= recent_verified_cutoff,
            )
            res_v = await db.execute(stmt_v)
            if res_v.scalars().first():
                is_verified = True

        if not is_verified:
            raise ValidationError(
                "Official email address has not been verified. Please verify your email with the verification code first."
            )

    req = RegistrationRequest(
        org_name=payload.org_name.strip(),
        legal_name=payload.legal_name.strip() if payload.legal_name else None,
        business_type=payload.business_type.strip() if payload.business_type else None,
        industry=payload.industry.strip() if payload.industry else None,
        cin=payload.cin.strip().upper() if payload.cin else None,
        pan=payload.pan.strip().upper() if payload.pan else None,
        gst_number=gst_clean,
        website=payload.website.strip() if payload.website else None,
        address_line_1=payload.address_line_1.strip() if payload.address_line_1 else None,
        address_line_2=payload.address_line_2.strip() if payload.address_line_2 else None,
        city=payload.city.strip() if payload.city else None,
        state=payload.state.strip() if payload.state else None,
        pincode=payload.pincode.strip() if payload.pincode else None,
        country=payload.country.strip() if payload.country else "India",
        contact_name=payload.contact_name.strip(),
        email=email_clean,
        phone=payload.phone.strip(),
        status=RegistrationStatus.PENDING,
    )
    db.add(req)
    await db.commit()
    await db.refresh(req)
    return req


async def get_registration_by_id(
    db: AsyncSession, request_id: int
) -> RegistrationRequest:
    """
    Retrieves a registration request by primary key ID.
    Raises NotFoundError if the request does not exist.
    """
    stmt = select(RegistrationRequest).where(RegistrationRequest.id == request_id)
    result = await db.execute(stmt)
    req = result.scalar_one_or_none()
    if not req:
        raise NotFoundError(f"Registration request with ID {request_id} not found")
    return req
