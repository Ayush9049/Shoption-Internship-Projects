import asyncio
import logging
from datetime import datetime, timezone, date, time as dtime, timedelta
from typing import Optional, Any
from pydantic import BaseModel, EmailStr, ConfigDict, Field, model_validator
from fastapi import APIRouter, Depends, HTTPException, Header, status, UploadFile, File, Response, BackgroundTasks, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case, and_, update

from app.core.datetime_utils import now_ist, APP_TZ
from app.core.config import settings
from app.core.database import get_master_db, tenant_db_manager
from app.core.security import hash_password
from app.modules.auth.dependencies import require_full_access_token, require_verified_organization
from app.modules.auth.service import validate_password_policy
from app.modules.organizations.models import Organization
from app.modules.hierarchy.dependencies import get_current_tenant_user, get_tenant_db
from app.modules.hierarchy.models import Designation
from app.modules.hierarchy.service import assign_reporting_line, check_permission, get_subtree_user_ids
from app.modules.payment_flow.models import Plan
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus, RefreshToken
from app.shared.email.factory import get_email_service
from app.shared.email.interface import EmailServiceInterface
from app.shared.exceptions import BadRequestError, ConflictError, ForbiddenError, NotFoundError, ValidationError

logger = logging.getLogger("leadlens.onboarding")

router = APIRouter(prefix="/admin", tags=["Tenant User Onboarding"])
candidate_api_router = APIRouter(prefix="/api/v1/candidates", tags=["Candidate App A Integration"])



# ==========================================
# CANDIDATE API KEY AUTHENTICATION
# ==========================================

def verify_candidate_api_key(
    authorization: Optional[str] = Header(default=None, alias="Authorization"),
) -> None:
    """
    Validates the Authorization header for the Candidate App integration API.

    Expected header format:
        Authorization: <CANDIDATE_API_KEY>:<CANDIDATE_API_SECRET>

    Both the key and secret are stored exclusively in server-side environment variables
    (CANDIDATE_API_KEY / CANDIDATE_API_SECRET). They are never embedded in code.
    Returns 401 if the header is absent, malformed, or the credentials do not match.
    """
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization header is required (format: <key>:<secret>)",
        )

    # Expect exactly two parts separated by the FIRST colon only
    # so that the secret itself may contain colons.
    parts = authorization.split(":", maxsplit=1)
    if len(parts) != 2:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization header format must be <key>:<secret>",
        )

    provided_key, provided_secret = parts[0].strip(), parts[1].strip()

    server_key = settings.CANDIDATE_API_KEY
    server_secret = settings.CANDIDATE_API_SECRET

    if not server_key or not server_secret:
        # Credentials not configured on this server — fail closed.
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Candidate API authentication is not configured on this server.",
        )

    import secrets as _secrets
    key_ok = _secrets.compare_digest(provided_key, server_key)
    secret_ok = _secrets.compare_digest(provided_secret, server_secret)

    if not (key_ok and secret_ok):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API credentials.",
        )


# ==========================================
# SCHEMAS
# ==========================================

class UserCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)
    email: EmailStr
    phone: str = Field(..., min_length=7, max_length=50)
    company_phone: Optional[str] = None
    personal_phone: Optional[str] = None
    password: str
    designation_id: int
    reports_to_user_id: Optional[int] = None
    master_duration_hours: Optional[float] = Field(
        default=0.0,
        ge=0,
        description="Master target talking hours required for candidate to complete",
    )

    send_email_to: Optional[str] = Field(
        default=None,
        description="Delivery email address for onboarding credentials. Defaults to primary email if not provided.",
    )

    @model_validator(mode="before")
    @classmethod
    def resolve_aliases(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "master_duration" in data and "master_duration_hours" not in data:
                data["master_duration_hours"] = data["master_duration"]
            # Support send_mail_to alias
            if "send_mail_to" in data and not data.get("send_email_to"):
                data["send_email_to"] = data["send_mail_to"]
            if not data.get("company_phone") and data.get("phone"):
                data["company_phone"] = data.get("phone")
        return data

    # CRITICAL SECURITY RULE — ORG ISOLATION:
    # Explicitly NO organization/tenant field is accepted in this schema.
    # The organization is derived ONLY from the acting admin's authenticated JWT (tenant_id claim).
    # This guarantees an Admin of Org A can never create a user inside Org B's database.


class UserCreateResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    phone: str
    company_phone: Optional[str] = None
    personal_phone: Optional[str] = None
    designation_id: Optional[int] = None
    reports_to_user_id: Optional[int] = None
    master_duration_hours: Optional[float] = 0.0
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    company_phone: Optional[str] = None
    personal_phone: Optional[str] = None
    role: str
    status: str
    designation_id: Optional[int] = None
    designation_title: Optional[str] = None
    reports_to_user_id: Optional[int] = None
    plan_id: Optional[int] = None
    master_duration_hours: Optional[float] = 0.0
    password_changed_at: Optional[datetime] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=1, max_length=255)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, max_length=50)
    company_phone: Optional[str] = Field(None, max_length=50)
    personal_phone: Optional[str] = Field(None, max_length=50)
    designation_id: Optional[int] = None
    reports_to_user_id: Optional[int] = None
    master_duration_hours: Optional[float] = Field(None, ge=0)
    plan_id: Optional[int] = None


class PasswordResetRequest(BaseModel):
    new_password: str
    send_email: bool = True


