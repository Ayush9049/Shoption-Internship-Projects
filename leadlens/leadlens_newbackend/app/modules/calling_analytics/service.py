import asyncio
import io
import csv
import re
import time
import uuid
import hashlib
from datetime import datetime, date, timedelta, timezone
from typing import Optional, List, Dict, Any, Set, Tuple, Union, AsyncGenerator
from urllib.parse import urlparse

import jwt
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_, func, case, desc, asc, literal, cast, String
from sqlalchemy.orm import aliased, joinedload

from app.core.config import settings
from app.core.datetime_utils import now_ist, to_ist, APP_TZ
from app.shared.phone import normalize_phone_number
from app.shared.storage.azure_storage import storage_service
from app.shared.exceptions import (
    NotFoundError,
    ForbiddenError,
    RateLimitError,
    BadRequestError,
)

from app.modules.tenant_users.models import User, TenantUserStatus
from app.modules.hierarchy.models import Designation
from app.modules.call_sync.models import CallLog, AuditLog
from app.modules.autodialer.models import Lead, Campaign, DialerCallLog, CallDisposition
from app.modules.call_sync.tracking_service import (
    responded_anytime_expr,
    export_rate_limiter,
    ExportRateLimiter,
    neutralize_cell,
)
from app.modules.master_settings.service import get_plans_cached, plan_has_feature
from app.modules.payment_flow.service import org_has_feature

from app.modules.calling_analytics.outcomes import (
    derive_outcome,
    compute_delta_pct,
    resolve_calling_range,
    DISPOSITION_LABELS,
    RESULT_LABELS,
)
from app.modules.calling_analytics.schemas import (
    CampaignFilterOption,
    EmployeeFilterOption,
    KeyLabelOption,
    CallLogFiltersResponse,
    CallingRangeInfo,
    SummaryTotals,
    SummaryDeltas,
    CallLogSummary,
    CallLogCampaignBrief,
    CallLogLeadBrief,
    CallLogEmployeeBrief,
    CallLogColleagueBrief,
    OutcomeInfo,
    CallLogItem,
    CallLogCapabilities,
    CallLogsPageResponse,
    RecordingLinkItem,
    RecordingSkippedItem,
    BulkRecordingLinksResponse,
    AnalysisTicketResponse,
)


# Dedicated rate limiters (10 per minute per user)
recordings_rate_limiter = ExportRateLimiter(max_requests=10, window_seconds=60)
analysis_rate_limiter = ExportRateLimiter(max_requests=10, window_seconds=60)


# ==============================================================================
# HELPER LOOKUPS (N+1 Prevention for Leads and DialerCallLog)
# ==============================================================================

async def batch_resolve_leads(
    db: AsyncSession,
    lead_ids: Set[int],
    phone_numbers: Set[str],
) -> Dict[str, Tuple[Optional[int], str, Optional[int], Optional[str]]]:
    """
    Resolves leads using at most two grouped queries:
    1. By lead_id (where call_logs.lead_id is present)
    2. By normalized phone (for calls where lead_id is missing, taking newest lead per phone)
    Returns:
      key -> (lead_id, full_name, campaign_id, campaign_name)
      where key can be str(lead_id) or normalized phone / raw phone / 10-digit suffix.
    """
    lead_map: Dict[str, Tuple[Optional[int], str, Optional[int], Optional[str]]] = {}

    # 1. Look up by lead_ids
    clean_lead_ids = [lid for lid in lead_ids if lid is not None]
    if clean_lead_ids:
        stmt = (
            select(
                Lead.id,
                Lead.first_name,
                Lead.last_name,
                Lead.phone,
                Lead.campaign_id,
                Campaign.name,
            )
            .outerjoin(Campaign, Lead.campaign_id == Campaign.id)
            .where(Lead.id.in_(clean_lead_ids))
        )
        res = await db.execute(stmt)
        for lid, fn, ln, ph, cmp_id, cmp_name in res.all():
            full = f"{(fn or '').strip()} {(ln or '').strip()}".strip()
            val = (lid, full, cmp_id, cmp_name)
            lead_map[f"id_{lid}"] = val
            if ph:
                raw = ph.strip()
                norm_p = normalize_phone_number(raw) or raw
                digits = re.sub(r"\D", "", raw)
                for k in filter(None, [raw, norm_p, digits[-10:] if len(digits) >= 10 else None]):
                    lead_map.setdefault(k, val)

    # 2. Look up by missing phone numbers (matching raw, normalized, and 10-digit suffix)
    if phone_numbers:
        phone_variants: Set[str] = set()
        for p in phone_numbers:
            if not p:
                continue
            raw = p.strip()
            norm = normalize_phone_number(raw) or raw
            digits = re.sub(r"\D", "", raw)
            phone_variants.add(raw)
            phone_variants.add(norm)
            if len(digits) >= 10:
                d10 = digits[-10:]
                phone_variants.add(d10)
                phone_variants.add(f"+91{d10}")
                phone_variants.add(f"91{d10}")
                phone_variants.add(f"0{d10}")

        if phone_variants:
            stmt = (
                select(
                    Lead.id,
                    Lead.phone,
                    Lead.first_name,
                    Lead.last_name,
                    Lead.campaign_id,
                    Campaign.name,
                )
                .outerjoin(Campaign, Lead.campaign_id == Campaign.id)
                .where(Lead.phone.in_(list(phone_variants)))
                .order_by(desc(Lead.id))
            )
            res = await db.execute(stmt)
            for lid, l_phone, fn, ln, cmp_id, cmp_name in res.all():
                full = f"{(fn or '').strip()} {(ln or '').strip()}".strip()
                if not l_phone:
                    continue
                lp_raw = l_phone.strip()
                lp_norm = normalize_phone_number(lp_raw) or lp_raw
                lp_digits = re.sub(r"\D", "", lp_raw)
                val = (lid, full, cmp_id, cmp_name)
                for k in filter(None, [lp_raw, lp_norm, lp_digits[-10:] if len(lp_digits) >= 10 else None]):
                    lead_map.setdefault(k, val)

    return lead_map


async def batch_resolve_dialer_logs(
    db: AsyncSession, system_call_ids: Set[str]
) -> Dict[str, Tuple[Optional[str], Optional[str], bool]]:
    """
    Performs ONE query on DialerCallLog by system_call_ids.
    Returns:
      system_call_id -> (notes, disposition, disposition_pending)
    """
    clean_ids = [sid for sid in system_call_ids if sid]
    if not clean_ids:
        return {}

    stmt = (
        select(
            DialerCallLog.system_call_id,
            DialerCallLog.notes,
            DialerCallLog.disposition,
            DialerCallLog.disposition_pending,
        )
        .where(DialerCallLog.system_call_id.in_(clean_ids))
        .order_by(desc(DialerCallLog.id))
    )
    res = await db.execute(stmt)
    dialer_map: Dict[str, Tuple[Optional[str], Optional[str], bool]] = {}
    for sid, notes, disp, pending in res.all():
        if sid and sid not in dialer_map:
            dialer_map[sid] = (notes, disp, bool(pending))

    return dialer_map


