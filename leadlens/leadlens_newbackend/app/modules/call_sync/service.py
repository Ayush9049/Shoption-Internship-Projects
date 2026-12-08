import logging
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException, status
from app.core.datetime_utils import now_ist, to_ist

from app.modules.payment_flow.service import check_org_active, check_feature_access
from app.modules.hierarchy.service import check_permission
from app.modules.tenant_users.models import User
from app.modules.call_sync.models import CallLog, CallSyncScheduleSettings
from app.modules.call_sync.schemas import (
    CallSyncEventPayload,
    CallSyncResponse,
    BatchCallSyncResponse,
    CallSyncScheduleSettingsResponse,
    CallSyncScheduleSettingsUpdateRequest,
)

from app.shared.phone import normalize_phone_number
from app.shared.exceptions import BadRequestError
from app.modules.autodialer.models import DialerSession

logger = logging.getLogger(__name__)


def resolve_call_status(call_type: str, call_status: str, call_sub_type: str) -> str:
    """
    Translates raw telephony call state combinations into stored status strings.
    Valid stored values: completed, no_answer, missed, dropped, failed.
    """
    mapping = {
        ("outgoing", "Success", "Dialed"): "completed",
        ("outgoing", "UnAnswered", "Dialed"): "no_answer",
        ("outgoing", "UnAnswered", "Missed"): "no_answer",
        ("outgoing", "Success", "Dropped"): "dropped",
        ("incoming", "Success", "Answered"): "completed",
        ("incoming", "UnAnswered", "Missed"): "missed",
        ("incoming", "Success", "Dropped"): "dropped",
    }
    result = mapping.get((call_type, call_status, call_sub_type))
    if result is None:
        logger.warning(
            f"Unmapped call status combination: {call_type}, {call_status}, {call_sub_type}"
        )
        return "failed"
    return result


