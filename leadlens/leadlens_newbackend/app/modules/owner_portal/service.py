"""
Owner Portal Service & End-to-End Approval Orchestration.

APPROVAL SEQUENCE (Steps 5a - 5f):
----------------------------------
1. Status Check: Validates registration request is currently PENDING (raises 409 Conflict if processed).
2. Step 5a (Organization Record): Creates master `organizations` record with unique `org_code`.
3. Step 5b (Database Provisioning): Calls pluggable `provision_tenant_database_record` to create
   the client database and run client schema table setup.
4. Step 5c (Tenant Super Admin): Opens an AsyncSession to the new tenant database, and inserts
   the first `users` record with role `SUPER_ADMIN` and status `INVITED`.
5. Step 5d (User Directory Entry): Writes a record to master `user_directory` table mapping the email
   to `organization_id` and `tenant_user_id` for future login resolution.
6. Step 5e (Setup Token Generation): Generates a raw URL-safe token, hashes it with SHA-256, and writes to `setup_invites`.
7. Step 5f (Notification): Sends transactional approval email with the setup link containing raw token via `EmailService`.
8. Finalize: Updates `registration_requests` status to APPROVED with reviewer ID and timestamp.
"""

import math
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.datetime_utils import now_ist
from app.core.config import settings
from app.core.security import (
    verify_password,
    create_access_token,
    generate_temporary_password,
    hash_password,
)
from app.core.database import tenant_db_manager
from app.modules.organizations.models import Organization, OrganizationStatus
from app.modules.organizations.service import (
    create_organization_record,
    provision_tenant_database_record,
)
from app.modules.owner_portal.models import OwnerUser
from app.modules.owner_portal.schemas import RegistrationApproveResponse
from app.modules.registration.models import RegistrationRequest, RegistrationStatus
from app.modules.setup.service import create_setup_invite
from app.modules.tenant_users.models import UserRole
from app.modules.tenant_users.service import create_initial_super_admin
from app.shared.email.interface import EmailServiceInterface
from app.shared.exceptions import ConflictError, NotFoundError, UnauthorizedError, ValidationError


async def authenticate_owner(
    db: AsyncSession, email: str, password: str
) -> Tuple[str, OwnerUser]:
    """Authenticates an internal owner user and returns a signed JWT access token."""
    email_clean = email.strip().lower()
    stmt = select(OwnerUser).where(OwnerUser.email == email_clean)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user or not verify_password(password, user.password_hash):
        raise UnauthorizedError("Invalid email or password")

    token = create_access_token({"sub": str(user.id), "role": user.role.value})
    return token, user


async def list_registration_requests(
    db: AsyncSession,
    status_filter: Optional[RegistrationStatus] = None,
    page: int = 1,
    page_size: int = 10,
) -> Tuple[List[RegistrationRequest], int, int]:
    """Returns a paginated list of registration requests."""
    query = select(RegistrationRequest)
    count_query = select(func.count(RegistrationRequest.id))

    if status_filter:
        query = query.where(RegistrationRequest.status == status_filter)
        count_query = count_query.where(RegistrationRequest.status == status_filter)

    query = query.order_by(RegistrationRequest.created_at.desc())
    query = query.offset((page - 1) * page_size).limit(page_size)

    total_res = await db.execute(count_query)
    total = total_res.scalar() or 0

    items_res = await db.execute(query)
    items = list(items_res.scalars().all())

    total_pages = math.ceil(total / page_size) if page_size > 0 else 1
    return items, total, total_pages