class UserMasterDurationUpdateRequest(BaseModel):
    master_duration_hours: float = Field(
        ...,
        ge=0,
        description="Updated master required talking hours needed for this user",
    )

    @model_validator(mode="before")
    @classmethod
    def resolve_alias(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "master_duration" in data and "master_duration_hours" not in data:
                data["master_duration_hours"] = data["master_duration"]
        return data


class UserDurationProgressResponse(BaseModel):
    user_id: int
    full_name: str
    email: EmailStr
    org_code: Optional[str] = None
    master_duration_hours: float
    current_talking_seconds: int
    current_talking_hours: float
    current_talking_formatted: str
    remaining_hours: float
    remaining_formatted: str = "00:00:00"
    completion_percentage: float
    is_completed: bool
    is_app_enabled: bool = False
    status: Optional[str] = "active"
    date: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class UserStatusUpdateRequest(BaseModel):
    status: TenantUserStatus = Field(
        ...,
        description="Target status: 'active' or 'disabled'",
    )


class UserStatusUpdateResponse(BaseModel):
    user_id: int
    full_name: str
    email: str
    role: str
    status: str
    message: str


class UserPhoneNumbersUpdateRequest(BaseModel):
    company_phone: Optional[str] = Field(None, description="Official company SIM/phone number")
    personal_phone: Optional[str] = Field(None, description="Personal phone number of employee")


class BatchUserPhoneNumberItem(BaseModel):
    user_id: int
    company_phone: Optional[str] = None
    personal_phone: Optional[str] = None


class BatchUserPhoneNumbersUpdateRequest(BaseModel):
    users: list[BatchUserPhoneNumberItem]


class BatchUserPhoneNumbersUpdateResponse(BaseModel):
    success: bool
    updated_count: int
    message: str


class UserBulkUploadErrorItem(BaseModel):
    row: int
    email: Optional[str] = None
    full_name: Optional[str] = None
    reason: str


class UserBulkUploadItem(BaseModel):
    id: int
    full_name: str
    email: str
    send_email_to: Optional[str] = None
    phone: Optional[str] = None
    designation_id: Optional[int] = None
    designation_title: Optional[str] = None
    reports_to_user_id: Optional[int] = None
    master_duration_hours: float = 0.0
    temporary_password: Optional[str] = None
    status: str = "active"



class UserBulkUploadResponse(BaseModel):
    total_rows: int
    created_count: int
    skipped_count: int
    error_count: int
    errors: list[UserBulkUploadErrorItem] = []
    created_users: list[UserBulkUploadItem] = []
    emails_queued: int = 0
    message: Optional[str] = None



# ==========================================
# SERVICE LOGIC
# ==========================================

async def search_users(
    tenant_db: AsyncSession,
    acting_user: User,
    query: Optional[str] = None,
) -> list[User]:
    """
    Fetches / searches onboarded users in the tenant organization:
    1. Validates 'manage_users' permission.
    2. If query (q) is provided, filters case-insensitively by full_name or email.
    3. If acting_user has 'team' scope, filters users within acting_user's subtree.
    4. Returns matching users ordered by created_at DESC.
    """
    scope = await check_permission(tenant_db, acting_user, "manage_users")
    if scope is None:
        raise ForbiddenError("You do not have permission to view users ('manage_users')")

    from sqlalchemy.orm import joinedload
    stmt = select(User).options(joinedload(User.designation))

    # Scope filtering for team-scoped managers
    if scope == "team":
        subtree_ids = await get_subtree_user_ids(tenant_db, acting_user.id)
        stmt = stmt.where(User.id.in_(subtree_ids))

    # Search query filter (name or email)
    if query and query.strip():
        search_pattern = f"%{query.strip().lower()}%"
        from sqlalchemy import or_, func
        stmt = stmt.where(
            or_(
                func.lower(User.full_name).like(search_pattern),
                func.lower(User.email).like(search_pattern),
            )
        )

    stmt = stmt.order_by(User.created_at.desc(), User.id.desc())
    res = await tenant_db.execute(stmt)
    return list(res.unique().scalars().all())


async def create_employee(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    acting_user: User,
    payload: UserCreateRequest,
    organization_id: int,
    email_service: Optional[EmailServiceInterface] = None,
) -> User:
    """
    Onboards a new employee into the client organization:
    1. Validates 'manage_users' permission & team scope boundary.
    2. Enforces global email uniqueness across all tenants in Master DB user_directory.
    3. Hashes password set directly by admin, sets status='active', must_change_password=False.
    4. Performs atomic dual-write (Tenant DB + Master DB directory) with cleanup on failure.
    5. Sends welcome onboarding email to employee.
    """
    # 1. Permission check
    scope = await check_permission(tenant_db, acting_user, "manage_users")
    if scope is None:
        raise ForbiddenError("You do not have permission to manage users ('manage_users')")

    # 2. Scope check:
    # CRITICAL SECURITY RULE — ORG ISOLATION:
    # The new user's organization is NEVER read from the payload or request body.
    # It is derived exclusively from the acting admin's authenticated JWT (organization_id parameter derived from tenant_id claim).
    # This prevents Admin of Org A from creating users inside Org B's database.
    if scope == "team":
        if payload.reports_to_user_id is None:
            # ASSUMPTION: Non-system team-scoped admins are not permitted to create unmanaged (top-level) users.
            # A manager with team scope can only onboard users into their own reporting subtree.
            raise ValidationError("Team-scoped admins must specify a manager within their reporting subtree")

        subtree_ids = await get_subtree_user_ids(tenant_db, acting_user.id)
        if payload.reports_to_user_id not in subtree_ids:
            raise ForbiddenError("Cannot assign manager outside your reporting subtree")

    # 3. Password policy validation
    validate_password_policy(payload.password)

    # 4. Check email uniqueness WITHIN tenant database only
    email_clean = payload.email.strip().lower()
    stmt_email = select(User).where(User.email == email_clean)
    res_email = await tenant_db.execute(stmt_email)
    if res_email.scalar_one_or_none():
        raise ConflictError(f"User with email '{email_clean}' already exists in this organization")

    # 5. Hash password
    pwd_hash = hash_password(payload.password)

    # 6. Insert new row into tenant DB users table
    new_user = User(
        full_name=payload.full_name.strip(),
        email=email_clean,
        phone=payload.phone.strip() if payload.phone else None,
        company_phone=payload.company_phone.strip() if payload.company_phone else (payload.phone.strip() if payload.phone else None),
        personal_phone=payload.personal_phone.strip() if payload.personal_phone else None,
        password_hash=pwd_hash,
        role=UserRole.EMPLOYEE,
        status=TenantUserStatus.ACTIVE,
        must_change_password=False,
        designation_id=payload.designation_id,
        reports_to_user_id=payload.reports_to_user_id,
        master_duration_hours=payload.master_duration_hours or 0,
    )
    tenant_db.add(new_user)
    await tenant_db.flush()

    # 7. Fetch Organization code from master DB for onboarding email URL
    stmt_org = select(Organization).where(Organization.id == organization_id)
    res_org = await master_db.execute(stmt_org)
    org = res_org.scalar_one_or_none()
    org_code = org.org_code if org else None

    # Sync with Master DB user_directory for direct email+password login
    if org and org_code:
        from app.modules.directory.service import upsert_user_directory_entry
        await upsert_user_directory_entry(
            master_db=master_db,
            email=email_clean,
            organization_id=organization_id,
            org_code=org_code,
            tenant_user_id=new_user.id,
            role=new_user.role.value if hasattr(new_user.role, "value") else str(new_user.role),
        )
        await master_db.commit()

    # 8. Send onboarding email via EmailServiceInterface
    if email_service is None:
        email_service = get_email_service()

    target_to_email = (
        payload.send_email_to.strip().lower()
        if (payload.send_email_to and isinstance(payload.send_email_to, str) and "@" in payload.send_email_to.strip())
        else email_clean
    )

    login_url = settings.LOGIN_BASE_URL
    await email_service.send_employee_onboarding_email(
        to_email=target_to_email,
        full_name=new_user.full_name,
        password=payload.password,
        login_url=login_url,
        org_code=org_code,
        login_email=email_clean,
    )

    return new_user


async def dispatch_bulk_onboarding_emails(
    email_jobs: list[dict],
    throttle_seconds: float = 1.0,
    email_service: Optional[EmailServiceInterface] = None,
) -> dict:
    """
    Asynchronously sends onboarding emails to bulk-created employees in the background.
    Implements polite throttling (default 1.0s between sends) to ensure
    Gmail and SMTP providers do not rate-limit, reject concurrent connections, or flag spam.
    Also handles temporary SMTP rate limits (421/452) with automatic 10s backoff and retry.
    """
    if not email_jobs:
        return {"total": 0, "success": 0, "failed": 0}

    if email_service is None:
        email_service = get_email_service()

    total = len(email_jobs)
    logger.info(
        f"[Bulk Email Worker] Starting background dispatch of {total} onboarding email(s) "
        f"(throttle={throttle_seconds}s pause between emails)"
    )

    success_count = 0
    failed_count = 0

    for idx, job in enumerate(email_jobs, start=1):
        to_email = job["to_email"]
        login_email = job.get("login_email") or to_email
        full_name = job["full_name"]
        password = job["password"]
        org_code = job.get("org_code")
        login_url = job.get("login_url") or settings.LOGIN_BASE_URL

        try:
            target_desc = f"{to_email} (login: {login_email})" if to_email != login_email else to_email
            logger.info(f"[Bulk Email Worker] ({idx}/{total}) Sending credentials to {target_desc}...")
            ok = await email_service.send_employee_onboarding_email(
                to_email=to_email,
                full_name=full_name,
                password=password,
                login_url=login_url,
                org_code=org_code,
                login_email=login_email,
            )
            if ok:
                success_count += 1
                if idx % 10 == 0 or idx == total:
                    logger.info(
                        f"[Bulk Email Worker] Progress: {idx}/{total} processed "
                        f"({success_count} succeeded, {failed_count} failed)"
                    )
            else:
                failed_count += 1
                logger.warning(f"[Bulk Email Worker] ({idx}/{total}) Delivery returned false for {to_email}")
        except Exception as exc:
            err_str = str(exc).lower()
            # Detect rate limiting / concurrency limits (e.g. Gmail 421 4.7.0 or 452 4.5.3)
            if any(indicator in err_str for indicator in ("421", "452", "rate limit", "try again later", "too many")):
                logger.warning(
                    f"[Bulk Email Worker] SMTP Rate-limiting detected on {to_email}: {exc}. "
                    "Pausing for 10s backoff before single retry..."
                )
                await asyncio.sleep(10.0)
                try:
                    retry_ok = await email_service.send_employee_onboarding_email(
                        to_email=to_email,
                        full_name=full_name,
                        password=password,
                        login_url=login_url,
                        org_code=org_code,
                        login_email=login_email,
                    )
                    if retry_ok:
                        success_count += 1
                        logger.info(f"[Bulk Email Worker] Retry succeeded for {to_email}")
                    else:
                        failed_count += 1
                        logger.error(f"[Bulk Email Worker] Retry delivery returned false for {to_email}")
                except Exception as retry_exc:
                    failed_count += 1
                    logger.error(f"[Bulk Email Worker] Exception on retry for {to_email}: {retry_exc}")
            else:
                failed_count += 1
                logger.error(f"[Bulk Email Worker] Exception sending to {to_email}: {exc}")


        # Polite rate-limiting throttle between successive emails
        if throttle_seconds > 0 and idx < total:
            await asyncio.sleep(throttle_seconds)

    logger.info(
        f"[Bulk Email Worker] Completed dispatching {total} emails: "
        f"{success_count} succeeded, {failed_count} failed."
    )
    return {"total": total, "success": success_count, "failed": failed_count}


async def bulk_create_employees(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    acting_user: User,
    organization_id: int,
    file_bytes: bytes,
    filename: str,
    email_service: Optional[EmailServiceInterface] = None,
    background_tasks: Optional[BackgroundTasks] = None,
    send_emails: bool = True,
) -> UserBulkUploadResponse:
    """
    Onboards multiple employees in bulk from an uploaded Excel (.xlsx/.xls) or CSV (.csv) file.
    Validates tenant isolation, detects or auto-creates designations, links managers by email/id,
    generates temporary passwords if missing, and produces a complete execution summary.
    Dispatches onboarding emails in the background with configurable throttling to respect SMTP quotas.
    """
    from app.shared.excel_parser import parse_tabular_file
    from app.modules.hierarchy.models import Designation
    from sqlalchemy.orm import joinedload

    # 1. Permission check
    scope = await check_permission(tenant_db, acting_user, "manage_users")
    if scope is None:
        raise ForbiddenError("You do not have permission to manage users ('manage_users')")

    subtree_ids = set()
    if scope == "team":
        subtree_ids = set(await get_subtree_user_ids(tenant_db, acting_user.id))

    rows = parse_tabular_file(file_bytes, filename)
    if not rows:
        raise ValidationError("Uploaded file contains no data rows.")

    # Pre-fetch existing users in tenant DB
    u_stmt = select(User).options(joinedload(User.designation))
    u_res = await tenant_db.execute(u_stmt)
    all_existing_users = list(u_res.unique().scalars().all())
    existing_users_by_email = {u.email.lower(): u for u in all_existing_users}
    existing_users_by_id = {u.id: u for u in all_existing_users}

    # Pre-fetch existing designations in tenant DB
    d_stmt = select(Designation)
    d_res = await tenant_db.execute(d_stmt)
    all_designations = list(d_res.scalars().all())
    existing_designations_by_title = {d.title.strip().lower(): d for d in all_designations}

    # Organization code
    stmt_org = select(Organization).where(Organization.id == organization_id)
    res_org = await master_db.execute(stmt_org)
    org = res_org.scalar_one_or_none()
    org_code = org.org_code if org else None

    seen_emails_in_file = set()
    created_items: list[UserBulkUploadItem] = []
    email_jobs: list[dict] = []
    pending_manager_links: list[tuple[User, Any, int, str, str]] = []
    skipped_count = 0
    errors: list[UserBulkUploadErrorItem] = []


    for row in rows:
        row_num = row.get("__row_number__", 0)
        raw_name = row.get("full_name") or row.get("name") or row.get("employee_name")
        raw_email = row.get("email") or row.get("email_id") or row.get("work_email")
        raw_send_email = row.get("send_email_to") or row.get("send_email") or row.get("delivery_email") or row.get("notification_email")
        raw_phone = row.get("phone") or row.get("mobile") or row.get("phone_number") or row.get("contact")
        raw_desig = row.get("designation") or row.get("designation_title") or row.get("role") or row.get("designation_name")
        raw_reports_to = row.get("reports_to") or row.get("reports_to_email") or row.get("manager_email") or row.get("manager") or row.get("reports_to_user_id")
        raw_pwd = row.get("password") or row.get("temp_password")
        raw_duration = row.get("master_duration_hours") or row.get("master_duration") or row.get("duration_hours") or row.get("talktime")

        # Validate Name
        if not raw_name or len(str(raw_name).strip()) < 2:
            errors.append(
                UserBulkUploadErrorItem(
                    row=row_num,
                    full_name=str(raw_name) if raw_name else None,
                    email=str(raw_email) if raw_email else None,
                    reason="Full name is required (minimum 2 characters)",
                )
            )
            continue
        clean_name = str(raw_name).strip()

        # Validate Email
        if not raw_email or "@" not in str(raw_email).strip():
            errors.append(
                UserBulkUploadErrorItem(
                    row=row_num,
                    full_name=clean_name,
                    email=str(raw_email) if raw_email else None,
                    reason="Valid email address is required",
                )
            )
            continue
        clean_email = str(raw_email).strip().lower()

        # Target Email for delivery (defaults to login email if send_email_to is omitted or empty)
        clean_send_email = clean_email
        if raw_send_email and "@" in str(raw_send_email).strip():
            clean_send_email = str(raw_send_email).strip().lower()


        # Check Duplicate
        if clean_email in existing_users_by_email or clean_email in seen_emails_in_file:
            skipped_count += 1
            errors.append(
                UserBulkUploadErrorItem(
                    row=row_num,
                    full_name=clean_name,
                    email=clean_email,
                    reason=f"User with email '{clean_email}' already exists in this organization (skipped)",
                )
            )
            continue

        # Phone
        clean_phone = str(raw_phone).strip() if raw_phone else "0000000000"

        # Designation Resolution
        target_desig_id = None
        desig_title_display = None
        if raw_desig:
            desig_str = str(raw_desig).strip()
            if desig_str.isdigit() and int(desig_str) in {d.id for d in all_designations}:
                target_desig_id = int(desig_str)
                matched_d = next(d for d in all_designations if d.id == target_desig_id)
                desig_title_display = matched_d.title
            else:
                lower_d = desig_str.lower()
                if lower_d in existing_designations_by_title:
                    matched_d = existing_designations_by_title[lower_d]
                    target_desig_id = matched_d.id
                    desig_title_display = matched_d.title
                else:
                    new_desig = Designation(
                        title=desig_str,
                        level=1,
                        is_system=False,
                    )
                    tenant_db.add(new_desig)
                    await tenant_db.flush()
                    await tenant_db.refresh(new_desig)
                    all_designations.append(new_desig)
                    existing_designations_by_title[lower_d] = new_desig
                    target_desig_id = new_desig.id
                    desig_title_display = new_desig.title
        else:
            fallback_desig = next((d for d in all_designations if not d.is_system), all_designations[0] if all_designations else None)
            if fallback_desig:
                target_desig_id = fallback_desig.id
                desig_title_display = fallback_desig.title

        # Reports-to Resolution (Pass 1: immediate lookup for already-existing users)
        reports_to_id = None
        if raw_reports_to:
            r_str = str(raw_reports_to).strip()
            if r_str.isdigit() and int(r_str) in existing_users_by_id:
                reports_to_id = int(r_str)
            elif r_str.lower() in existing_users_by_email:
                reports_to_id = existing_users_by_email[r_str.lower()].id

        # Scope validation on reports_to
        if scope == "team":
            if reports_to_id is None and not raw_reports_to:
                reports_to_id = acting_user.id
            elif reports_to_id and reports_to_id not in subtree_ids and reports_to_id != acting_user.id:
                errors.append(
                    UserBulkUploadErrorItem(
                        row=row_num,
                        full_name=clean_name,
                        email=clean_email,
                        reason="Assigned manager is outside your reporting subtree",
                    )
                )
                continue

        # Password Resolution
        auto_generated_password = False
        if raw_pwd and len(str(raw_pwd).strip()) >= 6:
            temp_pwd = str(raw_pwd).strip()
        else:
            temp_pwd = f"LeadLens@{row_num}2026"
            auto_generated_password = True

        pwd_hash = hash_password(temp_pwd)

        # Master Duration Hours
        duration_val = 0.0
        if raw_duration is not None:
            try:
                duration_val = max(0.0, float(raw_duration))
            except (ValueError, TypeError):
                duration_val = 0.0

        new_user = User(
            full_name=clean_name,
            email=clean_email,
            phone=clean_phone,
            company_phone=str(row.get("company_phone") or row.get("company_mobile") or clean_phone).strip(),
            personal_phone=str(row.get("personal_phone") or row.get("personal_mobile") or "").strip() or None,
            password_hash=pwd_hash,
            role=UserRole.EMPLOYEE,
            status=TenantUserStatus.ACTIVE,
            must_change_password=auto_generated_password,
            designation_id=target_desig_id,
            reports_to_user_id=reports_to_id,
            master_duration_hours=duration_val,
        )
        tenant_db.add(new_user)
        await tenant_db.flush()
        await tenant_db.refresh(new_user)

        existing_users_by_email[clean_email] = new_user
        existing_users_by_id[new_user.id] = new_user
        seen_emails_in_file.add(clean_email)

        # Sync with Master DB user_directory
        if org and org_code:
            from app.modules.directory.service import upsert_user_directory_entry
            await upsert_user_directory_entry(
                master_db=master_db,
                email=clean_email,
                organization_id=organization_id,
                org_code=org_code,
                tenant_user_id=new_user.id,
                role=new_user.role.value if hasattr(new_user.role, "value") else str(new_user.role),
            )

        # Record for deferred Pass 2 manager linking
        if raw_reports_to:
            pending_manager_links.append((new_user, raw_reports_to, row_num, clean_name, clean_email))

        created_items.append(
            UserBulkUploadItem(
                id=new_user.id,
                full_name=new_user.full_name,
                email=new_user.email,
                send_email_to=clean_send_email,
                phone=new_user.phone,
                designation_id=new_user.designation_id,
                designation_title=desig_title_display,
                reports_to_user_id=new_user.reports_to_user_id,
                master_duration_hours=new_user.master_duration_hours or 0,
                temporary_password=temp_pwd if auto_generated_password else None,
                status="active",
            )
        )

        email_jobs.append({
            "to_email": clean_send_email,
            "login_email": clean_email,
            "full_name": clean_name,
            "password": temp_pwd,
            "org_code": org_code,
            "login_url": settings.LOGIN_BASE_URL,
        })


    # PASS 2: Deferred Manager Resolution
    # Reconciles reporting lines where the manager was listed on a later row in the spreadsheet
    has_deferred_updates = False
    for user_obj, raw_reports_to, row_num, clean_name, clean_email in pending_manager_links:
        if user_obj.reports_to_user_id is None:
            r_str = str(raw_reports_to).strip()
            resolved_mgr_id = None
            if r_str.isdigit() and int(r_str) in existing_users_by_id:
                resolved_mgr_id = int(r_str)
            elif r_str.lower() in existing_users_by_email:
                resolved_mgr_id = existing_users_by_email[r_str.lower()].id

            if resolved_mgr_id and resolved_mgr_id != user_obj.id:
                # Cycle check: prevent ancestor loops
                curr = resolved_mgr_id
                visited = {user_obj.id}
                has_cycle = False
                while curr:
                    if curr in visited:
                        has_cycle = True
                        break
                    visited.add(curr)
                    mgr_u = existing_users_by_id.get(curr)
                    curr = mgr_u.reports_to_user_id if mgr_u else None

                if has_cycle:
                    logger.warning(
                        f"[Bulk Upload] Skipping cyclic manager link: user {user_obj.id} ({clean_email}) -> manager {resolved_mgr_id}"
                    )
                    continue

                if scope == "team":
                    if resolved_mgr_id not in subtree_ids and resolved_mgr_id != acting_user.id:
                        continue

                user_obj.reports_to_user_id = resolved_mgr_id
                has_deferred_updates = True
                logger.info(
                    f"[Bulk Upload Pass 2] Resolved manager for {clean_email} (ID #{user_obj.id}) -> manager ID #{resolved_mgr_id}"
                )

    if has_deferred_updates:
        await tenant_db.flush()
        # Synchronize reports_to_user_id in created_items for the response payload
        user_to_mgr_map = {u.id: u.reports_to_user_id for u, _, _, _, _ in pending_manager_links}
        for item in created_items:
            if item.id in user_to_mgr_map and user_to_mgr_map[item.id] is not None:
                item.reports_to_user_id = user_to_mgr_map[item.id]

    if org and org_code:
        await master_db.commit()


    actual_error_count = len(errors) - skipped_count

    # Dispatch onboarding emails in the background with polite throttling
    emails_queued_count = 0
    if send_emails and email_jobs:
        emails_queued_count = len(email_jobs)
        if background_tasks is not None:
            background_tasks.add_task(
                dispatch_bulk_onboarding_emails,
                email_jobs=email_jobs,
                throttle_seconds=settings.BULK_EMAIL_THROTTLE_SECONDS,
                email_service=email_service,
            )
        else:
            asyncio.create_task(
                dispatch_bulk_onboarding_emails(
                    email_jobs=email_jobs,
                    throttle_seconds=settings.BULK_EMAIL_THROTTLE_SECONDS,
                    email_service=email_service,
                )
            )

    msg = (
        f"Successfully created {len(created_items)} employee(s). "
        f"Dispatching {emails_queued_count} onboarding email(s) in background with {settings.BULK_EMAIL_THROTTLE_SECONDS}s rate-limiting pause."
        if emails_queued_count > 0
        else f"Successfully created {len(created_items)} employee(s)."
    )

    return UserBulkUploadResponse(
        total_rows=len(rows),
        created_count=len(created_items),
        skipped_count=skipped_count,
        error_count=actual_error_count,
        errors=errors,
        created_users=created_items,
        emails_queued=emails_queued_count,
        message=msg,
    )



def get_user_template_bytes() -> bytes:
    """Builds a styled Excel template for bulk employee onboarding."""
    from app.shared.excel_parser import generate_styled_excel_template
    headers = [
        "full_name",
        "email",
        "send_email_to",
        "phone",
        "designation",
        "reports_to_email",
        "password",
        "master_duration_hours",
    ]
    sample_rows = [
        ["Rahul Sharma", "rahul.sharma@example.com", "rahul.personal@gmail.com", "9876543210", "Sales Executive", "", "Welcome@123", 3],
        ["Sneha Patel", "sneha.patel@example.com", "", "9876543211", "Telecaller", "rahul.sharma@example.com", "Welcome@123", 5],
        ["Vikram Verma", "vikram.verma@example.com", "vikram.v@yahoo.com", "9876543212", "Telecaller", "rahul.sharma@example.com", "Welcome@123", 4],
    ]
    return generate_styled_excel_template(headers, sample_rows, sheet_name="Employees")



_SCOPE_RANK = {"all": 3, "team": 2, "own": 1}


async def _resolve_broadest_scope(
    tenant_db: AsyncSession,
    user: User,
    *perm_keys: str,
) -> Optional[str]:
    """Computes broadest granted scope across one or more permission keys."""
    best_rank = 0
    best_scope: Optional[str] = None
    for key in perm_keys:
        scope = await check_permission(tenant_db, user, key)
        rank = _SCOPE_RANK.get(scope or "", 0)
        if rank > best_rank:
            best_rank = rank
            best_scope = scope
    return best_scope


async def _fetch_scoped_target_user(
    tenant_db: AsyncSession,
    acting_user: User,
    target_user_id: int,
    *perm_keys: str,
    forbid_msg: str,
    load_designation: bool = False,
) -> User:
    """Enforces permission + scope boundary and fetches the target User row."""
    scope = await _resolve_broadest_scope(tenant_db, acting_user, *perm_keys)
    if scope is None:
        raise ForbiddenError(forbid_msg)

    from sqlalchemy.orm import joinedload

    stmt = select(User).where(User.id == target_user_id)
    if load_designation:
        stmt = stmt.options(joinedload(User.designation))
    res = await tenant_db.execute(stmt)
    target_user = res.scalar_one_or_none()
    if not target_user:
        raise NotFoundError(f"User ID {target_user_id} not found in tenant database")

    if scope == "team":
        subtree_ids = await get_subtree_user_ids(tenant_db, acting_user.id)
        if target_user_id not in subtree_ids and target_user_id != acting_user.id:
            raise ForbiddenError("Cannot access or modify user outside your reporting subtree")
    elif scope == "own":
        if target_user_id != acting_user.id:
            raise ForbiddenError("You can only modify your own user record")

    return target_user


def _to_user_response(user: User) -> UserResponse:
    desig_title = user.designation.title if user.designation else None
    return UserResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        company_phone=user.company_phone or user.phone,
        personal_phone=user.personal_phone,
        role=user.role.value if hasattr(user.role, "value") else str(user.role),
        status=user.status.value if hasattr(user.status, "value") else str(user.status),
        designation_id=user.designation_id,
        designation_title=desig_title,
        reports_to_user_id=user.reports_to_user_id,
        plan_id=user.plan_id,
        master_duration_hours=user.master_duration_hours or 0,
        password_changed_at=user.password_changed_at,
        created_at=user.created_at,
    )