async def batch_resolve_colleagues(
    db: AsyncSession, phone_numbers: Set[str]
) -> Dict[str, CallLogColleagueBrief]:
    """
    Performs ONE query on User (outer-joined with Designation) to match phone numbers
    against colleagues' company_phone, personal_phone, and legacy phone.
    Returns:
      matched_phone_key -> CallLogColleagueBrief
    """
    clean_phones = [p for p in phone_numbers if p and p.strip()]
    if not clean_phones:
        return {}

    stmt = (
        select(
            User.id,
            User.full_name,
            User.company_phone,
            User.personal_phone,
            User.phone,
            Designation.title,
        )
        .outerjoin(Designation, User.designation_id == Designation.id)
        .where(or_(User.status == TenantUserStatus.ACTIVE, cast(User.status, String).in_(["ACTIVE", "active"])))
    )
    res = await db.execute(stmt)
    users = res.all()

    colleague_map: Dict[str, CallLogColleagueBrief] = {}

    for uid, full_name, comp_p, pers_p, leg_p, desig_title in users:
        desig = desig_title or "Team Member"

        # 1. Company Phone
        if comp_p:
            c_raw = comp_p.strip()
            c_norm = normalize_phone_number(c_raw) or c_raw
            c_digits = re.sub(r"\D", "", c_raw)
            c_brief = CallLogColleagueBrief(
                id=uid,
                full_name=full_name,
                designation_title=desig,
                phone_type="company",
            )
            for k in filter(None, [c_raw, c_norm, c_digits[-10:] if len(c_digits) >= 10 else None]):
                colleague_map.setdefault(k, c_brief)

        # 2. Personal Phone
        if pers_p:
            p_raw = pers_p.strip()
            p_norm = normalize_phone_number(p_raw) or p_raw
            p_digits = re.sub(r"\D", "", p_raw)
            p_brief = CallLogColleagueBrief(
                id=uid,
                full_name=full_name,
                designation_title=desig,
                phone_type="personal",
            )
            for k in filter(None, [p_raw, p_norm, p_digits[-10:] if len(p_digits) >= 10 else None]):
                colleague_map.setdefault(k, p_brief)

        # 3. Legacy Phone (fallback)
        if leg_p:
            l_raw = leg_p.strip()
            l_norm = normalize_phone_number(l_raw) or l_raw
            l_digits = re.sub(r"\D", "", l_raw)
            l_brief = CallLogColleagueBrief(
                id=uid,
                full_name=full_name,
                designation_title=desig,
                phone_type="company",
            )
            for k in filter(None, [l_raw, l_norm, l_digits[-10:] if len(l_digits) >= 10 else None]):
                colleague_map.setdefault(k, l_brief)

    return colleague_map


# ==============================================================================
# ROUTE 1: GET /admin/call-logs/filters
# ==============================================================================

async def get_call_log_filters(
    db: AsyncSession,
    allowed_user_ids: Optional[List[int]],
) -> CallLogFiltersResponse:
    """
    Returns available filter options:
    - Campaigns: not deleted, newest first
    - Employees: active users inside the scope, by name, at most 1000
    - Result options: completed, dropped, missed, no_answer, failed
    - Disposition options: from CallDisposition enum
    """
    # 1. Campaigns (not deleted, newest first)
    c_stmt = (
        select(Campaign.id, Campaign.name)
        .where(Campaign.deleted_at.is_(None))
        .order_by(desc(Campaign.id))
    )
    c_res = await db.execute(c_stmt)
    campaigns = [
        CampaignFilterOption(id=row[0], name=row[1]) for row in c_res.all()
    ]

    # 2. Employees (active users inside the scope, by name, limit 1000)
    e_stmt = (
        select(User.id, User.full_name, Designation.title)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .where(or_(User.status == TenantUserStatus.ACTIVE, cast(User.status, String).in_(["ACTIVE", "active"])))
    )
    if allowed_user_ids is not None:
        if len(allowed_user_ids) == 0:
            e_stmt = e_stmt.where(literal(False))
        else:
            e_stmt = e_stmt.where(User.id.in_(allowed_user_ids))

    e_stmt = e_stmt.order_by(User.full_name.asc(), User.id.asc()).limit(1000)
    e_res = await db.execute(e_stmt)
    employees = [
        EmployeeFilterOption(id=row[0], full_name=row[1], designation_title=row[2])
        for row in e_res.all()
    ]

    # 3. Result options
    result_options = [
        KeyLabelOption(key=k, label=v) for k, v in RESULT_LABELS.items()
    ]

    # 4. Disposition options
    disposition_options = [
        KeyLabelOption(key=k, label=v) for k, v in DISPOSITION_LABELS.items()
    ]

    return CallLogFiltersResponse(
        campaigns=campaigns,
        employees=employees,
        result_options=result_options,
        disposition_options=disposition_options,
    )


# ==============================================================================
# ROUTE 2: GET /admin/call-logs
# ==============================================================================