async def sync_call(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    current_user: User,
    tenant_id: int,
    event_payload: CallSyncEventPayload,
) -> CallSyncResponse:
    """
    Syncs a single finished call event from the LeadLens mobile app into the tenant database.
    """
    # 1. CHECK ORG ACTIVE
    if not await check_org_active(master_db, tenant_id):
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Your organization's subscription isn't active",
        )

    # 2. CHECK PERMISSION
    perm_scope = await check_permission(tenant_db, current_user, "sync_call_logs")
    if perm_scope is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to sync call logs",
        )

    # 3. CHECK FEATURE ACCESS
    has_feature = await check_feature_access(tenant_db, master_db, current_user, "call_sync")
    if not has_feature:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Call sync isn't included in your current plan — contact your admin",
        )

    data = event_payload.data

    call_source = getattr(data, "call_source", None) or "manual"
    campaign_id = getattr(data, "campaign_id", None)
    lead_id = getattr(data, "lead_id", None)
    dialer_session_id = getattr(data, "dialer_session_id", None)
    not_connected_reason = getattr(data, "not_connected_reason", None)
    ring_seconds = getattr(data, "ring_seconds", None)

    # If call_source is auto_dialer, dialer_session_id must exist and belong to the current user
    if call_source == "auto_dialer":
        if dialer_session_id:
            s_stmt = select(DialerSession).where(
                DialerSession.id == dialer_session_id,
                DialerSession.user_id == current_user.id,
            )
            s_res = await tenant_db.execute(s_stmt)
            if not s_res.scalar_one_or_none():
                call_source = "manual"
                dialer_session_id = None
        else:
            call_source = "manual"

    # Resolve call_timestamp and call_time_source
    now = now_ist()
    if getattr(data, "call_timestamp_epoch_ms", None) is not None:
        effective_call_timestamp = to_ist(datetime.fromtimestamp(data.call_timestamp_epoch_ms / 1000.0, tz=timezone.utc))
        call_time_source = "call_log"
    elif data.call_timestamp.tzinfo is not None:
        effective_call_timestamp = to_ist(data.call_timestamp)
        call_time_source = "client_iso"
    else:
        logger.warning("naive_timestamp_received: call_timestamp received without epoch_ms")
        effective_call_timestamp = to_ist(data.call_timestamp)
        call_time_source = "client_naive"

    # Validation: a call_timestamp more than 5 minutes in the future, or more than 2 years in the past, makes that event invalid.
    if effective_call_timestamp > now + timedelta(minutes=5) or effective_call_timestamp < now - timedelta(days=730):
        raise BadRequestError(
            "call_timestamp is invalid (cannot be more than 5 minutes in the future or more than 2 years in the past)",
            code="VALIDATION_ERROR",
        )

    # 4. DEDUPLICATE & CORRECTION
    stmt_dedup = select(CallLog).where(CallLog.system_call_id == data.system_call_id)
    res_dedup = await tenant_db.execute(stmt_dedup)
    existing_log = res_dedup.scalar_one_or_none()
    if existing_log:
        # Correction rule: if an event arrives with an existing system_call_id and call_timestamp_epoch_ms,
        # for the SAME user, and the stored call_time_source is not call_log, update call_timestamp and set
        # call_time_source = call_log. Return already_existed true and a new field corrected true.
        # Never change any other field this way.
        if (
            existing_log.user_id == current_user.id
            and getattr(data, "call_timestamp_epoch_ms", None) is not None
            and getattr(existing_log, "call_time_source", None) != "call_log"
        ):
            existing_log.call_timestamp = effective_call_timestamp
            existing_log.call_time_source = "call_log"
            await tenant_db.commit()
            return CallSyncResponse(
                synced=False,
                already_existed=True,
                corrected=True,
                system_call_id=data.system_call_id,
                call_log_id=existing_log.id,
            )

        updated = False
        duration_corrected = False
        if (existing_log.duration_seconds or 0) == 0 and (data.duration_seconds or 0) > 0:
            existing_log.duration_seconds = data.duration_seconds
            if (existing_log.status or "").lower() in ["no_answer", "failed", "dropped", "missed"]:
                existing_log.status = "completed"
            updated = True
            duration_corrected = True

        if existing_log.campaign_id is None and campaign_id is not None:
            existing_log.campaign_id = campaign_id
            updated = True
        if existing_log.lead_id is None and lead_id is not None:
            existing_log.lead_id = lead_id
            updated = True
        if existing_log.dialer_session_id is None and dialer_session_id is not None:
            existing_log.dialer_session_id = dialer_session_id
            updated = True
        if (existing_log.call_source is None or existing_log.call_source == "manual") and call_source == "auto_dialer":
            existing_log.call_source = "auto_dialer"
            updated = True
        if existing_log.not_connected_reason is None and not_connected_reason is not None:
            existing_log.not_connected_reason = not_connected_reason
            updated = True
        if existing_log.ring_seconds is None and ring_seconds is not None:
            existing_log.ring_seconds = ring_seconds
            updated = True
        if updated:
            await tenant_db.commit()

        return CallSyncResponse(
            synced=duration_corrected,
            already_existed=True,
            corrected=duration_corrected,
            system_call_id=data.system_call_id,
            call_log_id=existing_log.id,
        )

    # 5. TRANSLATE STATUS
    translated_status = resolve_call_status(
        data.call_type,
        data.call_status,
        data.call_sub_type,
    )

    # SECURITY CRITICAL REQUIREMENT: user_id MUST come ONLY from the authenticated JWT (current_user.id).
    user_id = current_user.id

    norm_phone = normalize_phone_number(data.phone_number) or data.phone_number
    raw_payload_dict = {
        "call_status": data.call_status,
        "call_sub_type": data.call_sub_type,
        "raw_phone_number": data.phone_number,
        "event_timestamp": to_ist(event_payload.event_timestamp).isoformat(),
    }

    # 6. INSERT into call_logs
    new_log = CallLog(
        user_id=user_id,
        system_call_id=data.system_call_id,
        phone_number=norm_phone,
        direction=data.call_type.lower(),
        status=translated_status,
        duration_seconds=data.duration_seconds,
        call_timestamp=effective_call_timestamp,
        call_time_source=call_time_source,
        raw_payload=raw_payload_dict,
        call_source=call_source,
        campaign_id=campaign_id,
        lead_id=lead_id,
        dialer_session_id=dialer_session_id,
        not_connected_reason=not_connected_reason,
        ring_seconds=ring_seconds,
        synced_at=now_ist(),
    )
    tenant_db.add(new_log)
    try:
        await tenant_db.flush()
        new_log_id = new_log.id
        await tenant_db.commit()
    except Exception as e:
        from sqlalchemy.exc import IntegrityError
        if isinstance(e, IntegrityError) or "unique" in str(e).lower() or "integrity" in str(e).lower():
            await tenant_db.rollback()
            res_retry = await tenant_db.execute(
                select(CallLog.id).where(CallLog.system_call_id == data.system_call_id)
            )
            existing_id = res_retry.scalar_one_or_none()
            if existing_id:
                logger.info(f"Handled concurrent duplicate sync for system_call_id {data.system_call_id}")
                return CallSyncResponse(
                    synced=False,
                    already_existed=True,
                    corrected=False,
                    system_call_id=data.system_call_id,
                    call_log_id=existing_id,
                )
        raise

    # 7. RETURN RESULT
    return CallSyncResponse(
        synced=True,
        already_existed=False,
        corrected=False,
        system_call_id=data.system_call_id,
        call_log_id=new_log_id,
    )