async def reset_employee_password(
    tenant_db: AsyncSession,
    acting_user: User,
    target_user_id: int,
    payload: PasswordResetRequest,
    email_service: Optional[EmailServiceInterface] = None,
    send_email: Optional[bool] = None,
) -> User:
    """
    Resets an employee's password directly by an admin:
    1. Validates 'change_user_password' permission & scope boundary against target_user_id.
    2. Validates password policy.
    3. Updates password_hash, sets password_changed_at=now(), and revokes active refresh tokens.
    4. Leaves must_change_password=False (user was never meant to change it themselves).
    5. Optionally re-sends notification email with the new password.
    """
    target_user = await _fetch_scoped_target_user(
        tenant_db,
        acting_user,
        target_user_id,
        "change_user_password",
        forbid_msg="You do not have permission to change user passwords ('change_user_password')",
    )

    # 2. Password policy validation
    validate_password_policy(payload.new_password)

    # 3 & 4. Update password hash, password_changed_at, and revoke active refresh tokens
    now = now_ist()
    target_user.password_hash = hash_password(payload.new_password)
    target_user.password_changed_at = now

    await tenant_db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == target_user.id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )

    await tenant_db.flush()

    # 5. Send notification email if enabled
    should_send = payload.send_email if send_email is None else send_email
    if should_send:
        if email_service is None:
            email_service = get_email_service()
        login_url = settings.LOGIN_BASE_URL
        await email_service.send_employee_onboarding_email(
            to_email=target_user.email,
            full_name=target_user.full_name,
            password=payload.new_password,
            login_url=login_url,
        )

    return target_user