async def approve_registration_flow(
    master_session: AsyncSession,
    registration_id: int,
    reviewer: OwnerUser,
    email_service: EmailServiceInterface,
) -> RegistrationApproveResponse:
    """
    Orchestrates the complete 5a-5f approval sequence for a pending registration request.
    """
    # 1. Fetch registration request and enforce pending status
    stmt = select(RegistrationRequest).where(RegistrationRequest.id == registration_id)
    res = await master_session.execute(stmt)
    req = res.scalar_one_or_none()

    if not req:
        raise NotFoundError(f"Registration request ID {registration_id} not found")

    if req.status != RegistrationStatus.PENDING:
        raise ConflictError(
            f"Registration request ID {registration_id} cannot be approved because its current status is '{req.status.value}'"
        )

    # 5a. Create Organization Record
    org = await create_organization_record(
        master_session,
        registration_req=req,
    )
    org.verification_status = "verified"
    org.is_verified = True
    org.plan_assignment_locked = False
    org.verified_by = reviewer.id
    org.verified_at = now_ist()

    # 5b. Provision Client Database
    tenant_db_rec = await provision_tenant_database_record(master_session, org)

    # 5c. Generate Temporary Password & Hash
    temp_password = generate_temporary_password(12)
    temp_password_hash = hash_password(temp_password)

    # Create Super Admin User in Tenant Database
    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org.id, master_session)
    async with tenant_session:
        try:
            tenant_super_admin = await create_initial_super_admin(
                tenant_session,
                full_name=req.contact_name,
                email=req.email,
                temp_password_hash=temp_password_hash,
            )
            await tenant_session.commit()
        except Exception:
            await tenant_session.rollback()
            raise

    # Update Registration Request status to APPROVED
    now = now_ist()
    req.status = RegistrationStatus.APPROVED
    req.reviewed_by = reviewer.id
    req.reviewed_at = now

    # Sync Super Admin into Master DB user_directory
    from app.modules.directory.service import upsert_user_directory_entry
    await upsert_user_directory_entry(
        master_db=master_session,
        email=req.email,
        organization_id=org.id,
        org_code=org.org_code,
        tenant_user_id=tenant_super_admin.id,
        role="super_admin",
    )

    await master_session.commit()

    # 5e. Send Approval Credentials Email to Client (with temp password, org_code & login link)
    login_url = settings.LOGIN_BASE_URL
    await email_service.send_credential_email(
        to_email=req.email,
        contact_name=req.contact_name,
        org_name=req.org_name,
        temp_password=temp_password,
        login_url=login_url,
        org_code=org.org_code,
    )

    expires_at = now + timedelta(hours=72)
    return RegistrationApproveResponse(
        message=f"Registration approved and database '{tenant_db_rec.db_name}' provisioned successfully.",
        organization_id=org.id,
        org_code=org.org_code,
        tenant_db_name=tenant_db_rec.db_name,
        setup_link_sent_to=req.email,
        setup_invite_expires_at=expires_at,
    )


async def reject_registration_flow(
    master_session: AsyncSession,
    registration_id: int,
    reason: str,
    reviewer: OwnerUser,
    email_service: EmailServiceInterface,
) -> RegistrationRequest:
    """
    Rejects a pending registration request with a recorded reason and notifies the client via email.
    """
    stmt = select(RegistrationRequest).where(RegistrationRequest.id == registration_id)
    res = await master_session.execute(stmt)
    req = res.scalar_one_or_none()

    if not req:
        raise NotFoundError(f"Registration request ID {registration_id} not found")

    if req.status != RegistrationStatus.PENDING:
        raise ConflictError(
            f"Registration request ID {registration_id} cannot be rejected because its current status is '{req.status.value}'"
        )

    now = now_ist()
    req.status = RegistrationStatus.REJECTED
    req.rejection_reason = reason
    req.reviewed_by = reviewer.id
    req.reviewed_at = now

    await master_session.commit()
    await master_session.refresh(req)

    # Send rejection notification email
    await email_service.send_rejection_email(
        to_email=req.email,
        contact_name=req.contact_name,
        org_name=req.org_name,
        reason=reason,
    )

    return req