async def sync_call_batch(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    current_user: User,
    tenant_id: int,
    events: List[CallSyncEventPayload],
) -> List[CallSyncResponse]:
    """
    Syncs a batch of finished call events from the LeadLens mobile app.
    Uses one IN query for existing system_call_ids, a savepoint per event, and a single commit per batch.
    """
    # 1. CHECK ORG ACTIVE
    if not await check_org_active(master_db, tenant_id):
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Your organization's subscription isn't active",
        )

    # 2. CHECK PERMISSION
    perm_scope = await check_permission(tenant_db, current_user, "sync_call_logs")
    if perm_scope is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to sync call logs",
        )

    # 3. CHECK FEATURE ACCESS
    has_feature = await check_feature_access(tenant_db, master_db, current_user, "call_sync")
    if not has_feature:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Call sync isn't included in your current plan — contact your admin",
        )

    if not events:
        return []

    # Batch fetch existing system_call_ids with one IN query
    sys_ids = [e.data.system_call_id for e in events]
    stmt_dedup = select(CallLog).where(CallLog.system_call_id.in_(sys_ids))
    res_dedup = await tenant_db.execute(stmt_dedup)
    existing_map = {log.system_call_id: log for log in res_dedup.scalars().all()}

    # Validate dialer_session_ids in batch
    sess_ids = [
        getattr(e.data, "dialer_session_id", None)
        for e in events
        if getattr(e.data, "call_source", None) == "auto_dialer" and getattr(e.data, "dialer_session_id", None)
    ]
    valid_sessions = set()
    if sess_ids:
        s_stmt = select(DialerSession.id).where(
            DialerSession.id.in_(sess_ids),
            DialerSession.user_id == current_user.id,
        )
        s_res = await tenant_db.execute(s_stmt)
        valid_sessions = set(s_res.scalars().all())

    now = now_ist()
    synced_count = 0
    already_existed_count = 0
    failed_count = 0
    corrected_count = 0
    results: List[CallSyncResponse] = []

    for event in events:
        try:
            async with tenant_db.begin_nested():
                data = event.data

                # 1. Resolve call_timestamp and call_time_source
                if getattr(data, "call_timestamp_epoch_ms", None) is not None:
                    effective_call_timestamp = to_ist(datetime.fromtimestamp(data.call_timestamp_epoch_ms / 1000.0, tz=timezone.utc))
                    call_time_source = "call_log"
                elif data.call_timestamp.tzinfo is not None:
                    effective_call_timestamp = to_ist(data.call_timestamp)
                    call_time_source = "client_iso"
                else:
                    logger.warning("naive_timestamp_received: call_timestamp received without epoch_ms")
                    effective_call_timestamp = to_ist(data.call_timestamp)
                    call_time_source = "client_naive"

                # 2. Validate bounds (>5m future, >2y past)
                if effective_call_timestamp > now + timedelta(minutes=5) or effective_call_timestamp < now - timedelta(days=730):
                    logger.warning(f"Invalid call_timestamp for system_call_id={data.system_call_id}: {effective_call_timestamp}")
                    failed_count += 1
                    results.append(
                        CallSyncResponse(
                            synced=False,
                            already_existed=False,
                            corrected=False,
                            system_call_id=data.system_call_id,
                            call_log_id=None,
                            error="Invalid call_timestamp (cannot be more than 5m future or 2y past)",
                        )
                    )
                    continue

                call_source = getattr(data, "call_source", None) or "manual"
                campaign_id = getattr(data, "campaign_id", None)
                lead_id = getattr(data, "lead_id", None)
                dialer_session_id = getattr(data, "dialer_session_id", None)
                not_connected_reason = getattr(data, "not_connected_reason", None)
                ring_seconds = getattr(data, "ring_seconds", None)

                if call_source == "auto_dialer":
                    if dialer_session_id not in valid_sessions:
                        call_source = "manual"
                        dialer_session_id = None

                existing_log = existing_map.get(data.system_call_id)
                if existing_log:
                    already_existed_count += 1

                    # Correction rule: existing system_call_id and epoch_ms for SAME user where stored source != call_log
                    if (
                        existing_log.user_id == current_user.id
                        and getattr(data, "call_timestamp_epoch_ms", None) is not None
                        and getattr(existing_log, "call_time_source", None) != "call_log"
                    ):
                        existing_log.call_timestamp = effective_call_timestamp
                        existing_log.call_time_source = "call_log"
                        corrected_count += 1
                        results.append(
                            CallSyncResponse(
                                synced=False,
                                already_existed=True,
                                corrected=True,
                                system_call_id=data.system_call_id,
                                call_log_id=existing_log.id,
                            )
                        )
                        continue

                    duration_corrected = False
                    if (existing_log.duration_seconds or 0) == 0 and (data.duration_seconds or 0) > 0:
                        existing_log.duration_seconds = data.duration_seconds
                        if (existing_log.status or "").lower() in ["no_answer", "failed", "dropped", "missed"]:
                            existing_log.status = "completed"
                        duration_corrected = True
                        corrected_count += 1

                    if existing_log.campaign_id is None and campaign_id is not None:
                        existing_log.campaign_id = campaign_id
                    if existing_log.lead_id is None and lead_id is not None:
                        existing_log.lead_id = lead_id
                    if existing_log.dialer_session_id is None and dialer_session_id is not None:
                        existing_log.dialer_session_id = dialer_session_id
                    if (existing_log.call_source is None or existing_log.call_source == "manual") and call_source == "auto_dialer":
                        existing_log.call_source = "auto_dialer"
                    if existing_log.not_connected_reason is None and not_connected_reason is not None:
                        existing_log.not_connected_reason = not_connected_reason
                    if existing_log.ring_seconds is None and ring_seconds is not None:
                        existing_log.ring_seconds = ring_seconds

                    results.append(
                        CallSyncResponse(
                            synced=duration_corrected,
                            already_existed=True,
                            corrected=duration_corrected,
                            system_call_id=data.system_call_id,
                            call_log_id=existing_log.id,
                        )
                    )
                    continue

                translated_status = resolve_call_status(
                    data.call_type,
                    data.call_status,
                    data.call_sub_type,
                )

                norm_phone = normalize_phone_number(data.phone_number) or data.phone_number
                raw_payload_dict = {
                    "call_status": data.call_status,
                    "call_sub_type": data.call_sub_type,
                    "raw_phone_number": data.phone_number,
                    "event_timestamp": to_ist(event.event_timestamp).isoformat(),
                }

                new_log = CallLog(
                    user_id=current_user.id,
                    system_call_id=data.system_call_id,
                    phone_number=norm_phone,
                    direction=data.call_type.lower(),
                    status=translated_status,
                    duration_seconds=data.duration_seconds,
                    call_timestamp=effective_call_timestamp,
                    call_time_source=call_time_source,
                    raw_payload=raw_payload_dict,
                    call_source=call_source,
                    campaign_id=campaign_id,
                    lead_id=lead_id,
                    dialer_session_id=dialer_session_id,
                    not_connected_reason=not_connected_reason,
                    ring_seconds=ring_seconds,
                    synced_at=now_ist(),
                )
                tenant_db.add(new_log)
                await tenant_db.flush()
                existing_map[data.system_call_id] = new_log

                synced_count += 1
                results.append(
                    CallSyncResponse(
                        synced=True,
                        already_existed=False,
                        corrected=False,
                        system_call_id=data.system_call_id,
                        call_log_id=new_log.id,
                    )
                )
        except Exception as e:
            from sqlalchemy.exc import IntegrityError
            if isinstance(e, IntegrityError) or "unique" in str(e).lower() or "integrity" in str(e).lower():
                try:
                    res_col = await tenant_db.execute(
                        select(CallLog.id).where(CallLog.system_call_id == event.data.system_call_id)
                    )
                    existing_col_id = res_col.scalar_one_or_none()
                    if existing_col_id:
                        already_existed_count += 1
                        results.append(
                            CallSyncResponse(
                                synced=False,
                                already_existed=True,
                                corrected=False,
                                system_call_id=event.data.system_call_id,
                                call_log_id=existing_col_id,
                            )
                        )
                        continue
                except Exception:
                    pass
            logger.error(f"Failed to sync event {getattr(getattr(event, 'data', None), 'system_call_id', 'unknown')}: {str(e)}")
            failed_count += 1
            results.append(
                CallSyncResponse(
                    synced=False,
                    already_existed=False,
                    corrected=False,
                    system_call_id=getattr(getattr(event, "data", None), "system_call_id", None),
                    call_log_id=None,
                    error=str(e),
                )
            )

    # One commit per batch
    await tenant_db.commit()
    logger.info(f"Batch call sync completed: {synced_count} synced, {already_existed_count} existing, {failed_count} failed, {corrected_count} corrected")

    return results