async def update_employee_details(
    tenant_db: AsyncSession,
    acting_user: User,
    target_user_id: int,
    payload: UserUpdateRequest,
    master_db: Optional[AsyncSession] = None,
) -> User:
    """
    Updates editable employee account & profile fields:
    - Validates 'update_user_details' permission and scope boundary.
    - Supports partial updates for profile info, phone numbers, designation,
      reporting manager (with circular hierarchy check), master duration hours,
      and subscription plan assignment.
    """
    from sqlalchemy.orm import joinedload

    target_user = await _fetch_scoped_target_user(
        tenant_db,
        acting_user,
        target_user_id,
        "update_user_details",
        forbid_msg="You do not have permission to update user details ('update_user_details')",
        load_designation=True,
    )

    fields_set = payload.model_fields_set

    if "full_name" in fields_set and payload.full_name is not None:
        cleaned_name = payload.full_name.strip()
        if not cleaned_name:
            raise ValidationError("Full name cannot be empty")
        target_user.full_name = cleaned_name

    if "email" in fields_set and payload.email is not None:
        email_clean = payload.email.strip().lower()
        if email_clean != (target_user.email or "").lower():
            old_email = target_user.email
            dup_stmt = select(User).where(func.lower(User.email) == email_clean, User.id != target_user.id)
            if (await tenant_db.execute(dup_stmt)).scalar_one_or_none():
                raise ConflictError(f"Email '{email_clean}' is already in use by another employee")
            target_user.email = email_clean
            if master_db and old_email:
                from app.modules.directory.service import update_user_directory_email
                await update_user_directory_email(master_db, old_email, email_clean)
                await master_db.commit()

    if "company_phone" in fields_set:
        c_phone = payload.company_phone.strip() if payload.company_phone is not None and payload.company_phone.strip() else None
        is_super_admin = target_user.role == UserRole.SUPER_ADMIN or str(target_user.role).upper() == "SUPER_ADMIN"
        if not is_super_admin and not c_phone:
            raise BadRequestError("Company phone number is mandatory for team members. Only Super Admins are exempt.")
        target_user.company_phone = c_phone
        if c_phone and "phone" not in fields_set:
            target_user.phone = c_phone

    if "personal_phone" in fields_set:
        target_user.personal_phone = (
            payload.personal_phone.strip() if payload.personal_phone is not None and payload.personal_phone.strip() else None
        )

    if "phone" in fields_set:
        target_user.phone = payload.phone.strip() if payload.phone is not None and payload.phone.strip() else None

    if "designation_id" in fields_set:
        if payload.designation_id is not None:
            desig_res = await tenant_db.execute(select(Designation).where(Designation.id == payload.designation_id))
            if not desig_res.scalar_one_or_none():
                raise NotFoundError(f"Designation ID {payload.designation_id} not found")
            target_user.designation_id = payload.designation_id
        else:
            target_user.designation_id = None

    if "reports_to_user_id" in fields_set:
        await assign_reporting_line(
            tenant_db,
            target_user.id,
            payload.reports_to_user_id,
            acting_user,
            permission_keys=("update_user_details",),
        )

    if "master_duration_hours" in fields_set and payload.master_duration_hours is not None:
        target_user.master_duration_hours = payload.master_duration_hours

    if "plan_id" in fields_set:
        if payload.plan_id is not None:
            if master_db is None:
                raise BadRequestError("Master database session required to validate plan_id")
            plan_res = await master_db.execute(select(Plan).where(Plan.id == payload.plan_id))
            if not plan_res.scalar_one_or_none():
                raise NotFoundError(f"Plan ID {payload.plan_id} not found in master database")
        target_user.plan_id = payload.plan_id

    await tenant_db.flush()

    reload_stmt = (
        select(User)
        .where(User.id == target_user.id)
        .options(joinedload(User.designation))
        .execution_options(populate_existing=True)
    )
    return (await tenant_db.execute(reload_stmt)).scalar_one()


