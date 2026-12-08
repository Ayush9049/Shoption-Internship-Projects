import os
import uuid
import re
import logging
from datetime import datetime, timezone, date, timedelta
from typing import Annotated, Union, List, Optional
from fastapi import APIRouter, Depends, status, File, Form, UploadFile, Query
from sqlalchemy import select, desc, update, and_, func, or_, cast, String
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.datetime_utils import now_ist, org_now, make_org_aware, APP_TZ

from app.core.database import get_master_db
from app.modules.auth.dependencies import require_full_access_token
from app.modules.hierarchy.dependencies import get_current_tenant_user, get_tenant_db
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.hierarchy.service import check_permission, get_subtree_user_ids
from app.modules.payment_flow.service import check_org_active, check_feature_access
from app.shared.exceptions import (
    PaymentRequiredError,
    ForbiddenError,
    NotFoundError,
    BadRequestError,
)
from app.modules.call_sync.models import CallLog
from app.modules.autodialer.models import DialerCallLog
from app.modules.autodialer.repository import AutodialerRepository
from app.modules.autodialer.schemas import MobileStatsResponse
from app.modules.call_sync.schemas import (
    CallSyncEventPayload,
    CallSyncResponse,
    BatchCallSyncResponse,
    CallLogItemResponse,
    DirectUploadUrlRequest,
    DirectUploadUrlResponse,
    DirectUploadCompleteRequest,
    DirectUploadCompleteResponse,
    ManualCallOutcomeRequest,
    ManualCallOutcomeResponse,

    CallSyncScheduleSettingsResponse,
    CallSyncScheduleSettingsUpdateRequest,
    BatchRecordingUploadResult,

)
from app.modules.call_sync.service import sync_call, sync_call_batch, get_or_create_schedule_settings, update_schedule_settings
from app.shared.storage.azure_storage import storage_service
from app.modules.call_sync.tracking_service import responded_anytime_expr
from app.modules.call_sync.tracking_router import router as tracking_router

logger = logging.getLogger("leadlens.call_sync")
router = APIRouter(tags=["Mobile Call Sync"])
router.include_router(tracking_router)

MAX_RECORDING_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB limit