async def get_or_create_schedule_settings(tenant_db: AsyncSession) -> CallSyncScheduleSettings:
    """
    Retrieves the tenant's call sync schedule settings.
    If none exists or table was newly created, initializes a default record.
    """
    from app.core.database import TenantBase
    bind = tenant_db.bind
    if bind:
        try:
            async with bind.begin() as conn:
                await conn.run_sync(TenantBase.metadata.create_all)
        except Exception as e:
            logger.debug(f"TenantBase.metadata.create_all check completed/skipped: {e}")

    stmt = select(CallSyncScheduleSettings).order_by(CallSyncScheduleSettings.id.asc()).limit(1)
    res = await tenant_db.execute(stmt)
    settings_row = res.scalar_one_or_none()
    if not settings_row:
        settings_row = CallSyncScheduleSettings(
            is_auto_sync_enabled=True,
            start_time="09:30",
            end_time="19:00",
            interval_minutes=15,
            working_days=["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
            created_at=now_ist(),
            updated_at=now_ist(),
        )
        tenant_db.add(settings_row)
        await tenant_db.commit()
        await tenant_db.refresh(settings_row)
    return settings_row


async def update_schedule_settings(
    tenant_db: AsyncSession,
    payload: CallSyncScheduleSettingsUpdateRequest,
) -> CallSyncScheduleSettings:
    """
    Updates the tenant's call sync schedule settings.
    """
    import re
    settings_row = await get_or_create_schedule_settings(tenant_db)

    time_regex = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")
    if payload.start_time is not None:
        val = payload.start_time.strip()
        if not time_regex.match(val):
            raise BadRequestError("start_time must be in HH:MM 24-hour format (e.g. '09:30')")
        settings_row.start_time = val

    if payload.end_time is not None:
        val = payload.end_time.strip()
        if not time_regex.match(val):
            raise BadRequestError("end_time must be in HH:MM 24-hour format (e.g. '19:00')")
        settings_row.end_time = val

    if payload.interval_minutes is not None:
        if payload.interval_minutes < 1 or payload.interval_minutes > 1440:
            raise BadRequestError("interval_minutes must be between 1 and 1440 minutes")
        settings_row.interval_minutes = payload.interval_minutes

    if payload.is_auto_sync_enabled is not None:
        settings_row.is_auto_sync_enabled = payload.is_auto_sync_enabled

    if payload.working_days is not None:
        settings_row.working_days = payload.working_days

    settings_row.updated_at = now_ist()
    await tenant_db.commit()
    await tenant_db.refresh(settings_row)
    return settings_row