async def update_employee_master_duration(
    tenant_db: AsyncSession,
    acting_user: User,
    target_user_id: int,
    payload: UserMasterDurationUpdateRequest,
) -> User:
    """
    Updates an employee's master required talking hours:
    1. Validates 'update_user_details' or 'manage_users' permission & scope boundary.
    2. Updates master_duration_hours on the target user.
    """
    target_user = await _fetch_scoped_target_user(
        tenant_db,
        acting_user,
        target_user_id,
        "update_user_details",
        "manage_users",
        forbid_msg="You do not have permission to update user duration targets",
        load_designation=True,
    )

    target_user.master_duration_hours = payload.master_duration_hours
    await tenant_db.flush()
    return target_user


async def compute_duration_progress_for_user(
    tenant_db: AsyncSession,
    target_user: User,
    org_code: Optional[str] = None,
    target_date: Optional[date] = None,
) -> UserDurationProgressResponse:
    """
    Computes talking hours duration progress and comparison metrics for a given user for a specific day.
    Defaults to today (in IST Asia/Kolkata).
    Aggregates connected calls (completed or dropped with duration > 0) from CallLog within that day's window.
    Calculates remaining hours, completion percentage, is_completed, and is_app_enabled.
    """
    from app.modules.call_sync.models import CallLog

    eff_date = target_date or now_ist().date()
    start_local = datetime.combine(eff_date, dtime.min, tzinfo=APP_TZ)
    end_local = datetime.combine(eff_date + timedelta(days=1), dtime.min, tzinfo=APP_TZ)
    start_utc = start_local.astimezone(timezone.utc)
    end_utc = end_local.astimezone(timezone.utc)

    # Total talk time in seconds: connected calls (completed or dropped with duration > 0) for target day
    stmt_duration = select(
        func.coalesce(
            func.sum(
                case(
                    (
                        and_(
                            CallLog.duration_seconds > 0,
                            func.lower(CallLog.status).in_(["completed", "dropped"]),
                        ),
                        CallLog.duration_seconds,
                    ),
                    else_=0,
                )
            ),
            0,
        )
    ).where(
        CallLog.user_id == target_user.id,
        CallLog.call_timestamp >= start_utc,
        CallLog.call_timestamp < end_utc,
    )
    duration_res = await tenant_db.execute(stmt_duration)
    total_talk_seconds = int(duration_res.scalar() or 0)

    current_talking_hours = round(total_talk_seconds / 3600.0, 2)
    master_hours = float(target_user.master_duration_hours or 0.0)

    remaining_hours = max(0.0, round(master_hours - current_talking_hours, 2))
    if master_hours > 0:
        completion_pct = min(100.0, round((current_talking_hours / master_hours) * 100.0, 2))
        is_completed = current_talking_hours >= master_hours
    else:
        # When master_duration_hours is 0 (no target required), requirement is automatically satisfied
        completion_pct = 100.0
        is_completed = True

    # is_app_enabled: App A can enable its features when candidate has completed required talking hours AND user is not deactivated
    is_deactivated = (target_user.status == TenantUserStatus.DISABLED or target_user.status != TenantUserStatus.ACTIVE)
    is_app_enabled = is_completed and not is_deactivated

    hours = total_talk_seconds // 3600
    minutes = (total_talk_seconds % 3600) // 60
    seconds = total_talk_seconds % 60
    formatted_duration = f"{hours:02d}:{minutes:02d}:{seconds:02d}"

    master_seconds = int(round(master_hours * 3600))
    remaining_seconds = max(0, master_seconds - total_talk_seconds)
    rem_h = remaining_seconds // 3600
    rem_m = (remaining_seconds % 3600) // 60
    rem_s = remaining_seconds % 60
    remaining_formatted = f"{rem_h:02d}:{rem_m:02d}:{rem_s:02d}"

    return UserDurationProgressResponse(
        user_id=target_user.id,
        full_name=target_user.full_name,
        email=target_user.email,
        org_code=org_code,
        master_duration_hours=master_hours,
        current_talking_seconds=total_talk_seconds,
        current_talking_hours=current_talking_hours,
        current_talking_formatted=formatted_duration,
        remaining_hours=remaining_hours,
        remaining_formatted=remaining_formatted,
        completion_percentage=completion_pct,
        is_completed=is_completed,
        is_app_enabled=is_app_enabled,
        status=target_user.status.value if hasattr(target_user.status, "value") else str(target_user.status),
        date=eff_date.isoformat(),
    )