async def get_call_logs_page(
    db: AsyncSession,
    master_db: AsyncSession,
    current_user: User,
    allowed_user_ids: Optional[List[int]],
    org_id: int,
    preset: str = "7d",
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    search: Optional[str] = None,
    campaign_id: Optional[int] = None,
    employee_id: Optional[int] = None,
    status: Optional[str] = None,
    disposition: Optional[str] = None,
    sort: str = "call_timestamp",
    order: str = "desc",
    page: int = 1,
    page_size: int = 25,
    include_summary: bool = True,
    call_id: Optional[int] = None,
    response_status: Optional[str] = None,
) -> CallLogsPageResponse:
    """
    Returns paginated call logs with optional summary badge stats and capabilities.
    """
    # 0. Resolve user capabilities
    from app.modules.hierarchy.service import check_permission
    play_scope = await check_permission(db, current_user, "play_recordings")
    has_rec_feat = await org_has_feature(master_db, db, org_id, "call_recording")
    can_play = bool(play_scope is not None and has_rec_feat)

    has_sent_feat = await org_has_feature(master_db, db, org_id, "sentiment_analysis")
    can_analyze = bool(can_play and has_sent_feat)

    export_scope = await check_permission(db, current_user, "export_reports")
    can_export = bool(export_scope is not None)

    caps = CallLogCapabilities(
        can_play_recordings=can_play,
        can_analyze=can_analyze,
        can_export=can_export,
    )

    # 1. SPECIAL CASE: call_id is passed
    if call_id is not None:
        single_stmt = (
            select(CallLog, Campaign, User, Designation, responded_anytime_expr(CallLog).label("is_responded"))
            .outerjoin(Campaign, CallLog.campaign_id == Campaign.id)
            .join(User, CallLog.user_id == User.id)
            .outerjoin(Designation, User.designation_id == Designation.id)
            .where(CallLog.id == call_id)
        )
        row = (await db.execute(single_stmt)).first()

        # If call does not exist or outside scope -> return empty items list, not 403
        if not row:
            return CallLogsPageResponse(
                range=None,
                summary=None,
                items=[],
                page=1,
                page_size=page_size,
                total_count=0,
                total_pages=0,
                capabilities=caps,
            )

        cl, cmp, usr, dsg, is_resp = row
        if allowed_user_ids is not None and cl.user_id not in allowed_user_ids:
            return CallLogsPageResponse(
                range=None,
                summary=None,
                items=[],
                page=1,
                page_size=page_size,
                total_count=0,
                total_pages=0,
                capabilities=caps,
            )

        # Batch lookups for this single call
        l_ids = {cl.lead_id} if cl.lead_id else set()
        phones = {cl.phone_number} if not cl.lead_id and cl.phone_number else set()
        lead_map = await batch_resolve_leads(db, l_ids, phones)

        sids = {cl.system_call_id} if cl.system_call_id else set()
        dialer_map = await batch_resolve_dialer_logs(db, sids)

        lead_brief = None
        lead_cmp_id = None
        lead_cmp_name = None
        lead_info = None
        if cl.lead_id and f"id_{cl.lead_id}" in lead_map:
            lead_info = lead_map[f"id_{cl.lead_id}"]
        elif cl.phone_number:
            c_raw = cl.phone_number.strip()
            c_norm = normalize_phone_number(c_raw) or c_raw
            c_digits = re.sub(r"\D", "", c_raw)
            lead_info = (
                lead_map.get(c_raw)
                or lead_map.get(c_norm)
                or (lead_map.get(c_digits[-10:]) if len(c_digits) >= 10 else None)
            )

        if lead_info:
            lid, lname, lead_cmp_id, lead_cmp_name = lead_info
            lead_brief = CallLogLeadBrief(id=lid, name=lname)

        cmp_brief = CallLogCampaignBrief(id=cmp.id, name=cmp.name) if cmp else None
        if not cmp_brief and lead_cmp_id and lead_cmp_name:
            cmp_brief = CallLogCampaignBrief(id=lead_cmp_id, name=lead_cmp_name)

        d_notes, d_disp, d_pending = dialer_map.get(cl.system_call_id, (None, None, False))
        raw_p = cl.raw_payload or {}
        final_disp = d_disp or getattr(cl, "disposition", None) or raw_p.get("disposition")
        final_notes = d_notes or getattr(cl, "notes", None) or raw_p.get("notes")
        outcome_dict = derive_outcome(cl.status, final_disp, cl.not_connected_reason)

        # Resolve colleague for single call
        colleague_map = await batch_resolve_colleagues(db, {cl.phone_number} if cl.phone_number else set())
        colleague_brief = None
        if cl.phone_number:
            c_raw = cl.phone_number.strip()
            c_norm = normalize_phone_number(c_raw) or c_raw
            c_digits = re.sub(r"\D", "", c_raw)
            colleague_brief = (
                colleague_map.get(c_raw)
                or colleague_map.get(c_norm)
                or (colleague_map.get(c_digits[-10:]) if len(c_digits) >= 10 else None)
            )
        is_internal = colleague_brief is not None
        if is_internal:
            contact_type = "colleague"
        elif lead_brief is not None or cmp_brief is not None or cl.campaign_id is not None:
            contact_type = "lead"
        else:
            contact_type = "unknown"

        item = CallLogItem(
            id=cl.id,
            system_call_id=cl.system_call_id,
            call_timestamp=cl.call_timestamp,
            employee=CallLogEmployeeBrief(
                id=usr.id,
                full_name=usr.full_name,
                designation_title=dsg.title if dsg else None,
            ),
            phone_number=cl.phone_number,
            lead=lead_brief,
            colleague=colleague_brief,
            is_internal=is_internal,
            contact_type=contact_type,
            campaign=cmp_brief,
            direction=cl.direction or "outgoing",
            status=cl.status,
            duration_seconds=cl.duration_seconds or 0,
            outcome=OutcomeInfo(**outcome_dict),
            disposition=d_disp,
            notes=d_notes,
            disposition_pending=d_pending,
            not_connected_reason=cl.not_connected_reason,
            call_source=cl.call_source or "manual",
            has_recording=bool(cl.recording_url and cl.recording_url.strip()),
            responded=bool(is_resp) if ((cl.direction or "").lower() == "incoming" and (cl.status or "").lower() == "missed") else None,
        )

        return CallLogsPageResponse(
            range=None,
            summary=None,
            items=[item],
            page=1,
            page_size=page_size,
            total_count=1,
            total_pages=1,
            capabilities=caps,
        )

    # 2. Scope validation for employee_id
    if employee_id is not None:
        if allowed_user_ids is not None and employee_id not in allowed_user_ids:
            raise ForbiddenError(
                "Requested employee is outside your permitted access scope",
                code="PERMISSION_DENIED",
            )

    # 3. Resolve Range
    start_utc, end_utc, prev_start_utc, prev_end_utc, range_dict = resolve_calling_range(
        preset=preset,
        from_str=from_str,
        to_str=to_str,
        max_days=92,
    )
    range_info = CallingRangeInfo(**range_dict)

    # 4. Build Query Filters
    conditions = [
        CallLog.call_timestamp >= start_utc,
        CallLog.call_timestamp < end_utc,
    ]

    # Scope & Employee filter
    if employee_id is not None:
        conditions.append(CallLog.user_id == employee_id)
    elif allowed_user_ids is not None:
        if len(allowed_user_ids) == 0:
            conditions.append(literal(False))
        else:
            conditions.append(CallLog.user_id.in_(allowed_user_ids))

    if campaign_id is not None:
        lead_phone_stmt = select(Lead.phone).where(Lead.campaign_id == campaign_id)
        lead_phones = [p for p in (await db.execute(lead_phone_stmt)).scalars().all() if p]
        lead_id_stmt = select(Lead.id).where(Lead.campaign_id == campaign_id)
        lead_ids = [lid for lid in (await db.execute(lead_id_stmt)).scalars().all() if lid]
        cmp_or = [CallLog.campaign_id == campaign_id]
        if lead_ids:
            cmp_or.append(CallLog.lead_id.in_(lead_ids))
        if lead_phones:
            cmp_or.append(CallLog.phone_number.in_(lead_phones))
        conditions.append(or_(*cmp_or))

    if status:
        conditions.append(func.lower(CallLog.status) == status.strip().lower())

    if disposition:
        disp_subq = (
            select(DialerCallLog.system_call_id)
            .where(func.lower(DialerCallLog.disposition) == disposition.strip().lower())
        )
        conditions.append(CallLog.system_call_id.in_(disp_subq))

    if response_status:
        rs_clean = response_status.strip().lower()
        is_missed = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        if rs_clean == "responded":
            conditions.append(and_(is_missed, responded_anytime_expr(CallLog)))
        elif rs_clean == "unresponded":
            conditions.append(and_(is_missed, ~responded_anytime_expr(CallLog)))

    # Search filter (min 3 chars)
    if search:
        s = search.strip()
        if len(s) >= 3:
            or_clauses = [CallLog.phone_number.ilike(f"%{s}%")]

            # Employee name search (within scope)
            u_stmt = select(User.id).where(User.full_name.ilike(f"%{s}%"))
            if employee_id is not None:
                u_stmt = u_stmt.where(User.id == employee_id)
            elif allowed_user_ids is not None:
                u_stmt = u_stmt.where(User.id.in_(allowed_user_ids))

            matching_uids = (await db.execute(u_stmt)).scalars().all()
            if matching_uids:
                or_clauses.append(CallLog.user_id.in_(matching_uids))

            # Lead name search
            lead_stmt = select(Lead.id, Lead.phone).where(
                or_(
                    Lead.first_name.ilike(f"%{s}%"),
                    Lead.last_name.ilike(f"%{s}%"),
                    func.concat(Lead.first_name, " ", func.coalesce(Lead.last_name, "")).ilike(f"%{s}%"),
                )
            )
            lead_rows = (await db.execute(lead_stmt)).all()
            if lead_rows:
                matched_lead_ids = [r[0] for r in lead_rows if r[0]]
                matched_lead_phones = [r[1] for r in lead_rows if r[1]]
                if matched_lead_ids:
                    or_clauses.append(CallLog.lead_id.in_(matched_lead_ids))
                if matched_lead_phones:
                    or_clauses.append(CallLog.phone_number.in_(matched_lead_phones))

            # Colleague name search (when searching for a colleague by name)
            colleague_user_stmt = select(User.company_phone, User.personal_phone, User.phone).where(
                User.full_name.ilike(f"%{s}%")
            )
            colleague_user_rows = (await db.execute(colleague_user_stmt)).all()
            colleague_phones: Set[str] = set()
            for cp, pp, lp in colleague_user_rows:
                for p in (cp, pp, lp):
                    if p and p.strip():
                        colleague_phones.add(p.strip())
                        norm = normalize_phone_number(p.strip())
                        if norm:
                            colleague_phones.add(norm)
            if colleague_phones:
                or_clauses.append(CallLog.phone_number.in_(list(colleague_phones)))

            conditions.append(or_(*or_clauses))

    # 5. Compute Summary if requested
    summary_obj = None
    total_count = 0

    if include_summary:
        # Plans with call_sync
        plans = await get_plans_cached(master_db)
        plans_with_sync = {
            p["id"] for p in plans if plan_has_feature(p.get("features", []), "call_sync")
        }

        # Query for total_agents
        if employee_id is not None:
            ta_stmt = select(func.count(User.id)).where(
                User.id == employee_id,
                or_(User.status == TenantUserStatus.ACTIVE, cast(User.status, String).in_(["ACTIVE", "active"])),
                User.plan_id.in_(plans_with_sync) if plans_with_sync else literal(False),
            )
        elif allowed_user_ids is not None:
            ta_stmt = select(func.count(User.id)).where(
                User.id.in_(allowed_user_ids),
                or_(User.status == TenantUserStatus.ACTIVE, cast(User.status, String).in_(["ACTIVE", "active"])),
                User.plan_id.in_(plans_with_sync) if plans_with_sync else literal(False),
            )
        else:
            ta_stmt = select(func.count(User.id)).where(
                or_(User.status == TenantUserStatus.ACTIVE, cast(User.status, String).in_(["ACTIVE", "active"])),
                User.plan_id.in_(plans_with_sync) if plans_with_sync else literal(False),
            )
        total_agents_val = int((await db.execute(ta_stmt)).scalar() or 0)

        # Current period totals
        curr_sum_stmt = select(
            func.count(CallLog.id).label("total_calls"),
            func.coalesce(
                func.sum(case((func.lower(CallLog.status) == "completed", 1), else_=0)),
                0,
            ).label("connected_calls"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            and_(
                                func.lower(CallLog.direction) == "incoming",
                                func.lower(CallLog.status) == "missed",
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("missed_calls"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            and_(
                                func.lower(CallLog.direction) == "incoming",
                                func.lower(CallLog.status) == "missed",
                                responded_anytime_expr(CallLog),
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("responded_calls"),
            func.coalesce(
                func.sum(
                    case(
                        (func.lower(CallLog.status).in_(["completed", "dropped"]), CallLog.duration_seconds),
                        else_=0,
                    )
                ),
                0,
            ).label("talk_time_seconds"),
            func.count(CallLog.user_id.distinct()).label("active_agents"),
        ).where(*conditions)

        c_row = (await db.execute(curr_sum_stmt)).one()
        c_mis = int(c_row.missed_calls or 0)
        c_resp = int(c_row.responded_calls or 0)
        c_unresp = max(0, c_mis - c_resp)
        curr_totals = SummaryTotals(
            total_calls=int(c_row.total_calls or 0),
            connected_calls=int(c_row.connected_calls or 0),
            missed_calls=c_mis,
            responded_calls=c_resp,
            unresponded_calls=c_unresp,
            talk_time_seconds=int(c_row.talk_time_seconds or 0),
            active_agents=int(c_row.active_agents or 0),
            total_agents=total_agents_val,
        )
        total_count = curr_totals.total_calls

        # Previous period totals (identical filters with shifted time window)
        prev_conditions = [
            CallLog.call_timestamp >= prev_start_utc,
            CallLog.call_timestamp < prev_end_utc,
        ]
        # Copy non-timestamp conditions
        prev_conditions.extend(conditions[2:])

        prev_sum_stmt = select(
            func.count(CallLog.id).label("total_calls"),
            func.coalesce(
                func.sum(case((func.lower(CallLog.status) == "completed", 1), else_=0)),
                0,
            ).label("connected_calls"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            and_(
                                func.lower(CallLog.direction) == "incoming",
                                func.lower(CallLog.status) == "missed",
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("missed_calls"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            and_(
                                func.lower(CallLog.direction) == "incoming",
                                func.lower(CallLog.status) == "missed",
                                responded_anytime_expr(CallLog),
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("responded_calls"),
            func.coalesce(
                func.sum(
                    case(
                        (func.lower(CallLog.status).in_(["completed", "dropped"]), CallLog.duration_seconds),
                        else_=0,
                    )
                ),
                0,
            ).label("talk_time_seconds"),
            func.count(CallLog.user_id.distinct()).label("active_agents"),
        ).where(*prev_conditions)

        p_row = (await db.execute(prev_sum_stmt)).one()
        p_mis = int(p_row.missed_calls or 0)
        p_resp = int(p_row.responded_calls or 0)
        p_unresp = max(0, p_mis - p_resp)
        prev_totals = SummaryTotals(
            total_calls=int(p_row.total_calls or 0),
            connected_calls=int(p_row.connected_calls or 0),
            missed_calls=p_mis,
            responded_calls=p_resp,
            unresponded_calls=p_unresp,
            talk_time_seconds=int(p_row.talk_time_seconds or 0),
            active_agents=int(p_row.active_agents or 0),
            total_agents=total_agents_val,
        )

        deltas = SummaryDeltas(
            total_calls=compute_delta_pct(curr_totals.total_calls, prev_totals.total_calls),
            connected_calls=compute_delta_pct(curr_totals.connected_calls, prev_totals.connected_calls),
            missed_calls=compute_delta_pct(curr_totals.missed_calls, prev_totals.missed_calls),
            responded_calls=compute_delta_pct(curr_totals.responded_calls, prev_totals.responded_calls),
            unresponded_calls=compute_delta_pct(curr_totals.unresponded_calls, prev_totals.unresponded_calls),
            talk_time_seconds=compute_delta_pct(curr_totals.talk_time_seconds, prev_totals.talk_time_seconds),
            active_agents=compute_delta_pct(curr_totals.active_agents, prev_totals.active_agents),
            total_agents=compute_delta_pct(curr_totals.total_agents, prev_totals.total_agents),
        )

        summary_obj = CallLogSummary(
            totals=curr_totals,
            previous=prev_totals,
            delta_pct=deltas,
        )
    else:
        cnt_stmt = select(func.count(CallLog.id)).where(*conditions)
        total_count = int((await db.execute(cnt_stmt)).scalar() or 0)

    total_pages = (total_count + page_size - 1) // page_size if total_count > 0 else 0

    # 6. Sorting & Pagination
    sort_column = (
        CallLog.duration_seconds if sort == "duration_seconds" else CallLog.call_timestamp
    )
    order_func = asc if order == "asc" else desc

    items_stmt = (
        select(CallLog, Campaign, User, Designation, responded_anytime_expr(CallLog).label("is_responded"))
        .outerjoin(Campaign, CallLog.campaign_id == Campaign.id)
        .join(User, CallLog.user_id == User.id)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .where(*conditions)
        .order_by(order_func(sort_column), desc(CallLog.id))
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await db.execute(items_stmt)).all()

    # 7. Batch Lookups for Leads, Colleagues, and DialerCallLog (N+1 Prevention)
    page_lead_ids: Set[int] = {r[0].lead_id for r in rows if r[0].lead_id}
    page_missing_phones: Set[str] = {
        r[0].phone_number for r in rows if not r[0].lead_id and r[0].phone_number
    }
    lead_map = await batch_resolve_leads(db, page_lead_ids, page_missing_phones)

    page_all_phones: Set[str] = {r[0].phone_number for r in rows if r[0].phone_number}
    colleague_map = await batch_resolve_colleagues(db, page_all_phones)

    page_sids: Set[str] = {r[0].system_call_id for r in rows if r[0].system_call_id}
    dialer_map = await batch_resolve_dialer_logs(db, page_sids)

    # 8. Assemble Items
    items: List[CallLogItem] = []
    for cl, cmp, usr, dsg, is_resp in rows:
        lead_brief = None
        lead_cmp_id = None
        lead_cmp_name = None
        lead_info = None
        if cl.lead_id and f"id_{cl.lead_id}" in lead_map:
            lead_info = lead_map[f"id_{cl.lead_id}"]
        elif cl.phone_number:
            c_raw = cl.phone_number.strip()
            c_norm = normalize_phone_number(c_raw) or c_raw
            c_digits = re.sub(r"\D", "", c_raw)
            lead_info = (
                lead_map.get(c_raw)
                or lead_map.get(c_norm)
                or (lead_map.get(c_digits[-10:]) if len(c_digits) >= 10 else None)
            )

        if lead_info:
            lid, lname, lead_cmp_id, lead_cmp_name = lead_info
            lead_brief = CallLogLeadBrief(id=lid, name=lname)

        # Resolve colleague identification (company-to-company / colleague call)
        colleague_brief = None
        if cl.phone_number:
            c_raw = cl.phone_number.strip()
            c_norm = normalize_phone_number(c_raw) or c_raw
            c_digits = re.sub(r"\D", "", c_raw)
            colleague_brief = (
                colleague_map.get(c_raw)
                or colleague_map.get(c_norm)
                or (colleague_map.get(c_digits[-10:]) if len(c_digits) >= 10 else None)
            )
        is_internal = colleague_brief is not None

        cmp_brief = CallLogCampaignBrief(id=cmp.id, name=cmp.name) if cmp else None
        if not cmp_brief and lead_cmp_id and lead_cmp_name:
            cmp_brief = CallLogCampaignBrief(id=lead_cmp_id, name=lead_cmp_name)

        # Contact classification tag: colleague, lead (from campaign or marked lead), or unknown
        if is_internal:
            contact_type = "colleague"
        elif lead_brief is not None or cmp_brief is not None or cl.campaign_id is not None:
            contact_type = "lead"
        else:
            contact_type = "unknown"

        d_notes, d_disp, d_pending = dialer_map.get(cl.system_call_id, (None, None, False))
        final_notes = cl.notes if cl.notes else d_notes
        final_disp = cl.disposition if cl.disposition else d_disp
        outcome_dict = derive_outcome(cl.status, final_disp or d_disp, cl.not_connected_reason)
        is_missed = (cl.direction or "").lower() == "incoming" and (cl.status or "").lower() == "missed"

        items.append(
            CallLogItem(
                id=cl.id,
                system_call_id=cl.system_call_id,
                call_timestamp=cl.call_timestamp,
                employee=CallLogEmployeeBrief(
                    id=usr.id,
                    full_name=usr.full_name,
                    designation_title=dsg.title if dsg else None,
                ),
                phone_number=cl.phone_number,
                lead=lead_brief,
                colleague=colleague_brief,
                is_internal=is_internal,
                contact_type=contact_type,
                campaign=cmp_brief,
                direction=cl.direction or "outgoing",
                status=cl.status,
                duration_seconds=0 if (cl.status or "").lower() == "missed" else (cl.duration_seconds or 0),
                outcome=OutcomeInfo(**outcome_dict),
                disposition=final_disp,
                notes=final_notes,
                disposition_pending=d_pending,
                not_connected_reason=cl.not_connected_reason,
                call_source=cl.call_source or "manual",
                has_recording=bool(cl.recording_url and cl.recording_url.strip()),
                responded=bool(is_resp) if is_missed else None,
            )
        )

    return CallLogsPageResponse(
        range=range_info,
        summary=summary_obj,
        items=items,
        page=page,
        page_size=page_size,
        total_count=total_count,
        total_pages=total_pages,
        capabilities=caps,
    )


# ==============================================================================
# ROUTE 3: GET /admin/call-logs/export
# ==============================================================================

async def export_call_logs(
    db: AsyncSession,
    current_user_id: int,
    allowed_user_ids: Optional[List[int]],
    fmt: str = "csv",
    preset: str = "7d",
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    search: Optional[str] = None,
    campaign_id: Optional[int] = None,
    employee_id: Optional[int] = None,
    status: Optional[str] = None,
    disposition: Optional[str] = None,
    sort: str = "call_timestamp",
    order: str = "desc",
    call_id: Optional[int] = None,
    response_status: Optional[str] = None,
) -> Tuple[Union[bytes, AsyncGenerator[bytes, None]], Dict[str, str]]:
    """
    Exports filtered call logs to CSV (streamed), XLSX, or PDF.
    Caps: CSV 200,000, XLSX 50,000, PDF 2,000.
    Rate limit: 5 per minute per user.
    Audit log action: export_call_log.
    """
    clean_fmt = (fmt or "csv").strip().lower()
    if clean_fmt not in ("csv", "xlsx", "pdf"):
        raise BadRequestError("Format must be one of: csv, xlsx, pdf", code="VALIDATION_ERROR")

    # Rate limit check (5 per minute)
    if not export_rate_limiter.is_allowed(current_user_id):
        raise RateLimitError(
            "Export rate limit exceeded. Maximum 5 exports per minute.",
            code="RATE_LIMITED",
        )

    # Resolve caps
    if clean_fmt == "csv":
        cap = 200000
    elif clean_fmt == "xlsx":
        cap = 50000
    else:
        cap = 2000

    # Scope validation
    if employee_id is not None:
        if allowed_user_ids is not None and employee_id not in allowed_user_ids:
            raise ForbiddenError(
                "Requested employee is outside your permitted access scope",
                code="PERMISSION_DENIED",
            )

    # Build Conditions
    if call_id is not None:
        conditions = [CallLog.id == call_id]
        if allowed_user_ids is not None:
            conditions.append(CallLog.user_id.in_(allowed_user_ids))
    else:
        start_utc, end_utc, _, _, _ = resolve_calling_range(
            preset=preset, from_str=from_str, to_str=to_str, max_days=92
        )
        conditions = [
            CallLog.call_timestamp >= start_utc,
            CallLog.call_timestamp < end_utc,
        ]

        if employee_id is not None:
            conditions.append(CallLog.user_id == employee_id)
        elif allowed_user_ids is not None:
            if len(allowed_user_ids) == 0:
                conditions.append(literal(False))
            else:
                conditions.append(CallLog.user_id.in_(allowed_user_ids))

        if campaign_id is not None:
            conditions.append(CallLog.campaign_id == campaign_id)

        if status:
            conditions.append(func.lower(CallLog.status) == status.strip().lower())

        if disposition:
            disp_subq = (
                select(DialerCallLog.system_call_id)
                .where(func.lower(DialerCallLog.disposition) == disposition.strip().lower())
            )
            conditions.append(CallLog.system_call_id.in_(disp_subq))

        if response_status:
            rs_clean = response_status.strip().lower()
            is_missed = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
            if rs_clean == "responded":
                conditions.append(and_(is_missed, responded_anytime_expr(CallLog)))
            elif rs_clean == "unresponded":
                conditions.append(and_(is_missed, ~responded_anytime_expr(CallLog)))

        if search:
            s = search.strip()
            if len(s) >= 3:
                or_clauses = [CallLog.phone_number.ilike(f"%{s}%")]
                u_stmt = select(User.id).where(User.full_name.ilike(f"%{s}%"))
                if employee_id is not None:
                    u_stmt = u_stmt.where(User.id == employee_id)
                elif allowed_user_ids is not None:
                    u_stmt = u_stmt.where(User.id.in_(allowed_user_ids))

                matched_uids = (await db.execute(u_stmt)).scalars().all()
                if matched_uids:
                    or_clauses.append(CallLog.user_id.in_(matched_uids))

                lead_stmt = select(Lead.id, Lead.phone).where(
                    or_(
                        Lead.first_name.ilike(f"%{s}%"),
                        Lead.last_name.ilike(f"%{s}%"),
                        func.concat(Lead.first_name, " ", func.coalesce(Lead.last_name, "")).ilike(f"%{s}%"),
                    )
                )
                lead_rows = (await db.execute(lead_stmt)).all()
                if lead_rows:
                    matched_lead_ids = [r[0] for r in lead_rows if r[0]]
                    matched_lead_phones = [r[1] for r in lead_rows if r[1]]
                    if matched_lead_ids:
                        or_clauses.append(CallLog.lead_id.in_(matched_lead_ids))
                    if matched_lead_phones:
                        or_clauses.append(CallLog.phone_number.in_(matched_lead_phones))

                # Colleague name search (when searching for a colleague by name)
                colleague_user_stmt = select(User.company_phone, User.personal_phone, User.phone).where(
                    User.full_name.ilike(f"%{s}%")
                )
                colleague_user_rows = (await db.execute(colleague_user_stmt)).all()
                colleague_phones: Set[str] = set()
                for cp, pp, lp in colleague_user_rows:
                    for p in (cp, pp, lp):
                        if p and p.strip():
                            colleague_phones.add(p.strip())
                            norm = normalize_phone_number(p.strip())
                            if norm:
                                colleague_phones.add(norm)
                if colleague_phones:
                    or_clauses.append(CallLog.phone_number.in_(list(colleague_phones)))

                conditions.append(or_(*or_clauses))

    # Count matching
    total_matching = int((await db.execute(select(func.count(CallLog.id)).where(*conditions))).scalar() or 0)
    is_truncated = total_matching > cap

    # Record AuditLog
    audit_entry = AuditLog(
        user_id=current_user_id,
        action="export_call_log",
        details={
            "format": clean_fmt,
            "filters": {
                "range": preset,
                "from": from_str,
                "to": to_str,
                "search": search,
                "campaign_id": campaign_id,
                "employee_id": employee_id,
                "status": status,
                "disposition": disposition,
                "call_id": call_id,
            },
            "row_count": min(total_matching, cap),
            "total_matching": total_matching,
            "truncated": is_truncated,
        },
        created_at=now_ist(),
    )
    db.add(audit_entry)
    await db.commit()

    sort_column = (
        CallLog.duration_seconds if sort == "duration_seconds" else CallLog.call_timestamp
    )
    order_func = asc if order == "asc" else desc

    query = (
        select(CallLog, Campaign, User, Designation, responded_anytime_expr(CallLog).label("is_responded"))
        .outerjoin(Campaign, CallLog.campaign_id == Campaign.id)
        .join(User, CallLog.user_id == User.id)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .where(*conditions)
        .order_by(order_func(sort_column), desc(CallLog.id))
        .limit(cap)
    )

    filename = f"call_logs_{now_ist().strftime('%Y%m%d_%H%M%S')}.{clean_fmt}"
    headers = {
        "Content-Disposition": f'attachment; filename="{filename}"',
        "X-Total-Count": str(total_matching),
    }
    if is_truncated:
        headers["X-Export-Truncated"] = "true"
        headers["X-Export-Total"] = str(total_matching)

    columns = [
        "Date (Times in IST)",
        "Time (Times in IST)",
        "Employee",
        "Designation",
        "Lead",
        "Phone",
        "Campaign",
        "Direction",
        "Duration (hh:mm:ss)",
        "Result",
        "Outcome",
        "Responded",
        "Source",
        "Notes",
        "Has recording",
    ]

    # Fetch rows
    rows = (await db.execute(query)).all()

    # Pre-resolve leads, colleagues, and dialer logs in batch
    export_lead_ids = {r[0].lead_id for r in rows if r[0].lead_id}
    export_phones = {r[0].phone_number for r in rows if not r[0].lead_id and r[0].phone_number}
    lead_map = await batch_resolve_leads(db, export_lead_ids, export_phones)

    export_all_phones = {r[0].phone_number for r in rows if r[0].phone_number}
    colleague_map = await batch_resolve_colleagues(db, export_all_phones)

    export_sids = {r[0].system_call_id for r in rows if r[0].system_call_id}
    dialer_map = await batch_resolve_dialer_logs(db, export_sids)

    # 1. STREAMING CSV EXPORT
    if clean_fmt == "csv":
        headers["Content-Type"] = "text/csv; charset=utf-8"

        async def csv_generator() -> AsyncGenerator[bytes, None]:
            # UTF-8 BOM
            yield b"\xef\xbb\xbf"

            buf = io.StringIO()
            writer = csv.writer(buf)
            writer.writerow(columns)
            yield buf.getvalue().encode("utf-8")
            buf.seek(0)
            buf.truncate(0)

            chunk_size = 500
            for i in range(0, len(rows), chunk_size):
                chunk = rows[i : i + chunk_size]
                for cl, cmp, usr, dsg, is_resp in chunk:
                    dt_ist = to_ist(cl.call_timestamp)
                    sec = cl.duration_seconds or 0
                    dur_str = f"{sec // 3600:02d}:{(sec % 3600) // 60:02d}:{sec % 60:02d}"

                    # Lead / Colleague name
                    lname = ""
                    lead_cmp_name = ""
                    lead_info = None
                    if cl.lead_id and f"id_{cl.lead_id}" in lead_map:
                        lead_info = lead_map[f"id_{cl.lead_id}"]
                    elif cl.phone_number:
                        c_raw = cl.phone_number.strip()
                        c_norm = normalize_phone_number(c_raw) or c_raw
                        c_digits = re.sub(r"\D", "", c_raw)
                        lead_info = (
                            lead_map.get(c_raw)
                            or lead_map.get(c_norm)
                            or (lead_map.get(c_digits[-10:]) if len(c_digits) >= 10 else None)
                        )
                    if lead_info:
                        _, lname, _, lead_cmp_name = lead_info

                    # Colleague resolution
                    colleague_brief = None
                    if cl.phone_number:
                        c_raw = cl.phone_number.strip()
                        c_norm = normalize_phone_number(c_raw) or c_raw
                        c_digits = re.sub(r"\D", "", c_raw)
                        colleague_brief = (
                            colleague_map.get(c_raw)
                            or colleague_map.get(c_norm)
                            or (colleague_map.get(c_digits[-10:]) if len(c_digits) >= 10 else None)
                        )
                    if colleague_brief:
                        c_tag = "Personal Number" if getattr(colleague_brief, "phone_type", "company") == "personal" else "Company Number"
                        lname = f"[{c_tag}] {colleague_brief.full_name}" if not lname else f"{lname} ({c_tag}: {colleague_brief.full_name})"
                    elif lname or (cmp.name if cmp else None) or lead_cmp_name or getattr(cl, "campaign_id", None):
                        lname = f"[Lead] {lname}" if lname else "[Lead]"
                    else:
                        lname = f"[Unknown] {lname}" if lname else "[Unknown]"

                    cmp_name_val = cmp.name if cmp else (lead_cmp_name or "")
                    d_notes, d_disp, _ = dialer_map.get(cl.system_call_id, ("", "", False))
                    outcome_data = derive_outcome(cl.status, d_disp, cl.not_connected_reason)
                    result_label = RESULT_LABELS.get((cl.status or "").lower(), (cl.status or "").title())
                    outcome_label = outcome_data["label"]
                    has_rec = "Yes" if bool(cl.recording_url and cl.recording_url.strip()) else "No"

                    is_mis = (cl.direction or "").lower() == "incoming" and (cl.status or "").lower() == "missed"
                    resp_label = ("Yes" if is_resp else "No") if is_mis else "-"

                    writer.writerow([
                        dt_ist.strftime("%Y-%m-%d") if dt_ist else "",
                        dt_ist.strftime("%H:%M:%S") if dt_ist else "",
                        neutralize_cell(usr.full_name or ""),
                        neutralize_cell(dsg.title if dsg else ""),
                        neutralize_cell(lname),
                        neutralize_cell(cl.phone_number, is_phone=True),
                        neutralize_cell(cmp_name_val),
                        neutralize_cell(cl.direction or "outgoing"),
                        dur_str,
                        neutralize_cell(result_label),
                        neutralize_cell(outcome_label),
                        resp_label,
                        neutralize_cell(cl.call_source or "manual"),
                        neutralize_cell(d_notes or ""),
                        has_rec,
                    ])

                yield buf.getvalue().encode("utf-8")
                buf.seek(0)
                buf.truncate(0)

        return csv_generator(), headers

    # 2. XLSX EXPORT
    elif clean_fmt == "xlsx":
        headers["Content-Type"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

        def build_xlsx_sync() -> bytes:
            import openpyxl
            wb = openpyxl.Workbook(write_only=True)
            ws = wb.create_sheet(title="Call Logs")
            ws.append(columns)

            for cl, cmp, usr, dsg, is_resp in rows:
                dt_ist = to_ist(cl.call_timestamp)
                sec = cl.duration_seconds or 0
                dur_str = f"{sec // 3600:02d}:{(sec % 3600) // 60:02d}:{sec % 60:02d}"

                lname = ""
                lead_cmp_name = ""
                lead_info = None
                if cl.lead_id and f"id_{cl.lead_id}" in lead_map:
                    lead_info = lead_map[f"id_{cl.lead_id}"]
                elif cl.phone_number:
                    c_raw = cl.phone_number.strip()
                    c_norm = normalize_phone_number(c_raw) or c_raw
                    c_digits = re.sub(r"\D", "", c_raw)
                    lead_info = (
                        lead_map.get(c_raw)
                        or lead_map.get(c_norm)
                        or (lead_map.get(c_digits[-10:]) if len(c_digits) >= 10 else None)
                    )
                if lead_info:
                    _, lname, _, lead_cmp_name = lead_info

                colleague_brief = None
                if cl.phone_number:
                    c_raw = cl.phone_number.strip()
                    c_norm = normalize_phone_number(c_raw) or c_raw
                    c_digits = re.sub(r"\D", "", c_raw)
                    colleague_brief = (
                        colleague_map.get(c_raw)
                        or colleague_map.get(c_norm)
                        or (colleague_map.get(c_digits[-10:]) if len(c_digits) >= 10 else None)
                    )
                if colleague_brief:
                    c_tag = "Personal Number" if getattr(colleague_brief, "phone_type", "company") == "personal" else "Company Number"
                    lname = f"[{c_tag}] {colleague_brief.full_name}" if not lname else f"{lname} ({c_tag}: {colleague_brief.full_name})"
                elif lname or (cmp.name if cmp else None) or lead_cmp_name or getattr(cl, "campaign_id", None):
                    lname = f"[Lead] {lname}" if lname else "[Lead]"
                else:
                    lname = f"[Unknown] {lname}" if lname else "[Unknown]"

                cmp_name_val = cmp.name if cmp else (lead_cmp_name or "")
                d_notes, d_disp, _ = dialer_map.get(cl.system_call_id, ("", "", False))
                outcome_data = derive_outcome(cl.status, d_disp, cl.not_connected_reason)
                result_label = RESULT_LABELS.get((cl.status or "").lower(), (cl.status or "").title())
                has_rec = "Yes" if bool(cl.recording_url and cl.recording_url.strip()) else "No"

                is_mis = (cl.direction or "").lower() == "incoming" and (cl.status or "").lower() == "missed"
                resp_label = ("Yes" if is_resp else "No") if is_mis else "-"

                ws.append([
                    dt_ist.strftime("%Y-%m-%d") if dt_ist else "",
                    dt_ist.strftime("%H:%M:%S") if dt_ist else "",
                    neutralize_cell(usr.full_name or ""),
                    neutralize_cell(dsg.title if dsg else ""),
                    neutralize_cell(lname),
                    neutralize_cell(cl.phone_number, is_phone=True),
                    neutralize_cell(cmp_name_val),
                    neutralize_cell(cl.direction or "outgoing"),
                    dur_str,
                    neutralize_cell(result_label),
                    neutralize_cell(outcome_data["label"]),
                    resp_label,
                    neutralize_cell(cl.call_source or "manual"),
                    neutralize_cell(d_notes or ""),
                    has_rec,
                ])

            out = io.BytesIO()
            wb.save(out)
            return out.getvalue()

        xlsx_bytes = await asyncio.to_thread(build_xlsx_sync)
        return xlsx_bytes, headers

    # 3. PDF EXPORT (newest 2000 rows)
    else:
        headers["Content-Type"] = "application/pdf"

        def build_pdf_sync() -> bytes:
            from reportlab.lib.pagesizes import letter, landscape
            from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
            from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
            from reportlab.lib import colors

            buf = io.BytesIO()
            doc = SimpleDocTemplate(
                buf,
                pagesize=landscape(letter),
                leftMargin=15,
                rightMargin=15,
                topMargin=15,
                bottomMargin=15,
            )
            styles = getSampleStyleSheet()

            title_style = ParagraphStyle(
                "PdfTitle",
                parent=styles["Heading1"],
                fontSize=14,
                leading=18,
                textColor=colors.HexColor("#1E3A8A"),
            )
            sub_style = ParagraphStyle(
                "PdfSub",
                parent=styles["Normal"],
                fontSize=8,
                leading=11,
                textColor=colors.HexColor("#374151"),
            )
            cell_style = ParagraphStyle(
                "PdfCell",
                parent=styles["Normal"],
                fontSize=7,
                leading=9,
            )

            elements = [
                Paragraph("<b>LeadLens Call Log Report - Times in IST</b>", title_style),
                Spacer(1, 4),
                Paragraph(
                    f"<b>Range:</b> {preset} &nbsp;|&nbsp; <b>Timezone:</b> Asia/Kolkata (Times in IST) &nbsp;|&nbsp; <b>Total Matching:</b> {total_matching} &nbsp;|&nbsp; <b>Exported:</b> {len(rows)}",
                    sub_style,
                ),
                Spacer(1, 8),
            ]

            table_data = [[Paragraph(f"<b>{c}</b>", cell_style) for c in columns]]
            for cl, cmp, usr, dsg, is_resp in rows:
                dt_ist = to_ist(cl.call_timestamp)
                sec = cl.duration_seconds or 0
                dur_str = f"{sec // 3600:02d}:{(sec % 3600) // 60:02d}:{sec % 60:02d}"

                lname = ""
                lead_cmp_name = ""
                lead_info = None
                if cl.lead_id and f"id_{cl.lead_id}" in lead_map:
                    lead_info = lead_map[f"id_{cl.lead_id}"]
                elif cl.phone_number:
                    c_raw = cl.phone_number.strip()
                    c_norm = normalize_phone_number(c_raw) or c_raw
                    c_digits = re.sub(r"\D", "", c_raw)
                    lead_info = (
                        lead_map.get(c_raw)
                        or lead_map.get(c_norm)
                        or (lead_map.get(c_digits[-10:]) if len(c_digits) >= 10 else None)
                    )
                if lead_info:
                    _, lname, _, lead_cmp_name = lead_info

                colleague_brief = None
                if cl.phone_number:
                    c_raw = cl.phone_number.strip()
                    c_norm = normalize_phone_number(c_raw) or c_raw
                    c_digits = re.sub(r"\D", "", c_raw)
                    colleague_brief = (
                        colleague_map.get(c_raw)
                        or colleague_map.get(c_norm)
                        or (colleague_map.get(c_digits[-10:]) if len(c_digits) >= 10 else None)
                    )
                if colleague_brief:
                    c_tag = "Personal Number" if getattr(colleague_brief, "phone_type", "company") == "personal" else "Company Number"
                    lname = f"[{c_tag}] {colleague_brief.full_name}" if not lname else f"{lname} ({c_tag}: {colleague_brief.full_name})"
                elif lname or (cmp.name if cmp else None) or lead_cmp_name or getattr(cl, "campaign_id", None):
                    lname = f"[Lead] {lname}" if lname else "[Lead]"
                else:
                    lname = f"[Unknown] {lname}" if lname else "[Unknown]"

                cmp_name_val = cmp.name if cmp else (lead_cmp_name or "")
                d_notes, d_disp, _ = dialer_map.get(cl.system_call_id, ("", "", False))
                outcome_data = derive_outcome(cl.status, d_disp, cl.not_connected_reason)
                result_label = RESULT_LABELS.get((cl.status or "").lower(), (cl.status or "").title())
                has_rec = "Yes" if bool(cl.recording_url and cl.recording_url.strip()) else "No"

                is_mis = (cl.direction or "").lower() == "incoming" and (cl.status or "").lower() == "missed"
                resp_label = ("Yes" if is_resp else "No") if is_mis else "-"

                row_cells = [
                    dt_ist.strftime("%Y-%m-%d") if dt_ist else "",
                    dt_ist.strftime("%H:%M:%S") if dt_ist else "",
                    usr.full_name or "",
                    dsg.title if dsg else "",
                    lname,
                    cl.phone_number,
                    cmp_name_val,
                    cl.direction or "outgoing",
                    dur_str,
                    result_label,
                    outcome_data["label"],
                    resp_label,
                    cl.call_source or "manual",
                    d_notes or "",
                    has_rec,
                ]
                table_data.append([Paragraph(str(v), cell_style) for v in row_cells])

            t = Table(table_data, repeatRows=1)
            t.setStyle(
                TableStyle([
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F3F4F6")),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 2),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
                ])
            )
            elements.append(t)
            doc.build(elements)
            return buf.getvalue()

        pdf_bytes = await asyncio.to_thread(build_pdf_sync)
        return pdf_bytes, headers


# ==============================================================================
# ROUTE 4: GET /admin/call-logs/recordings/links
# ==============================================================================

async def get_bulk_recording_links(
    db: AsyncSession,
    current_user_id: int,
    allowed_user_ids: Optional[List[int]],
    ids_str: str,
) -> BulkRecordingLinksResponse:
    """
    Generates time-limited signed read SAS links for up to 20 recordings.
    Filename: {yyyymmdd_HHMM}_{employee name}_{call_log_id}.{ext} (no phone numbers).
    Rate limit: 10 per minute per user.
    Audit log action: recordings_bulk_downloaded.
    """
    # Rate limit check (10 per minute)
    if not recordings_rate_limiter.is_allowed(current_user_id):
        raise RateLimitError(
            "Rate limit exceeded for recording links. Please wait a minute.",
            code="RATE_LIMITED",
        )

    # Parse and validate IDs
    if not ids_str or not ids_str.strip():
        raise BadRequestError("Query parameter 'ids' is required", code="VALIDATION_ERROR")

    try:
        raw_ids = [int(x.strip()) for x in ids_str.split(",") if x.strip()]
    except ValueError:
        raise BadRequestError("Query parameter 'ids' must be comma-separated integers", code="VALIDATION_ERROR")

    # Remove duplicates while preserving order
    unique_ids: List[int] = list(dict.fromkeys(raw_ids))

    if len(unique_ids) > 20:
        raise BadRequestError(
            "Maximum 20 recording IDs allowed per request",
            code="VALIDATION_ERROR",
        )

    if not unique_ids:
        return BulkRecordingLinksResponse(items=[], skipped=[])

    # Fetch CallLogs with User
    stmt = (
        select(CallLog, User)
        .join(User, CallLog.user_id == User.id)
        .where(CallLog.id.in_(unique_ids))
    )
    res = await db.execute(stmt)
    call_map: Dict[int, Tuple[CallLog, User]] = {
        cl.id: (cl, usr) for cl, usr in res.all()
    }

    items: List[RecordingLinkItem] = []
    skipped: List[RecordingSkippedItem] = []

    for cid in unique_ids:
        if cid not in call_map:
            skipped.append(RecordingSkippedItem(call_log_id=cid, reason="not_found"))
            continue

        cl, usr = call_map[cid]

        # Scope check
        if allowed_user_ids is not None and cl.user_id not in allowed_user_ids:
            skipped.append(RecordingSkippedItem(call_log_id=cid, reason="out_of_scope"))
            continue

        # Recording presence check
        if not cl.recording_url or not cl.recording_url.strip():
            skipped.append(RecordingSkippedItem(call_log_id=cid, reason="no_recording"))
            continue

        # Extract file extension from URL
        parsed = urlparse(cl.recording_url)
        path = parsed.path
        ext = ".mp3"
        if "." in path:
            ext = "." + path.rsplit(".", 1)[-1].lower()
            if len(ext) > 5:
                ext = ".mp3"

        # Content Type
        if ext in (".mp3", ".mpeg"):
            c_type = "audio/mpeg"
        elif ext == ".wav":
            c_type = "audio/wav"
        elif ext in (".m4a", ".mp4"):
            c_type = "audio/mp4"
        elif ext == ".aac":
            c_type = "audio/aac"
        elif ext in (".ogg", ".oga"):
            c_type = "audio/ogg"
        else:
            c_type = "audio/mpeg"

        # Construct filename: {yyyymmdd_HHMM}_{employee name}_{call_log_id}.{ext}
        dt_ist = to_ist(cl.call_timestamp)
        dt_str = dt_ist.strftime("%Y%m%d_%H%M") if dt_ist else "00000000_0000"
        emp_clean = "".join(
            c if c.isalnum() or c in ("-", "_") else "_" for c in (usr.full_name or "Employee")
        ).strip("_")
        filename = f"{dt_str}_{emp_clean}_{cl.id}{ext}"

        # Generate signed read URL (expires in 600 seconds)
        signed_url = storage_service.generate_read_url(
            cl.recording_url,
            expires_in=600,
            download_name=filename,
        )
        expires_at = now_ist() + timedelta(seconds=600)

        items.append(
            RecordingLinkItem(
                call_log_id=cid,
                url=signed_url,
                expires_at=expires_at,
                filename=filename,
                content_type=c_type,
            )
        )

    # Audit row: recordings_bulk_downloaded (count and ids, NO URLs)
    audit_entry = AuditLog(
        user_id=current_user_id,
        action="recordings_bulk_downloaded",
        details={
            "count": len(items),
            "ids": [item.call_log_id for item in items],
            "skipped_count": len(skipped),
        },
        created_at=now_ist(),
    )
    db.add(audit_entry)
    await db.commit()

    return BulkRecordingLinksResponse(items=items, skipped=skipped)


# ==============================================================================
# ROUTE 5: GET /admin/call-logs/{call_log_id}/analysis-ticket
# ==============================================================================

async def get_analysis_ticket(
    db: AsyncSession,
    current_user_id: int,
    allowed_user_ids: Optional[List[int]],
    org_id: int,
    call_log_id: int,
) -> AnalysisTicketResponse:
    """
    Returns signed audio URL and optional verification ticket for browser analysis.
    - 404 NOT_FOUND if call doesn't exist
    - 403 PERMISSION_DENIED if owner is outside scope
    - 404 NO_RECORDING if recording_url is missing
    - Rate limit: 10 per minute per user (429 RATE_LIMITED)
    - Audit log action: analysis_requested (user, call_log_id, NO URL)
    """
    # Rate limit check (10 per minute)
    if not analysis_rate_limiter.is_allowed(current_user_id):
        raise RateLimitError(
            "Rate limit exceeded for analysis tickets. Please wait a minute.",
            code="RATE_LIMITED",
        )

    stmt = select(CallLog).where(CallLog.id == call_log_id)
    cl = (await db.execute(stmt)).scalar_one_or_none()

    if not cl:
        raise NotFoundError(f"Call log with id {call_log_id} not found", code="NOT_FOUND")

    # Scope check
    if allowed_user_ids is not None and cl.user_id not in allowed_user_ids:
        raise ForbiddenError(
            "You do not have access to this call log",
            code="PERMISSION_DENIED",
        )

    # Recording presence check
    if not cl.recording_url or not cl.recording_url.strip():
        raise NotFoundError(
            "Call log does not have a recording available",
            code="NO_RECORDING",
        )

    # Content Type
    parsed = urlparse(cl.recording_url)
    ext = ".mp3"
    if "." in parsed.path:
        ext = "." + parsed.path.rsplit(".", 1)[-1].lower()
        if len(ext) > 5:
            ext = ".mp3"

    if ext in (".mp3", ".mpeg"):
        c_type = "audio/mpeg"
    elif ext == ".wav":
        c_type = "audio/wav"
    elif ext in (".m4a", ".mp4"):
        c_type = "audio/mp4"
    elif ext == ".aac":
        c_type = "audio/aac"
    elif ext in (".ogg", ".oga"):
        c_type = "audio/ogg"
    else:
        c_type = "audio/mpeg"

    # Generate signed read URL with ANALYSIS_URL_TTL_SECONDS
    url_ttl = settings.ANALYSIS_URL_TTL_SECONDS
    read_url = storage_service.generate_read_url(cl.recording_url, expires_in=url_ttl)
    url_expires_at = now_ist() + timedelta(seconds=url_ttl)

    # Optional verification JWT ticket
    ticket = None
    ticket_expires_at = None
    if settings.ANALYSIS_TICKET_SECRET:
        ticket_ttl = settings.ANALYSIS_TICKET_TTL_SECONDS
        now_epoch = int(time.time())
        exp_epoch = now_epoch + ticket_ttl
        ticket_expires_at = now_ist() + timedelta(seconds=ticket_ttl)
        url_sha256 = hashlib.sha256(read_url.encode("utf-8")).hexdigest()

        ticket_payload = {
            "iss": "leadlens-backend",
            "aud": "leadlens-analysis",
            "sub": str(current_user_id),
            "org": str(org_id),
            "call_log_id": call_log_id,
            "url_sha256": url_sha256,
            "iat": now_epoch,
            "exp": exp_epoch,
            "jti": uuid.uuid4().hex,
        }
        ticket = jwt.encode(ticket_payload, settings.ANALYSIS_TICKET_SECRET, algorithm="HS256")

    # Record Audit row: analysis_requested (user, call_log_id, no URL)
    audit_entry = AuditLog(
        user_id=current_user_id,
        action="analysis_requested",
        details={
            "call_log_id": call_log_id,
            "language": settings.ANALYSIS_DEFAULT_LANGUAGE,
            "decoding": settings.ANALYSIS_DECODING,
        },
        created_at=now_ist(),
    )
    db.add(audit_entry)
    await db.commit()

    return AnalysisTicketResponse(
        call_log_id=call_log_id,
        url=read_url,
        url_expires_at=url_expires_at,
        ticket=ticket,
        ticket_expires_at=ticket_expires_at,
        language=settings.ANALYSIS_DEFAULT_LANGUAGE,
        decoding=settings.ANALYSIS_DECODING,
        duration_seconds=cl.duration_seconds or 0,
        content_type=c_type,
    )