async def list_organizations_for_verification(
    master_session: AsyncSession,
    status_filter: Optional[str] = None,
) -> List[dict]:
    """
    Returns organizations awaiting or with verification status for Owner review.
    Includes billing payment information and purchased plan quotas.
    """
    from app.modules.payment_flow.models import OrganizationPlanQuota, Payment

    stmt = select(Organization)
    if status_filter:
        stmt = stmt.where(Organization.verification_status == status_filter)
    else:
        stmt = stmt.where(Organization.verification_status.in_(["pending", "verified", "rejected"]))

    stmt = stmt.order_by(Organization.created_at.desc())
    res = await master_session.execute(stmt)
    orgs = list(res.scalars().all())

    results = []
    for org in orgs:
        # Load reg request contact info if present
        contact_name = None
        contact_email = None
        contact_phone = None
        if org.registration_request_id:
            stmt_rr = select(RegistrationRequest).where(RegistrationRequest.id == org.registration_request_id)
            rr = (await master_session.execute(stmt_rr)).scalar_one_or_none()
            if rr:
                contact_name = rr.contact_name
                contact_email = rr.email
                contact_phone = rr.phone

        # Load payment details
        stmt_pay = select(Payment).where(Payment.organization_id == org.id).order_by(Payment.created_at.desc())
        pay = (await master_session.execute(stmt_pay)).scalars().first()

        # Load plan quotas
        stmt_q = select(OrganizationPlanQuota).where(OrganizationPlanQuota.organization_id == org.id)
        quotas = list((await master_session.execute(stmt_q)).scalars().all())
        quota_items = [
            {
                "plan_id": q.plan_id,
                "plan_name": q.plan.name if q.plan else f"Plan {q.plan_id}",
                "allocated_seats": q.allocated_seats,
            }
            for q in quotas
        ]

        results.append({
            "organization_id": org.id,
            "org_name": org.org_name,
            "org_code": org.org_code,
            "contact_name": contact_name,
            "contact_email": contact_email,
            "contact_phone": contact_phone,
            "gst_number": org.gst_number,
            "verification_status": org.verification_status,
            "is_verified": org.is_verified,
            "plan_assignment_locked": org.plan_assignment_locked,
            "rejection_reason": org.rejection_reason,
            "rejected_at": org.rejected_at,
            "verified_at": org.verified_at,
            "invoice_no": pay.invoice_no if pay else None,
            "amount_paid": float(pay.amount) if pay else None,
            "plan_quotas": quota_items,
            "created_at": org.created_at,
        })

    return results


async def verify_organization(
    master_session: AsyncSession,
    org_id: int,
    reviewer: OwnerUser,
    email_service: EmailServiceInterface,
) -> dict:
    """
    Owner Portal action to approve/verify a client organization after payment:
    1. Sets verification_status='verified', is_verified=True.
    2. Unlocks employee plan assignment: plan_assignment_locked=False.
    3. Records reviewer ID and verified_at timestamp; clears any prior rejection state.
    4. Syncs status with linked RegistrationRequest if present.
    5. Dispatches confirmation email to client Super Admin.
    """
    stmt = select(Organization).where(Organization.id == org_id)
    res = await master_session.execute(stmt)
    org = res.scalar_one_or_none()

    if not org:
        raise NotFoundError(f"Organization ID {org_id} not found")

    now = now_ist()
    org.verification_status = "verified"
    org.is_verified = True
    org.plan_assignment_locked = False
    org.status = OrganizationStatus.ACTIVE
    org.verified_at = now
    org.verified_by = reviewer.id
    org.rejection_reason = None
    org.rejected_at = None
    org.rejected_by = None

    # Sync with RegistrationRequest if linked
    recipient_email = None
    contact_name = org.org_name
    if org.registration_request_id:
        stmt_rr = select(RegistrationRequest).where(RegistrationRequest.id == org.registration_request_id)
        rr = (await master_session.execute(stmt_rr)).scalar_one_or_none()
        if rr:
            if rr.status != RegistrationStatus.APPROVED:
                rr.status = RegistrationStatus.APPROVED
                rr.reviewed_by = reviewer.id
                rr.reviewed_at = now
                rr.rejection_reason = None
            recipient_email = rr.email
            contact_name = rr.contact_name or org.org_name

    await master_session.commit()
    await master_session.refresh(org)

    # Fallback email resolution from user_directory if RegistrationRequest had no email
    if not recipient_email:
        from app.modules.directory.models import UserDirectory
        stmt_dir = select(UserDirectory).where(UserDirectory.organization_id == org.id)
        dir_entry = (await master_session.execute(stmt_dir)).scalars().first()
        if dir_entry:
            recipient_email = dir_entry.email

    if recipient_email:
        subject = f"Organization Verified - Plan Assignment Unlocked ({org.org_name})"
        body = (
            f"Hi {contact_name},\n\n"
            f"Great news! Your LeadLens organization account '{org.org_name}' has been verified by our team.\n\n"
            f"You can now assign purchased plans to your employees and teams directly from the Admin Portal.\n\n"
            f"Organization Code: {org.org_code}\n"
            f"Login URL: {settings.LOGIN_BASE_URL}\n\n"
            f"Best regards,\nLeadLens Team"
        )
        try:
            await email_service.send_email(to_email=recipient_email, subject=subject, body=body)
        except Exception:
            pass

    return {
        "message": f"Organization '{org.org_name}' verified successfully. Plan assignment unlocked.",
        "organization_id": org.id,
        "org_code": org.org_code,
        "verification_status": org.verification_status,
        "is_verified": org.is_verified,
        "plan_assignment_locked": org.plan_assignment_locked,
        "rejection_reason": None,
    }