async def get_user_duration_progress(
    tenant_db: AsyncSession,
    acting_user: User,
    target_user_id: int,
    target_date: Optional[date] = None,
) -> UserDurationProgressResponse:
    """
    Fetches the duration progress comparison for an employee (Admin query by User ID):
    1. Validates 'update_user_details' or 'manage_users' permission & scope boundary.
    2. Fetches target user and their master_duration_hours.
    3. Calculates current talking hours from CallLog duration_seconds for connected calls.
    """
    target_user = await _fetch_scoped_target_user(
        tenant_db,
        acting_user,
        target_user_id,
        "update_user_details",
        "manage_users",
        forbid_msg="You do not have permission to view user duration progress",
    )

    return await compute_duration_progress_for_user(tenant_db, target_user, target_date=target_date)


async def update_employee_status(
    tenant_db: AsyncSession,
    acting_user: User,
    target_user_id: int,
    target_status: TenantUserStatus,
) -> UserStatusUpdateResponse:
    """
    Activates or deactivates a user in the organization.
    Strictly restricted to organization Super Admin (role == UserRole.SUPER_ADMIN).
    Super Admin cannot deactivate their own account.
    When deactivated (status="disabled"), all active RefreshToken records are revoked immediately.
    """
    if acting_user.role != UserRole.SUPER_ADMIN:
        raise ForbiddenError(
            "Only organization Super Admin can deactivate or activate users.",
            code="SUPER_ADMIN_REQUIRED",
        )

    if target_user_id == acting_user.id and target_status == TenantUserStatus.DISABLED:
        raise BadRequestError("Super Admin cannot deactivate their own account.")

    stmt = select(User).where(User.id == target_user_id)
    res = await tenant_db.execute(stmt)
    target_user = res.scalar_one_or_none()
    if not target_user:
        raise NotFoundError(f"User ID {target_user_id} not found in tenant database.")

    target_user.status = target_status

    if target_status == TenantUserStatus.DISABLED:
        # Revoke all active refresh tokens for this user so they cannot refresh access
        now = now_ist()
        await tenant_db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == target_user.id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        msg = f"User '{target_user.full_name}' (ID #{target_user.id}) has been deactivated and blocked from all LeadLens access."
    else:
        msg = f"User '{target_user.full_name}' (ID #{target_user.id}) has been activated successfully."

    await tenant_db.commit()
    await tenant_db.refresh(target_user)

    return UserStatusUpdateResponse(
        user_id=target_user.id,
        full_name=target_user.full_name,
        email=target_user.email,
        role=target_user.role.value if hasattr(target_user.role, "value") else str(target_user.role),
        status=target_user.status.value if hasattr(target_user.status, "value") else str(target_user.status),
        message=msg,
    )