@router.post(
    "/mobile/call-logs/sync",
    response_model=Union[CallSyncResponse, List[CallSyncResponse]],
    response_model_exclude_none=True,
    status_code=status.HTTP_200_OK,
    summary="Sync finished call logs (single or multiple array) from LeadLens client"
)
@router.post(
    "/api/v1/call-logs/sync",
    response_model=Union[CallSyncResponse, List[CallSyncResponse]],
    response_model_exclude_none=True,
    status_code=status.HTTP_200_OK,
    summary="Sync finished call logs (single or multiple array) from LeadLens client (alias)"
)
async def sync_call_logs_route(
    payload: Union[CallSyncEventPayload, List[CallSyncEventPayload]],
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    token_payload: dict = Depends(require_full_access_token),
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Syncs finished call records from the authenticated mobile client.
    Requires valid JWT token and isolated tenant DB session.
    """
    tenant_id = int(token_payload["tenant_id"])
    if isinstance(payload, list):
        return await sync_call_batch(
            tenant_db=tenant_db,
            master_db=master_db,
            current_user=current_user,
            tenant_id=tenant_id,
            events=payload,
        )
    else:
        return await sync_call(
            tenant_db=tenant_db,
            master_db=master_db,
            current_user=current_user,
            tenant_id=tenant_id,
            event_payload=payload,
        )


@router.post(
    "/call_sync/upload",
    status_code=status.HTTP_201_CREATED,
    summary="Upload call recording file from LeadLens extension app",
)
async def upload_call_recording_sync(
    file: UploadFile = File(...),
    system_call_id: str = Form(...),
    recording_id: Optional[str] = Form(None),
    phone_number: Optional[str] = Form(None),
    call_type: Optional[str] = Form(None),
    call_date_time: Optional[str] = Form(None),
    duration: Optional[str] = Form(None),
    call_log_id: Optional[int] = Form(None),
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Receives call audio recording uploaded by LeadLens Extension companion app.
    Optimized for high concurrency:
    1. Validates content-type immediately.
    2. Enforces subscription active, permission, plan feature.
    3. Verifies call_logs existence BEFORE reading full audio file.
    4. Releases active DB locks before uploading to cloud storage.
    5. Performs non-blocking async upload.
    6. Uses atomic single-query update on CallLog and DialerCallLog.
    """
    content_type = file.content_type or ""
    if not content_type.startswith("audio/"):
        raise BadRequestError("Invalid file type. Only audio recordings are permitted.", code="INVALID_CONTENT_TYPE")

    tenant_id = int(token_payload.get("tenant_id") or current_user.org_id)
    if not await check_org_active(master_db, tenant_id):
        raise PaymentRequiredError("Organization subscription is not active", code="SUBSCRIPTION_INACTIVE")

    perm_scope = await check_permission(tenant_db, current_user, "upload_recordings")
    if perm_scope is None:
        raise ForbiddenError("You do not have permission to upload call recordings", code="PERMISSION_DENIED")

    has_feat = await check_feature_access(tenant_db, master_db, current_user, "call_recording")
    if not has_feat:
        raise PaymentRequiredError("Call recording is not included in your current plan", code="FEATURE_NOT_IN_PLAN")

    # Strict match: Check call log ownership BEFORE reading file bytes into memory
    res_log = await tenant_db.execute(
        select(CallLog.id).where(
            CallLog.system_call_id == system_call_id,
            CallLog.user_id == current_user.id,
        )
    )
    found_log_id = res_log.scalar_one_or_none()
    if not found_log_id:
        raise NotFoundError("Call log not found", code="CALL_LOG_NOT_FOUND")

    # Release transactions so connections return to idle pool while network upload executes
    await master_db.commit()
    await tenant_db.commit()

    content = await file.read()
    if len(content) > MAX_RECORDING_SIZE_BYTES:
        raise BadRequestError("Recording file exceeds maximum size limit (50MB).", code="VALIDATION_ERROR")

    org_prefix = token_payload.get("org_code") or f"tenant_{tenant_id}"
    original_ext = os.path.splitext(file.filename or "")[1] or ".m4a"
    filename = f"{system_call_id}{original_ext}"
    folder = f"{org_prefix}/call-recording"

    try:
        recording_url, is_cloud = await storage_service.upload_audio(
            filename=filename,
            content=content,
            content_type=content_type,
            folder=folder,
        )
    except Exception as e:
        logger.error(f"Failed to upload call recording {filename} to storage: {e}", exc_info=True)
        raise BadRequestError(f"Failed to upload call recording to storage: {str(e)}", code="STORAGE_ERROR")

    # Fast targeted updates
    await tenant_db.execute(
        update(CallLog)
        .where(CallLog.id == found_log_id)
        .values(recording_url=recording_url)
    )
    await tenant_db.execute(
        update(DialerCallLog)
        .where(DialerCallLog.system_call_id == system_call_id)
        .values(recording_url=recording_url)
    )
    await tenant_db.commit()

    return {
        "status": "success",
        "message": "Call recording uploaded successfully",
        "name": recording_id,
        "file_url": recording_url,
        "linked_to": "call_log",
    }




@router.post(
    "/mobile/call-recordings/batch-upload",
    response_model=List[BatchRecordingUploadResult],
    response_model_exclude_none=True,
    status_code=status.HTTP_200_OK,
    summary="Upload up to 5 call recordings in a single batch request",
)
@router.post(
    "/api/v1/call-recordings/batch-upload",
    response_model=List[BatchRecordingUploadResult],
    response_model_exclude_none=True,
    status_code=status.HTTP_200_OK,
    summary="Upload up to 5 call recordings in a single batch request (alias)",
)
@router.post(
    "/call_sync/batch-upload",
    response_model=List[BatchRecordingUploadResult],
    response_model_exclude_none=True,
    status_code=status.HTTP_200_OK,
    summary="Upload up to 5 call recordings in a single batch request (alias)",
)
async def upload_call_recordings_batch(
    files: List[UploadFile] = File(...),
    system_call_ids: List[str] = Form(...),
    durations: Optional[List[int]] = Form(None),
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Receives up to 5 call audio recordings in a single batch upload from the mobile app.
    Validates each recording individually and returns a list of upload results per system_call_id.
    """
    import json
    parsed_ids: List[str] = []
    for sid in system_call_ids:
        sid_str = str(sid).strip()
        if sid_str.startswith("[") and sid_str.endswith("]"):
            try:
                parsed_ids.extend([str(x).strip() for x in json.loads(sid_str)])
                continue
            except Exception:
                pass
        if "," in sid_str:
            parsed_ids.extend([x.strip() for x in sid_str.split(",") if x.strip()])
        else:
            parsed_ids.append(sid_str)

    if not files:
        raise BadRequestError("No recording files provided", code="NO_FILES_PROVIDED")

    if len(files) > 5:
        raise BadRequestError("Maximum 5 recordings can be uploaded at a time", code="BATCH_SIZE_EXCEEDED")

    if len(files) != len(parsed_ids):
        raise BadRequestError(
            f"Number of files ({len(files)}) must match number of system_call_ids ({len(parsed_ids)})",
            code="PARAMETER_COUNT_MISMATCH"
        )

    tenant_id = int(token_payload.get("tenant_id") or current_user.org_id)
    if not await check_org_active(master_db, tenant_id):
        raise PaymentRequiredError("Organization subscription is not active", code="SUBSCRIPTION_INACTIVE")

    perm_scope = await check_permission(tenant_db, current_user, "upload_recordings")
    if perm_scope is None:
        raise ForbiddenError("You do not have permission to upload call recordings", code="PERMISSION_DENIED")

    has_feat = await check_feature_access(tenant_db, master_db, current_user, "call_recording")
    if not has_feat:
        raise PaymentRequiredError("Call recording is not included in your current plan", code="FEATURE_NOT_IN_PLAN")

    res_logs = await tenant_db.execute(
        select(CallLog).where(
            CallLog.system_call_id.in_(parsed_ids),
            CallLog.user_id == current_user.id,
        )
    )
    call_logs_map = {log.system_call_id: log for log in res_logs.scalars().all()}

    parsed_durations: List[Optional[int]] = []
    if durations:
        for dur in durations:
            try:
                parsed_durations.append(int(dur))
            except (ValueError, TypeError):
                parsed_durations.append(None)
    while len(parsed_durations) < len(files):
        parsed_durations.append(None)

    org_prefix = token_payload.get("org_code") or f"tenant_{tenant_id}"
    folder = f"{org_prefix}/call-recording"
    results: List[BatchRecordingUploadResult] = []

    for idx, (file, sys_call_id) in enumerate(zip(files, parsed_ids)):
        call_log = call_logs_map.get(sys_call_id)
        if not call_log:
            results.append(
                BatchRecordingUploadResult(
                    system_call_id=sys_call_id,
                    status="failed",
                    error="Call log not found or does not belong to current user",
                )
            )
            continue

        content_type = file.content_type or ""
        if not content_type.startswith("audio/"):
            results.append(
                BatchRecordingUploadResult(
                    system_call_id=sys_call_id,
                    status="failed",
                    call_log_id=call_log.id,
                    error="Invalid file type. Only audio recordings are permitted.",
                )
            )
            continue

        try:
            content = await file.read()
            if len(content) > MAX_RECORDING_SIZE_BYTES:
                results.append(
                    BatchRecordingUploadResult(
                        system_call_id=sys_call_id,
                        status="failed",
                        call_log_id=call_log.id,
                        error="File exceeds maximum size limit (50MB)",
                    )
                )
                continue

            original_ext = os.path.splitext(file.filename or "")[1] or ".m4a"
            filename = f"{sys_call_id}{original_ext}"

            recording_url, _ = await storage_service.upload_audio(
                filename=filename,
                content=content,
                content_type=content_type,
                folder=folder,
            )

            call_log.recording_url = recording_url

            file_duration = parsed_durations[idx]
            if file_duration and file_duration > 0 and (call_log.duration_seconds or 0) == 0:
                call_log.duration_seconds = file_duration
                if (call_log.status or "").lower() in ["no_answer", "failed", "dropped", "missed"]:
                    call_log.status = "completed"

            await tenant_db.execute(
                update(DialerCallLog)
                .where(DialerCallLog.system_call_id == sys_call_id)
                .values(recording_url=recording_url)
            )

            results.append(
                BatchRecordingUploadResult(
                    system_call_id=sys_call_id,
                    status="success",
                    file_url=recording_url,
                    call_log_id=call_log.id,
                )
            )
        except Exception as e:
            logger.error(f"Failed to process batch upload for {sys_call_id}: {e}", exc_info=True)
            results.append(
                BatchRecordingUploadResult(
                    system_call_id=sys_call_id,
                    status="failed",
                    call_log_id=call_log.id,
                    error=str(e),
                )
            )

    await tenant_db.commit()
    return results


@router.post(
    "/call_sync/upload-url",
    response_model=DirectUploadUrlResponse,
    status_code=status.HTTP_200_OK,
    summary="Get pre-signed direct upload URL for Azure Blob Storage",
)
async def get_direct_upload_url(
    payload: DirectUploadUrlRequest,
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Provides a short-lived write-only Pre-Signed SAS URL allowing client apps
    to upload call audio recordings directly to Azure Blob Storage without routing
    heavy audio files through the application server.
    """
    tenant_id = int(token_payload.get("tenant_id") or current_user.org_id)
    if not await check_org_active(master_db, tenant_id):
        raise PaymentRequiredError("Organization subscription is not active", code="SUBSCRIPTION_INACTIVE")

    perm_scope = await check_permission(tenant_db, current_user, "upload_recordings")
    if perm_scope is None:
        raise ForbiddenError("You do not have permission to upload call recordings", code="PERMISSION_DENIED")

    has_feat = await check_feature_access(tenant_db, master_db, current_user, "call_recording")
    if not has_feat:
        raise PaymentRequiredError("Call recording is not included in your current plan", code="FEATURE_NOT_IN_PLAN")

    res_log = await tenant_db.execute(
        select(CallLog.id).where(
            CallLog.system_call_id == payload.system_call_id,
            CallLog.user_id == current_user.id,
        )
    )
    if not res_log.scalar_one_or_none():
        raise NotFoundError("Call log not found", code="CALL_LOG_NOT_FOUND")

    org_prefix = token_payload.get("org_code") or f"tenant_{tenant_id}"
    original_ext = os.path.splitext(payload.filename or "")[1] or ".m4a"
    filename = f"{payload.system_call_id}{original_ext}"
    folder = f"{org_prefix}/call-recording"

    upload_url, file_url = storage_service.generate_upload_sas_url(
        folder=folder,
        filename=filename,
        expires_in=900,
    )

    return DirectUploadUrlResponse(
        status="success",
        upload_url=upload_url,
        file_url=file_url,
        system_call_id=payload.system_call_id,
    )


@router.post(
    "/call_sync/upload-complete",
    response_model=DirectUploadCompleteResponse,
    status_code=status.HTTP_200_OK,
    summary="Confirm completion of direct-to-blob call recording upload",
)
async def confirm_direct_upload_complete(
    payload: DirectUploadCompleteRequest,
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Called by client app after direct upload to Azure finishes.
    Quickly links the file_url to CallLog and DialerCallLog in 2 milliseconds.
    """
    tenant_id = int(token_payload.get("tenant_id") or current_user.org_id)
    if not await check_org_active(master_db, tenant_id):
        raise PaymentRequiredError("Organization subscription is not active", code="SUBSCRIPTION_INACTIVE")

    perm_scope = await check_permission(tenant_db, current_user, "upload_recordings")
    if perm_scope is None:
        raise ForbiddenError("You do not have permission to upload call recordings", code="PERMISSION_DENIED")

    res_log = await tenant_db.execute(
        select(CallLog.id).where(
            CallLog.system_call_id == payload.system_call_id,
            CallLog.user_id == current_user.id,
        )
    )
    found_log_id = res_log.scalar_one_or_none()
    if not found_log_id:
        raise NotFoundError("Call log not found", code="CALL_LOG_NOT_FOUND")

    await tenant_db.execute(
        update(CallLog)
        .where(CallLog.id == found_log_id)
        .values(recording_url=payload.file_url)
    )
    await tenant_db.execute(
        update(DialerCallLog)
        .where(DialerCallLog.system_call_id == payload.system_call_id)
        .values(recording_url=payload.file_url)
    )
    await tenant_db.commit()

    return DirectUploadCompleteResponse(
        status="success",
        message="Call recording linked successfully",
        system_call_id=payload.system_call_id,
        file_url=payload.file_url,
    )


@router.get(
    "/mobile/call-logs",
    response_model=List[CallLogItemResponse],
    summary="List synced call logs with recording URLs for mobile app and CRM",
)
async def list_call_logs_route(
    phone_number: Optional[str] = Query(None, description="Filter by phone number"),
    user_id: Optional[int] = Query(None, description="Filter by agent user ID"),
    call_source: Optional[str] = Query(None, description="Filter by call source (manual | auto_dialer)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    response_status: Optional[str] = Query(None, pattern="^(responded|unresponded)$", description="Filter missed calls by response status"),
    limit: int = Query(20, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Returns call logs including recording URLs.
    Checks org active and permissions (own, team, all).
    """
    tenant_id = int(token_payload.get("tenant_id") or current_user.org_id)
    if not await check_org_active(master_db, tenant_id):
        raise PaymentRequiredError("Organization subscription is not active", code="SUBSCRIPTION_INACTIVE")

    perm_scope = await check_permission(tenant_db, current_user, "view_call_logs")
    allowed_uids = None
    if perm_scope is None or perm_scope == "own":
        allowed_uids = {current_user.id}
    elif perm_scope == "team":
        subtree_ids = await get_subtree_user_ids(tenant_db, current_user.id)
        allowed_uids = set(subtree_ids)
    elif perm_scope == "all":
        allowed_uids = None

    if user_id is not None:
        if allowed_uids is not None and user_id not in allowed_uids:
            raise ForbiddenError("You do not have permission to view call logs for this user.", code="PERMISSION_DENIED")
        effective_uids = [user_id]
    else:
        effective_uids = list(allowed_uids) if allowed_uids is not None else None

    resp_col = responded_anytime_expr(CallLog).label("is_responded")
    query = select(CallLog, resp_col).order_by(desc(CallLog.call_timestamp))

    if effective_uids is not None:
        query = query.where(CallLog.user_id.in_(effective_uids))

    if phone_number:
        clean = re.sub(r"[^\d+]", "", phone_number)
        suffix = clean[-10:] if len(clean) >= 10 else clean
        query = query.where(CallLog.phone_number.contains(suffix))

    if call_source:
        query = query.where(CallLog.call_source == call_source)

    if campaign_id is not None:
        query = query.where(CallLog.campaign_id == campaign_id)

    if response_status:
        rs = response_status.strip().lower()
        missed_cond = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        if rs == "responded":
            query = query.where(and_(missed_cond, responded_anytime_expr(CallLog)))
        elif rs == "unresponded":
            query = query.where(and_(missed_cond, ~responded_anytime_expr(CallLog)))

    query = query.limit(limit).offset(offset)
    res = await tenant_db.execute(query)
    rows = res.all()
    if not rows:
        return []

    logs = [r[0] for r in rows]

    # Batch resolve colleagues, leads, and campaigns for single user details & mobile view
    from app.modules.hierarchy.models import Designation
    from app.modules.autodialer.models import Lead, Campaign
    from app.shared.phone import normalize_phone_number

    # 1. Resolve colleagues
    user_stmt = (
        select(User.id, User.full_name, User.company_phone, User.personal_phone, User.phone, Designation.title)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .where(or_(User.status == TenantUserStatus.ACTIVE, cast(User.status, String).in_(["ACTIVE", "active"])))
    )
    colleague_users = (await tenant_db.execute(user_stmt)).all()
    colleague_map: dict = {}
    for uid, fn, comp_p, pers_p, leg_p, desig in colleague_users:
        d_title = desig or "Team Member"
        for p in filter(None, [comp_p, leg_p]):
            raw = p.strip()
            norm = normalize_phone_number(raw) or raw
            digits = re.sub(r"\D", "", raw)
            for k in filter(None, [raw, norm, digits[-10:] if len(digits) >= 10 else None]):
                colleague_map.setdefault(k, (fn, d_title, "company"))
        if pers_p:
            raw = pers_p.strip()
            norm = normalize_phone_number(raw) or raw
            digits = re.sub(r"\D", "", raw)
            for k in filter(None, [raw, norm, digits[-10:] if len(digits) >= 10 else None]):
                colleague_map[k] = (fn, d_title, "personal")

    # 2. Resolve leads
    lead_ids = {l.lead_id for l in logs if l.lead_id}
    phone_variants = set()
    for l in logs:
        if l.phone_number:
            raw = l.phone_number.strip()
            norm = normalize_phone_number(raw) or raw
            digits = re.sub(r"\D", "", raw)
            phone_variants.add(raw)
            phone_variants.add(norm)
            if len(digits) >= 10:
                d10 = digits[-10:]
                phone_variants.add(d10)
                phone_variants.add(f"+91{d10}")
                phone_variants.add(f"0{d10}")

    lead_map: dict = {}
    if lead_ids:
        l_res = await tenant_db.execute(
            select(Lead.id, Lead.first_name, Lead.last_name, Lead.phone, Lead.campaign_id, Campaign.name)
            .outerjoin(Campaign, Lead.campaign_id == Campaign.id)
            .where(Lead.id.in_(list(lead_ids)))
        )
        for lid, fn, ln, ph, cmp_id, cmp_name in l_res.all():
            full = f"{(fn or '').strip()} {(ln or '').strip()}".strip()
            val = (full, cmp_id, cmp_name)
            lead_map[f"id_{lid}"] = val
            if ph:
                raw = ph.strip()
                norm = normalize_phone_number(raw) or raw
                digits = re.sub(r"\D", "", raw)
                for k in filter(None, [raw, norm, digits[-10:] if len(digits) >= 10 else None]):
                    lead_map.setdefault(k, val)

    if phone_variants:
        p_res = await tenant_db.execute(
            select(Lead.id, Lead.first_name, Lead.last_name, Lead.phone, Lead.campaign_id, Campaign.name)
            .outerjoin(Campaign, Lead.campaign_id == Campaign.id)
            .where(Lead.phone.in_(list(phone_variants)))
            .order_by(desc(Lead.id))
        )
        for lid, fn, ln, ph, cmp_id, cmp_name in p_res.all():
            full = f"{(fn or '').strip()} {(ln or '').strip()}".strip()
            val = (full, cmp_id, cmp_name)
            if ph:
                raw = ph.strip()
                norm = normalize_phone_number(raw) or raw
                digits = re.sub(r"\D", "", raw)
                for k in filter(None, [raw, norm, digits[-10:] if len(digits) >= 10 else None]):
                    lead_map.setdefault(k, val)

    # 3. Resolve campaigns
    campaign_ids = {l.campaign_id for l in logs if l.campaign_id}
    campaign_map: dict = {}
    if campaign_ids:
        c_res = await tenant_db.execute(select(Campaign.id, Campaign.name).where(Campaign.id.in_(list(campaign_ids))))
        for cid, cname in c_res.all():
            campaign_map[cid] = cname

    result = []
    for log, is_resp in rows:
        item = CallLogItemResponse.model_validate(log)
        is_missed = (log.direction or "").lower() == "incoming" and (log.status or "").lower() == "missed"
        item.responded = bool(is_resp) if is_missed else None

        c_raw = (log.phone_number or "").strip()
        c_norm = normalize_phone_number(c_raw) or c_raw
        c_digits = re.sub(r"\D", "", c_raw)
        c_d10 = c_digits[-10:] if len(c_digits) >= 10 else None

        # Check colleague match
        c_match = colleague_map.get(c_raw) or colleague_map.get(c_norm) or (colleague_map.get(c_d10) if c_d10 else None)
        if c_match:
            item.contact_type = "colleague"
            item.colleague_name = c_match[0]
            item.colleague_designation = c_match[1]
            item.phone_type = c_match[2] if len(c_match) > 2 else "company"
        else:
            # Check lead / campaign match
            l_name = None
            lead_cname = None
            if log.lead_id and f"id_{log.lead_id}" in lead_map:
                l_name, _, lead_cname = lead_map[f"id_{log.lead_id}"]
            elif c_raw:
                l_match = lead_map.get(c_raw) or lead_map.get(c_norm) or (lead_map.get(c_d10) if c_d10 else None)
                if l_match:
                    l_name, _, lead_cname = l_match

            cmp_name = campaign_map.get(log.campaign_id) if log.campaign_id else None
            if not cmp_name and lead_cname:
                cmp_name = lead_cname

            if l_name or cmp_name or log.campaign_id is not None or log.lead_id is not None:
                item.contact_type = "lead"
                item.lead_name = l_name or None
                item.campaign_name = cmp_name or None
            else:
                item.contact_type = "unknown"

        result.append(item)

    return result


@router.get(
    "/mobile/stats/me",
    response_model=MobileStatsResponse,
    summary="Agent personal call statistics for LeadLens App",
)
async def mobile_stats_me_route(
    from_date: Optional[date] = Query(None, alias="from"),
    to_date: Optional[date] = Query(None, alias="to"),
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Caller's own call_logs statistics. Org active required (402).
    """
    tenant_id = int(token_payload.get("tenant_id") or current_user.org_id)
    if not await check_org_active(master_db, tenant_id):
        raise PaymentRequiredError("Organization subscription is not active", code="SUBSCRIPTION_INACTIVE")

    try:
        master_cfg = await AutodialerRepository.get_or_create_master_settings(tenant_db)
        tz = master_cfg.timezone or "Asia/Kolkata"
    except Exception as e:
        logger.warning(f"Failed to fetch master settings in mobile_stats_me_route, defaulting to Asia/Kolkata: {e}")
        tz = "Asia/Kolkata"
    now = org_now(tz)

    if not from_date:
        from_date = now.date()
    if not to_date:
        to_date = now.date()

    if from_date > to_date:
        raise BadRequestError("From date cannot be after to date.", code="VALIDATION_ERROR")
    if (to_date - from_date).days > 31:
        raise BadRequestError("Date range cannot exceed 31 days.", code="VALIDATION_ERROR")

    start_local = datetime.combine(from_date, datetime.min.time(), tzinfo=APP_TZ)
    end_local = datetime.combine(to_date + timedelta(days=1), datetime.min.time(), tzinfo=APP_TZ)
    start_utc = start_local.astimezone(timezone.utc)
    end_utc = end_local.astimezone(timezone.utc)

    stmt = (
        select(
            CallLog.direction,
            CallLog.status,
            CallLog.duration_seconds,
            CallLog.call_source,
            CallLog.call_timestamp,
            responded_anytime_expr(CallLog).label("is_responded"),
        )
        .where(
            CallLog.user_id == current_user.id,
            CallLog.call_timestamp >= start_utc,
            CallLog.call_timestamp < end_utc,
        )
    )
    res = await tenant_db.execute(stmt)
    rows = res.all()

    total_calls = len(rows)
    outgoing = sum(1 for r in rows if (r.direction or "").lower() == "outgoing")
    incoming = sum(1 for r in rows if (r.direction or "").lower() == "incoming")
    answered = sum(1 for r in rows if (r.status or "").lower() == "completed")
    missed = sum(1 for r in rows if (r.status or "").lower() in ["missed", "no_answer"])
    responded_calls = sum(
        1 for r in rows
        if (r.direction or "").lower() == "incoming"
        and (r.status or "").lower() == "missed"
        and bool(r.is_responded)
    )
    unresponded_calls = sum(
        1 for r in rows
        if (r.direction or "").lower() == "incoming"
        and (r.status or "").lower() == "missed"
        and not bool(r.is_responded)
    )
    talk_time_seconds = sum(
        (r.duration_seconds or 0) for r in rows if (r.status or "").lower() in ["completed", "dropped"]
    )
    avg_duration_seconds = round(talk_time_seconds / max(1, total_calls))

    # by_source
    auto_rows = [r for r in rows if (r.call_source or "").lower() == "auto_dialer"]
    manual_rows = [r for r in rows if (r.call_source or "").lower() != "auto_dialer"]

    by_source = {
        "auto_dialer": {
            "calls": len(auto_rows),
            "answered": sum(1 for r in auto_rows if (r.status or "").lower() == "completed"),
            "talk_time_seconds": sum(
                (r.duration_seconds or 0) for r in auto_rows if (r.status or "").lower() in ["completed", "dropped"]
            ),
        },
        "manual": {
            "calls": len(manual_rows),
            "answered": sum(1 for r in manual_rows if (r.status or "").lower() == "completed"),
            "talk_time_seconds": sum(
                (r.duration_seconds or 0) for r in manual_rows if (r.status or "").lower() in ["completed", "dropped"]
            ),
        },
    }

    # by_day
    day_map: Dict[str, Dict[str, Any]] = {}
    curr = from_date
    while curr <= to_date:
        day_map[curr.isoformat()] = {
            "date": curr.isoformat(),
            "total_calls": 0,
            "answered": 0,
            "talk_time_seconds": 0,
        }
        curr += timedelta(days=1)

    for r in rows:
        r_dt = make_org_aware(r.call_timestamp, tz)
        d_key = r_dt.date().isoformat()
        if d_key in day_map:
            day_map[d_key]["total_calls"] += 1
            if (r.status or "").lower() == "completed":
                day_map[d_key]["answered"] += 1
            if (r.status or "").lower() in ["completed", "dropped"]:
                day_map[d_key]["talk_time_seconds"] += (r.duration_seconds or 0)

    by_day = list(day_map.values())
    by_day.sort(key=lambda d: d["date"])

    return {
        "range": {
            "from": from_date.isoformat(),
            "to": to_date.isoformat(),
        },
        "totals": {
            "total_calls": total_calls,
            "outgoing": outgoing,
            "incoming": incoming,
            "answered": answered,
            "missed": missed,
            "responded_calls": responded_calls,
            "unresponded_calls": unresponded_calls,
            "talk_time_seconds": talk_time_seconds,
            "avg_duration_seconds": avg_duration_seconds,
        },
        "by_source": by_source,
        "by_day": by_day,
    }






@router.post(
    "/mobile/call-logs/manual-outcome",
    response_model=ManualCallOutcomeResponse,
    summary="Record manual disposition and outcome for a call or incoming missed call",
)
async def record_manual_call_outcome_route(
    payload: ManualCallOutcomeRequest,
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Saves disposition, category, and notes directly to the call_logs table for calls
    not originating from a predefined autodialer campaign (e.g. unknown incoming missed calls).
    """
    tenant_id = int(token_payload.get("tenant_id") or current_user.org_id)
    if not await check_org_active(master_db, tenant_id):
        raise PaymentRequiredError("Organization subscription is not active", code="SUBSCRIPTION_INACTIVE")

    clean_digits = re.sub(r"[^\d]", "", payload.phone_number)
    suffix10 = clean_digits[-10:] if len(clean_digits) >= 10 else clean_digits

    # 1. Search for an existing recent CallLog for this user and phone number (within 48 hours)
    recent_cutoff = now_ist() - timedelta(hours=48)
    stmt = (
        select(CallLog)
        .where(
            CallLog.user_id == current_user.id,
            CallLog.call_timestamp >= recent_cutoff,
        )
        .order_by(desc(CallLog.call_timestamp))
    )
    res = await tenant_db.execute(stmt)
    logs = res.scalars().all()

    matched_log: Optional[CallLog] = None
    for log in logs:
        l_clean = re.sub(r"[^\d]", "", log.phone_number or "")
        if l_clean.endswith(suffix10) or (suffix10 and suffix10.endswith(l_clean)):
            matched_log = log
            break

    if matched_log:
        matched_log.disposition = payload.disposition
        matched_log.notes = payload.notes
        if payload.call_sub_reason:
            matched_log.not_connected_reason = payload.call_sub_reason
        if payload.call_category == "connected":
            matched_log.status = "completed"
            if payload.duration_seconds > 0:
                matched_log.duration_seconds = payload.duration_seconds
        raw = dict(matched_log.raw_payload or {})
        raw["disposition"] = payload.disposition
        raw["notes"] = payload.notes
        raw["call_category"] = payload.call_category
        raw["call_sub_reason"] = payload.call_sub_reason
        if payload.callback_requested_at:
            raw["callback_requested_at"] = payload.callback_requested_at.isoformat()
        matched_log.raw_payload = raw
        await tenant_db.commit()
        await tenant_db.refresh(matched_log)
        return ManualCallOutcomeResponse(
            success=True,
            message="Call log disposition updated successfully",
            call_log_id=matched_log.id,
            disposition=matched_log.disposition,
            notes=matched_log.notes,
        )

    # 2. If no recent log exists (e.g. extension hasn't synced it yet), create a new CallLog
    system_call_id = f"manual_{uuid.uuid4().hex[:16]}"
    call_status = "completed" if payload.call_category == "connected" else (
        "missed" if payload.call_sub_reason == "missed" else "failed"
    )
    new_log = CallLog(
        user_id=current_user.id,
        system_call_id=system_call_id,
        phone_number=payload.phone_number,
        direction="outgoing",
        status=call_status,
        duration_seconds=payload.duration_seconds,
        call_timestamp=now_ist(),
        call_source=payload.call_source or "manual",
        disposition=payload.disposition,
        notes=payload.notes,
        not_connected_reason=payload.call_sub_reason,
        raw_payload={
            "disposition": payload.disposition,
            "notes": payload.notes,
            "call_category": payload.call_category,
            "call_sub_reason": payload.call_sub_reason,
            "callback_requested_at": payload.callback_requested_at.isoformat() if payload.callback_requested_at else None,
            "manual_entry": True,
        },
    )
    tenant_db.add(new_log)
    await tenant_db.commit()
    await tenant_db.refresh(new_log)
    return ManualCallOutcomeResponse(
        success=True,
        message="Manual call log recorded successfully",
        call_log_id=new_log.id,
        disposition=new_log.disposition,
        notes=new_log.notes,
    )

@router.get(
    "/api/v1/call-sync/schedule-settings",
    response_model=CallSyncScheduleSettingsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get tenant auto-sync working hours and frequency settings",
)
@router.get(
    "/call_sync/schedule-settings",
    response_model=CallSyncScheduleSettingsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get tenant auto-sync working hours and frequency settings (alias)",
)
async def get_call_sync_schedule_settings_route(
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """
    Returns the current organization's call log sync schedule and frequency.
    Available to all authenticated tenant users (Mobile app background scheduler and Admin portal).
    """
    settings_row = await get_or_create_schedule_settings(tenant_db)
    return settings_row


@router.put(
    "/api/v1/call-sync/schedule-settings",
    response_model=CallSyncScheduleSettingsResponse,
    status_code=status.HTTP_200_OK,
    summary="Update tenant auto-sync working hours and frequency settings",
)
@router.put(
    "/call_sync/schedule-settings",
    response_model=CallSyncScheduleSettingsResponse,
    status_code=status.HTTP_200_OK,
    summary="Update tenant auto-sync working hours and frequency settings (alias)",
)
async def update_call_sync_schedule_settings_route(
    payload: CallSyncScheduleSettingsUpdateRequest,
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    """
    Updates the organization's call log sync schedule, active working hours, and interval.
    Restricted to Super Admins and Admins.
    """
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise ForbiddenError("Only organization administrators can update call sync schedule settings")

    updated = await update_schedule_settings(tenant_db, payload)
    return updated