async def reject_organization(
    master_session: AsyncSession,
    org_id: int,
    reason: str,
    reviewer: OwnerUser,
    email_service: EmailServiceInterface,
) -> dict:
    """
    Owner Portal action to reject / decline a client organization:
    1. Sets verification_status='rejected', is_verified=False.
    2. Locks employee plan assignment: plan_assignment_locked=True.
    3. Records rejection_reason, rejected_by, and rejected_at timestamp.
    4. Syncs rejection with linked RegistrationRequest if present.
    5. Dispatches rejection email with reason to client Super Admin.
    """
    stmt = select(Organization).where(Organization.id == org_id)
    res = await master_session.execute(stmt)
    org = res.scalar_one_or_none()

    if not org:
        raise NotFoundError(f"Organization ID {org_id} not found")

    clean_reason = reason.strip() if reason else ""
    if not clean_reason:
        raise ValidationError("Rejection reason cannot be empty")

    now = now_ist()
    org.verification_status = "rejected"
    org.is_verified = False
    org.plan_assignment_locked = True
    org.rejection_reason = clean_reason
    org.rejected_at = now
    org.rejected_by = reviewer.id

    # Sync with RegistrationRequest if linked
    recipient_email = None
    contact_name = org.org_name
    if org.registration_request_id:
        stmt_rr = select(RegistrationRequest).where(RegistrationRequest.id == org.registration_request_id)
        rr = (await master_session.execute(stmt_rr)).scalar_one_or_none()
        if rr:
            rr.status = RegistrationStatus.REJECTED
            rr.rejection_reason = clean_reason
            rr.reviewed_by = reviewer.id
            rr.reviewed_at = now
            recipient_email = rr.email
            contact_name = rr.contact_name or org.org_name

    await master_session.commit()
    await master_session.refresh(org)

    # Fallback email resolution from user_directory
    if not recipient_email:
        from app.modules.directory.models import UserDirectory
        stmt_dir = select(UserDirectory).where(UserDirectory.organization_id == org.id)
        dir_entry = (await master_session.execute(stmt_dir)).scalars().first()
        if dir_entry:
            recipient_email = dir_entry.email

    if recipient_email:
        subject = f"Organization Verification Declined - {org.org_name}"
        body = (
            f"Hi {contact_name},\n\n"
            f"We regret to inform you that verification for your organization account '{org.org_name}' has been declined.\n\n"
            f"Reason:\n{clean_reason}\n\n"
            f"Organization Code: {org.org_code}\n\n"
            f"You can view your account status at {settings.LOGIN_BASE_URL} or contact our support team for assistance.\n\n"
            f"Best regards,\nLeadLens Team"
        )
        try:
            await email_service.send_email(to_email=recipient_email, subject=subject, body=body)
        except Exception:
            pass

    return {
        "message": f"Organization '{org.org_name}' verification has been declined.",
        "organization_id": org.id,
        "org_code": org.org_code,
        "verification_status": org.verification_status,
        "is_verified": org.is_verified,
        "plan_assignment_locked": org.plan_assignment_locked,
        "rejection_reason": org.rejection_reason,
    }