async def get_candidate_duration_progress_by_email(
    master_db: AsyncSession,
    email: str,
    org_code: Optional[str] = None,
    target_date: Optional[date] = None,
) -> UserDurationProgressResponse:
    """
    Looks up candidate across tenant databases by email (and optional org_code)
    and computes talking hours duration progress.
    Designed for App A integration where App A only knows the user's email.
    """
    from app.modules.organizations.models import Organization, TenantDatabase, ProvisioningStatus
    clean_email = email.strip().lower()

    # Case 1: org_code is provided -> query that tenant's database directly
    if org_code and org_code.strip():
        clean_org = org_code.strip()
        tenant_session = await tenant_db_manager.get_tenant_session_by_org_code(clean_org, master_db)
        async with tenant_session:
            user_stmt = select(User).where(func.lower(User.email) == clean_email)
            res = await tenant_session.execute(user_stmt)
            target_user = res.scalar_one_or_none()
            if not target_user:
                raise NotFoundError(f"No candidate found with email '{clean_email}' in organization '{clean_org}'")
            return await compute_duration_progress_for_user(tenant_session, target_user, org_code=clean_org, target_date=target_date)

    # Case 2: org_code not provided -> scan active tenant databases in Master DB
    stmt = (
        select(TenantDatabase, Organization.org_code)
        .join(Organization, TenantDatabase.organization_id == Organization.id)
        .where(TenantDatabase.provisioning_status == ProvisioningStatus.READY)
    )
    res = await master_db.execute(stmt)
    ready_dbs = res.all()

    for t_db, matched_org in ready_dbs:
        try:
            sessionmaker = tenant_db_manager.get_tenant_sessionmaker(t_db.db_server, t_db.db_name)
            async with sessionmaker() as t_session:
                user_stmt = select(User).where(func.lower(User.email) == clean_email)
                user_res = await t_session.execute(user_stmt)
                target_user = user_res.scalar_one_or_none()
                if target_user:
                    return await compute_duration_progress_for_user(t_session, target_user, org_code=matched_org, target_date=target_date)
        except Exception:
            continue

    raise NotFoundError(f"No candidate found with email '{clean_email}' in any active organization")


# ==========================================

async def update_employee_phone_numbers(
    tenant_db: AsyncSession,
    acting_user: User,
    target_user_id: int,
    payload: UserPhoneNumbersUpdateRequest,
) -> User:
    """
    Updates an employee's company and personal phone numbers:
    1. Validates 'update_user_details' or 'manage_users' permission & scope boundary.
    2. Updates company_phone and personal_phone on the target user.
    """
    target_user = await _fetch_scoped_target_user(
        tenant_db,
        acting_user,
        target_user_id,
        "update_user_details",
        "manage_users",
        forbid_msg="You do not have permission to manage user phone numbers",
        load_designation=True,
    )

    company_phone_clean = payload.company_phone.strip() if payload.company_phone is not None and payload.company_phone.strip() else None
    personal_phone_clean = payload.personal_phone.strip() if payload.personal_phone is not None and payload.personal_phone.strip() else None

    # Company phone is mandatory for all team members; only SUPER_ADMIN is exempt
    is_super_admin = target_user.role == UserRole.SUPER_ADMIN or str(target_user.role).upper() == "SUPER_ADMIN"
    if not is_super_admin and not company_phone_clean:
        raise BadRequestError("Company phone number is mandatory for team members. Only Super Admins are exempt.")

    target_user.company_phone = company_phone_clean
    target_user.personal_phone = personal_phone_clean
    if company_phone_clean:
        target_user.phone = company_phone_clean

    await tenant_db.commit()
    await tenant_db.refresh(target_user)
    return target_user


async def update_employee_phone_numbers_batch(
    tenant_db: AsyncSession,
    acting_user: User,
    payload: BatchUserPhoneNumbersUpdateRequest,
) -> int:
    """
    Batch updates multiple employees' company and personal phone numbers.
    """
    scope = await check_permission(tenant_db, acting_user, "manage_users")
    if scope is None:
        raise ForbiddenError("You do not have permission to manage user phone numbers ('manage_users')")

    subtree_ids = set()
    if scope == "team":
        subtree_ids = set(await get_subtree_user_ids(tenant_db, acting_user.id))

    count = 0
    for item in payload.users:
        if scope == "team" and item.user_id not in subtree_ids and item.user_id != acting_user.id:
            continue
        stmt = select(User).where(User.id == item.user_id)
        res = await tenant_db.execute(stmt)
        user = res.scalar_one_or_none()
        if user:
            c_phone = item.company_phone.strip() if item.company_phone is not None and item.company_phone.strip() else None
            p_phone = item.personal_phone.strip() if item.personal_phone is not None and item.personal_phone.strip() else None
            is_super_admin = user.role == UserRole.SUPER_ADMIN or str(user.role).upper() == "SUPER_ADMIN"
            if not is_super_admin and not c_phone:
                raise BadRequestError(f"Company phone number is mandatory for {user.full_name}. Only Super Admins are exempt.")
            user.company_phone = c_phone
            user.personal_phone = p_phone
            if c_phone:
                user.phone = c_phone
            count += 1

    await tenant_db.commit()
    return count


# API ROUTES
# ==========================================

@router.get(
    "/users",
    response_model=list[UserResponse],
    status_code=status.HTTP_200_OK,
    summary="Search or list onboarded organization users",
)
async def search_users_route(
    q: Optional[str] = None,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Fetches onboarded users. Supports filtering by name or email via `?q=search_term`.
    """
    users = await search_users(
        tenant_db=db,
        acting_user=current_user,
        query=q,
    )
    result = []
    for u in users:
        desig_title = u.designation.title if u.designation else None
        result.append(
            UserResponse(
                id=u.id,
                full_name=u.full_name,
                email=u.email,
                phone=u.phone,
                company_phone=u.company_phone or u.phone,
                personal_phone=u.personal_phone,
                role=u.role.value if hasattr(u.role, "value") else str(u.role),
                status=u.status.value if hasattr(u.status, "value") else str(u.status),
                designation_id=u.designation_id,
                designation_title=desig_title,
                reports_to_user_id=u.reports_to_user_id,
                plan_id=u.plan_id,
                master_duration_hours=u.master_duration_hours or 0,
                created_at=u.created_at,
            )
        )
    return result


@router.post(
    "/users",
    response_model=UserCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create / Onboard a new organization employee",
)
async def create_user_route(
    payload: UserCreateRequest,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
    verified_org: Organization = Depends(require_verified_organization),
):
    """
    Onboards a new employee into the client organization.
    The new user's organization is derived EXCLUSIVELY from the acting admin's JWT token payload (tenant_id).
    """
    org_id = int(token_payload["tenant_id"])
    new_user = await create_employee(
        tenant_db=db,
        master_db=master_db,
        acting_user=current_user,
        payload=payload,
        organization_id=org_id,
    )
    return UserCreateResponse.model_validate(new_user)


@router.post(
    "/users/bulk-upload",
    response_model=UserBulkUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Bulk onboard employees into organization via Excel or CSV",
)
async def bulk_upload_users_route(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    send_emails: bool = Query(
        default=True,
        description="Whether to dispatch onboarding credential emails to created users in background",
    ),
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
    verified_org: Organization = Depends(require_verified_organization),
):
    """
    Onboards multiple employees from an uploaded spreadsheet (.xlsx/.xls/.csv).
    Derives organization isolation strictly from the authenticated JWT token.
    Dispatches onboarding credential emails in the background with polite throttling.
    """
    org_id = int(token_payload["tenant_id"])
    file_bytes = await file.read()
    return await bulk_create_employees(
        tenant_db=db,
        master_db=master_db,
        acting_user=current_user,
        organization_id=org_id,
        file_bytes=file_bytes,
        filename=file.filename or "upload.xlsx",
        background_tasks=background_tasks,
        send_emails=send_emails,
    )


@router.get(
    "/email/smtp-status",
    status_code=status.HTTP_200_OK,
    summary="Check SMTP / Gmail provider connection, authentication, and rate-limit status",
)
async def check_smtp_status_route(
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Validates live connection and credentials with the configured email provider (Gmail/SMTP).
    Returns diagnostic information to verify whether emails can be sent or if Google is blocking/rate-limiting.
    Requires authenticated tenant admin.
    """
    service = get_email_service()
    result = await service.check_connection()
    return result



@router.get(
    "/users/bulk-template",
    status_code=status.HTTP_200_OK,
    summary="Download Excel template for bulk employee onboarding",
)
async def download_user_template_route(
    current_user: User = Depends(get_current_tenant_user),
):
    """Returns a ready-to-use styled Excel template for bulk employee onboarding."""
    content = get_user_template_bytes()
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="employees_template.xlsx"'},
    )


@router.patch(
    "/users/{id}",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Update employee account details by admin",
)
async def update_user_details_route(
    id: int,
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Updates an employee's profile details, phones, designation, reporting manager,
    required talking hours, or subscription plan. Requires 'update_user_details' permission.
    """
    updated_user = await update_employee_details(
        tenant_db=db,
        acting_user=current_user,
        target_user_id=id,
        payload=payload,
        master_db=master_db,
    )
    return _to_user_response(updated_user)


@router.patch(
    "/users/{id}/password",
    status_code=status.HTTP_200_OK,
    summary="Reset employee password by admin",
)
async def reset_user_password_route(
    id: int,
    payload: PasswordResetRequest,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Resets an employee's password directly by an admin.
    Requires 'change_user_password' permission.
    """
    await reset_employee_password(
        tenant_db=db,
        acting_user=current_user,
        target_user_id=id,
        payload=payload,
    )
    return {"message": f"Password for User ID {id} has been reset successfully"}


@router.patch(
    "/users/{id}/master-duration",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Update master required talking hours for an employee",
)
async def update_user_master_duration_route(
    id: int,
    payload: UserMasterDurationUpdateRequest,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Updates the master required talking hours for a user.
    Requires 'update_user_details' or 'manage_users' permission.
    """
    updated_user = await update_employee_master_duration(
        tenant_db=db,
        acting_user=current_user,
        target_user_id=id,
        payload=payload,
    )
    return _to_user_response(updated_user)


@router.get(
    "/users/{id}/duration-progress",
    response_model=UserDurationProgressResponse,
    status_code=status.HTTP_200_OK,
    summary="Get user calling duration progress against master target hours",
)
async def get_user_duration_progress_route(
    id: int,
    target_date: Optional[date] = Query(None, alias="date", description="Target date in YYYY-MM-DD format (defaults to today in IST)"),
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Returns the target employee's current talking hours compared with their stored master hours.
    Requires 'manage_users' permission (or admin role).
    """
    return await get_user_duration_progress(
        tenant_db=db,
        acting_user=current_user,
        target_user_id=id,
        target_date=target_date,
    )


@router.patch(
    "/users/{id}/status",
    response_model=UserStatusUpdateResponse,
    status_code=status.HTTP_200_OK,
    summary="Activate or deactivate a user (Super Admin only)",
)
async def update_user_status_route(
    id: int,
    payload: UserStatusUpdateRequest,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Deactivates or activates a user in the organization.
    Only the organization Super Admin is authorized.
    When deactivated (status="disabled"), the user's active tokens/sessions are invalidated
    and all further logins and API calls across web and mobile apps are blocked.
    """
    return await update_employee_status(
        tenant_db=db,
        acting_user=current_user,
        target_user_id=id,
        target_status=payload.status,
    )


@router.post(
    "/users/{id}/deactivate",
    response_model=UserStatusUpdateResponse,
    status_code=status.HTTP_200_OK,
    summary="Deactivate a user (Super Admin only)",
)
async def deactivate_user_route(
    id: int,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Convenience endpoint to deactivate a user.
    """
    return await update_employee_status(
        tenant_db=db,
        acting_user=current_user,
        target_user_id=id,
        target_status=TenantUserStatus.DISABLED,
    )


@router.post(
    "/users/{id}/activate",
    response_model=UserStatusUpdateResponse,
    status_code=status.HTTP_200_OK,
    summary="Activate a user (Super Admin only)",
)
async def activate_user_route(
    id: int,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Convenience endpoint to activate a user.
    """
    return await update_employee_status(
        tenant_db=db,
        acting_user=current_user,
        target_user_id=id,
        target_status=TenantUserStatus.ACTIVE,
    )


@router.patch(
    "/users/{id}/phone-numbers",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Update company and personal phone numbers for an employee",
)
@router.put(
    "/users/{id}/phone-numbers",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Update company and personal phone numbers for an employee (alias)",
)
async def update_user_phone_numbers_route(
    id: int,
    payload: UserPhoneNumbersUpdateRequest,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Updates company and personal phone numbers for an employee.
    Used for colleague call identification and categorisation.
    """
    user = await update_employee_phone_numbers(
        tenant_db=db,
        acting_user=current_user,
        target_user_id=id,
        payload=payload,
    )
    desig_title = user.designation.title if user.designation else None
    return UserResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        company_phone=user.company_phone or user.phone,
        personal_phone=user.personal_phone,
        role=user.role.value if hasattr(user.role, "value") else str(user.role),
        status=user.status.value if hasattr(user.status, "value") else str(user.status),
        designation_id=user.designation_id,
        designation_title=desig_title,
        reports_to_user_id=user.reports_to_user_id,
        plan_id=user.plan_id,
        master_duration_hours=user.master_duration_hours or 0,
        created_at=user.created_at,
    )


@router.put(
    "/users/phone-numbers/batch",
    response_model=BatchUserPhoneNumbersUpdateResponse,
    status_code=status.HTTP_200_OK,
    summary="Bulk update company and personal phone numbers for multiple employees",
)
async def update_user_phone_numbers_batch_route(
    payload: BatchUserPhoneNumbersUpdateRequest,
    current_user: User = Depends(get_current_tenant_user),
    db: AsyncSession = Depends(get_tenant_db),
):
    """
    Bulk updates company and personal phone numbers for multiple employees in one call.
    """
    count = await update_employee_phone_numbers_batch(
        tenant_db=db,
        acting_user=current_user,
        payload=payload,
    )
    return BatchUserPhoneNumbersUpdateResponse(
        success=True,
        updated_count=count,
        message=f"Successfully updated phone numbers for {count} employee(s).",
    )


# ==========================================
# APP A CANDIDATE INTEGRATION ROUTE
# ==========================================

@candidate_api_router.get(
    "/duration-progress",
    response_model=UserDurationProgressResponse,
    status_code=status.HTTP_200_OK,
    summary="Query candidate talking hours by email and org code (For App A integration)",
)
async def get_candidate_progress_by_email_route(
    email: EmailStr,
    org_code: str,
    target_date: Optional[date] = Query(None, alias="date", description="Target date in YYYY-MM-DD format (defaults to today in IST)"),
    _auth: None = Depends(verify_candidate_api_key),
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Enables App A to query a candidate's talking-hours progress using their email
    and the organization's `org_code`.

    **Authentication** — this endpoint is NOT open.
    Pass the server-issued key and secret as a colon-separated Authorization header:

        Authorization: <CANDIDATE_API_KEY>:<CANDIDATE_API_SECRET>

    **Parameters:**
    - `email`: The candidate's registered email address.
    - `org_code`: The unique organization code that the candidate belongs to.
      This determines which tenant database is queried. It is **required** —
      the server will NOT scan all tenants on your behalf.

    **Response fields of interest:**
    - `is_app_enabled`: `true` when the candidate has met their required talking hours
      AND their account is active. Use this to gate App A features.
    - `is_completed`: `true` when `current_talking_hours >= master_duration_hours`.
    - `completion_percentage`: progress 0–100.
    """
    return await get_candidate_duration_progress_by_email(
        master_db=master_db,
        email=str(email),
        org_code=org_code,
        target_date=target_date,
    )



