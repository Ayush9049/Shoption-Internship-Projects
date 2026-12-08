import re
import asyncio
import io
import csv
from datetime import datetime, date, timedelta, timezone
from typing import Optional, List, Dict, Any, Set, Tuple, Union

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_, func, case, distinct, desc, asc, literal, cast, String
from sqlalchemy.orm import aliased, joinedload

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
from app.modules.hierarchy.service import get_subtree_user_ids
from app.modules.call_sync.models import CallLog, AuditLog
from app.modules.autodialer.models import Lead, DialerCallLog
from app.modules.call_sync.tracking_service import (
    LocalDate,
    responded_expr,
    responded_anytime_expr,
    export_rate_limiter,
    neutralize_cell,
    get_org_recovery_window_hours,
)
from app.modules.master_settings.service import get_plans_cached, plan_has_feature

from app.modules.employee_insights.metrics import (
    compute_avg_talk_seconds,
    compute_rate_pct,
    compute_delta_pct,
    determine_call_tracking_status,
    resolve_employee_range,
    build_day_buckets,
    build_week_buckets,
    format_contact_name,
)
from app.modules.employee_insights.schemas import (
    DesignationBrief,
    PlanBrief,
    ManagerBrief,
    CallTrackingInfo,
    EmployeeBrief,
    EmployeeDirectorySummary,
    EmployeeListItem,
    EmployeeDirectoryResponse,
    EmployeeDetailsResponse,
    InsightsRangeInfo,
    KPIData,
    KPIDeltaData,
    KPIsResponse,
    TrendPointOverview,
    TrendOverviewResponse,
    TrendPointPerformance,
    TrendPerformanceResponse,
    CountPct,
    TypeDistribution,
    StatusBreakdownItem,
    NotConnectedReasons,
    TopNumberItem,
    RecentMissedItem,
    RecentMissedResponse,
    TalkTimeExtrema,
    TalkTimeSection,
    EmployeeOverviewResponse,
    CallTypePerformanceItem,
    RecentDayPerformanceItem,
    EmployeePerformanceResponse,
    CallLogItem,
    CallLogSummaryPct,
    CallLogSummary,
    EmployeeCallLogsResponse,
    RecordingResponse,
)


# ==============================================================================
# HELPER LOOKUPS (N+1 Prevention)
# ==============================================================================

async def resolve_contact_names(
    db: AsyncSession, phone_numbers: Set[str]
) -> Dict[str, str]:
    """
    Performs queries on colleagues and leads to resolve contact names.
    Prioritizes active colleagues (matching company_phone, personal_phone, or phone),
    then checks leads.
    """
    if not phone_numbers:
        return {}

    contact_map: Dict[str, str] = {}

    # 1. Resolve colleagues
    u_stmt = (
        select(User.full_name, User.company_phone, User.personal_phone, User.phone)
        .where(or_(User.status == TenantUserStatus.ACTIVE, cast(User.status, String).in_(["ACTIVE", "active"])))
    )
    u_res = await db.execute(u_stmt)
    for fn, cp, pp, lp in u_res.all():
        for p in filter(None, [cp, lp]):
            raw = p.strip()
            norm = normalize_phone_number(raw) or raw
            digits = re.sub(r"\D", "", raw)
            for k in filter(None, [raw, norm, digits[-10:] if len(digits) >= 10 else None]):
                contact_map.setdefault(k, f"{fn} (Company Number)")
        if pp:
            raw = pp.strip()
            norm = normalize_phone_number(raw) or raw
            digits = re.sub(r"\D", "", raw)
            for k in filter(None, [raw, norm, digits[-10:] if len(digits) >= 10 else None]):
                contact_map[k] = f"{fn} (Personal Number)"

    # 2. Resolve leads
    norm_to_raw: Dict[str, Set[str]] = {}
    for p in phone_numbers:
        if not p:
            continue
        norm = normalize_phone_number(p) or p
        norm_to_raw.setdefault(norm, set()).add(p)

    norm_phones = list(norm_to_raw.keys())
    if norm_phones:
        stmt = (
            select(Lead.phone, Lead.first_name, Lead.last_name)
            .where(Lead.phone.in_(norm_phones))
            .order_by(desc(Lead.id))
        )
        res = await db.execute(stmt)
        rows = res.all()

        for lead_phone, fn, ln in rows:
            raw_list = norm_to_raw.get(lead_phone, {lead_phone})
            name = format_contact_name(fn, ln)
            if name:
                for raw in raw_list:
                    if raw not in contact_map:
                        contact_map[raw] = f"{name} (Lead)"
                if lead_phone not in contact_map:
                    contact_map[lead_phone] = f"{name} (Lead)"

    return contact_map


async def resolve_dialer_notes_and_dispositions(
    db: AsyncSession, system_call_ids: Set[str]
) -> Dict[str, Tuple[Optional[str], Optional[str]]]:
    """
    Performs ONE query on DialerCallLog by the page's system_call_ids.
    Returns {system_call_id: (notes, disposition)}.
    """
    clean_ids = [sid for sid in system_call_ids if sid]
    if not clean_ids:
        return {}

    stmt = (
        select(DialerCallLog.system_call_id, DialerCallLog.notes, DialerCallLog.disposition)
        .where(DialerCallLog.system_call_id.in_(clean_ids))
        .order_by(desc(DialerCallLog.id))
    )
    res = await db.execute(stmt)
    rows = res.all()

    dialer_map: Dict[str, Tuple[Optional[str], Optional[str]]] = {}
    for sid, notes, disp in rows:
        if sid and sid not in dialer_map:
            dialer_map[sid] = (notes, disp)

    return dialer_map


# ==============================================================================
# ROUTE 1: EMPLOYEE DIRECTORY
# ==============================================================================

async def get_employee_directory(
    db: AsyncSession,
    master_db: AsyncSession,
    allowed_user_ids: Optional[List[int]],
    search: Optional[str] = None,
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    plan_id: Optional[int] = None,
    status: Optional[str] = None,
    call_tracking: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
) -> EmployeeDirectoryResponse:
    # 1. Fetch cached master plans
    plans = await get_plans_cached(master_db)
    plans_map = {p["id"]: p for p in plans}
    plans_with_call_sync = {
        p["id"] for p in plans if plan_has_feature(p.get("features", []), "call_sync")
    }

    # 2. Scope conditions (summary respects scope, ignores filters/search/paging)
    scope_conditions = []
    if allowed_user_ids is not None:
        scope_conditions.append(User.id.in_(allowed_user_ids))

    # 3. Summary metrics (single query)
    thirty_days_ago = now_ist() - timedelta(days=30)
    summary_stmt = select(
        func.count(User.id).label("total_employees"),
        func.count(User.id).filter(User.created_at >= thirty_days_ago).label("new_last_30_days"),
        func.count(User.id).filter(User.status == TenantUserStatus.ACTIVE).label("active_users"),
        func.count(User.id).filter(
            and_(
                User.status == TenantUserStatus.ACTIVE,
                User.plan_id.in_(plans_with_call_sync) if plans_with_call_sync else literal(False),
            )
        ).label("call_tracking_enabled"),
        func.count(User.designation_id.distinct()).filter(User.designation_id.isnot(None)).label("designations_in_use"),
    ).where(*scope_conditions)

    sum_res = await db.execute(summary_stmt)
    sum_row = sum_res.one()

    summary = EmployeeDirectorySummary(
        total_employees=int(sum_row.total_employees or 0),
        new_last_30_days=int(sum_row.new_last_30_days or 0),
        active_users=int(sum_row.active_users or 0),
        call_tracking_enabled=int(sum_row.call_tracking_enabled or 0),
        designations_in_use=int(sum_row.designations_in_use or 0),
    )

    # 4. Build filters for item list
    filter_conditions = list(scope_conditions)

    if designation_id is not None:
        filter_conditions.append(User.designation_id == designation_id)

    if plan_id is not None:
        filter_conditions.append(User.plan_id == plan_id)

    if status:
        st_clean = status.strip().lower()
        matching_status = next((e for e in TenantUserStatus if e.value == st_clean), None)
        if matching_status is not None:
            filter_conditions.append(User.status == matching_status)
        else:
            filter_conditions.append(func.lower(cast(User.status, String)) == st_clean)

    if manager_id is not None:
        # manager_id filters that manager's subtree (excluding the manager)
        subtree_ids = await get_subtree_user_ids(db, manager_id)
        sub_without_mgr = [uid for uid in subtree_ids if uid != manager_id]
        filter_conditions.append(User.id.in_(sub_without_mgr))

    if call_tracking:
        ct_clean = call_tracking.strip().lower()
        if ct_clean == "enabled":
            if plans_with_call_sync:
                filter_conditions.append(
                    and_(
                        User.status == TenantUserStatus.ACTIVE,
                        User.plan_id.in_(plans_with_call_sync),
                    )
                )
            else:
                filter_conditions.append(literal(False))
        elif ct_clean == "disabled":
            if plans_with_call_sync:
                filter_conditions.append(
                    or_(
                        User.status != TenantUserStatus.ACTIVE,
                        User.plan_id.is_(None),
                        ~User.plan_id.in_(plans_with_call_sync),
                    )
                )
            else:
                pass  # All are disabled if no plan has call_sync

    if search:
        s = search.strip()
        if s:
            or_clauses = [
                User.full_name.ilike(f"%{s}%"),
                User.email.ilike(f"%{s}%"),
            ]
            if s.isdigit():
                or_clauses.append(User.id == int(s))
            filter_conditions.append(or_(*or_clauses))

    # 5. Count total matching
    count_stmt = select(func.count(User.id)).where(*filter_conditions)
    total_count = int((await db.execute(count_stmt)).scalar() or 0)
    total_pages = (total_count + page_size - 1) // page_size if total_count > 0 else 0

    # 6. Fetch items with self join for reporting manager and join for designation (no N+1)
    ManagerUser = aliased(User, name="reporting_manager_user")
    items_stmt = (
        select(User, Designation, ManagerUser)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .outerjoin(ManagerUser, User.reports_to_user_id == ManagerUser.id)
        .where(*filter_conditions)
        .order_by(User.full_name.asc(), User.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await db.execute(items_stmt)).all()

    items: List[EmployeeListItem] = []
    for user_row, desig_row, mgr_row in rows:
        # Designation
        desig_brief = (
            DesignationBrief(id=desig_row.id, title=desig_row.title)
            if desig_row else None
        )
        # Plan
        plan_data = plans_map.get(user_row.plan_id) if user_row.plan_id else None
        plan_brief = (
            PlanBrief(id=plan_data["id"], name=plan_data["name"])
            if plan_data else None
        )
        # Reporting Manager
        mgr_brief = (
            ManagerBrief(id=mgr_row.id, full_name=mgr_row.full_name)
            if mgr_row else None
        )
        # Call Tracking
        user_status_str = user_row.status.value if hasattr(user_row.status, "value") else str(user_row.status)
        ct_enabled, ct_reason = determine_call_tracking_status(
            user_status_str, user_row.plan_id, plans_with_call_sync
        )

        items.append(
            EmployeeListItem(
                id=user_row.id,
                system_id=user_row.id,
                full_name=user_row.full_name,
                email=user_row.email,
                phone=user_row.phone,
                designation=desig_brief,
                plan=plan_brief,
                reporting_manager=mgr_brief,
                call_tracking=CallTrackingInfo(enabled=ct_enabled, reason=ct_reason),
                status=user_status_str,
                created_at=user_row.created_at,
            )
        )

    return EmployeeDirectoryResponse(
        summary=summary,
        items=items,
        page=page,
        page_size=page_size,
        total_count=total_count,
        total_pages=total_pages,
    )


# ==============================================================================
# ROUTE 2: EXPORT EMPLOYEES
# ==============================================================================

async def export_employees(
    db: AsyncSession,
    master_db: AsyncSession,
    current_user_id: int,
    allowed_user_ids: Optional[List[int]],
    fmt: str = "csv",
    search: Optional[str] = None,
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    plan_id: Optional[int] = None,
    status: Optional[str] = None,
    call_tracking: Optional[str] = None,
) -> Tuple[Any, Dict[str, str]]:
    clean_fmt = (fmt or "csv").lower().strip()
    if clean_fmt not in ("csv", "xlsx"):
        raise BadRequestError("Format must be 'csv' or 'xlsx'", code="VALIDATION_ERROR")

    # Rate limiting
    if not export_rate_limiter.is_allowed(current_user_id):
        raise RateLimitError(
            "Export rate limit exceeded. Maximum 5 exports per minute.",
            code="RATE_LIMITED",
        )

    # Master plans
    plans = await get_plans_cached(master_db)
    plans_map = {p["id"]: p for p in plans}
    plans_with_call_sync = {
        p["id"] for p in plans if plan_has_feature(p.get("features", []), "call_sync")
    }

    # Filters
    filter_conditions = []
    if allowed_user_ids is not None:
        filter_conditions.append(User.id.in_(allowed_user_ids))

    if designation_id is not None:
        filter_conditions.append(User.designation_id == designation_id)

    if plan_id is not None:
        filter_conditions.append(User.plan_id == plan_id)

    if status:
        st_clean = status.strip().lower()
        matching_status = next((e for e in TenantUserStatus if e.value == st_clean), None)
        if matching_status is not None:
            filter_conditions.append(User.status == matching_status)
        else:
            filter_conditions.append(func.lower(cast(User.status, String)) == st_clean)

    if manager_id is not None:
        subtree_ids = await get_subtree_user_ids(db, manager_id)
        sub_without_mgr = [uid for uid in subtree_ids if uid != manager_id]
        filter_conditions.append(User.id.in_(sub_without_mgr))

    if call_tracking:
        ct_clean = call_tracking.strip().lower()
        if ct_clean == "enabled":
            if plans_with_call_sync:
                filter_conditions.append(
                    and_(
                        User.status == TenantUserStatus.ACTIVE,
                        User.plan_id.in_(plans_with_call_sync),
                    )
                )
            else:
                filter_conditions.append(literal(False))
        elif ct_clean == "disabled":
            if plans_with_call_sync:
                filter_conditions.append(
                    or_(
                        User.status != TenantUserStatus.ACTIVE,
                        User.plan_id.is_(None),
                        ~User.plan_id.in_(plans_with_call_sync),
                    )
                )

    if search:
        s = search.strip()
        if s:
            or_clauses = [User.full_name.ilike(f"%{s}%"), User.email.ilike(f"%{s}%")]
            if s.isdigit():
                or_clauses.append(User.id == int(s))
            filter_conditions.append(or_(*or_clauses))

    # Cap: 50,000 rows
    cap = 50000
    count_stmt = select(func.count(User.id)).where(*filter_conditions)
    total_matching = int((await db.execute(count_stmt)).scalar() or 0)
    is_truncated = total_matching > cap

    ManagerUser = aliased(User, name="reporting_manager_user")
    stmt = (
        select(User, Designation, ManagerUser)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .outerjoin(ManagerUser, User.reports_to_user_id == ManagerUser.id)
        .where(*filter_conditions)
        .order_by(User.full_name.asc(), User.id.asc())
        .limit(cap)
    )
    rows = (await db.execute(stmt)).all()

    # Audit Row
    audit_entry = AuditLog(
        user_id=current_user_id,
        action="export_employees",
        details={
            "format": clean_fmt,
            "row_count": min(total_matching, cap),
            "total_matching": total_matching,
            "truncated": is_truncated,
        },
        created_at=now_ist(),
    )
    db.add(audit_entry)
    await db.commit()

    filename = f"employees_{now_ist().strftime('%Y%m%d_%H%M%S')}.{clean_fmt}"
    headers = {
        "Content-Disposition": f'attachment; filename="{filename}"',
    }
    if is_truncated:
        headers["X-Export-Truncated"] = "true"
        headers["X-Export-Total"] = str(total_matching)

    columns = [
        "System ID",
        "Name",
        "Email",
        "Phone",
        "Designation",
        "Plan",
        "Reporting manager",
        "Call tracking",
        "Status",
        "Created (Times in IST)",
    ]

    if clean_fmt == "csv":
        headers["Content-Type"] = "text/csv; charset=utf-8"
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(columns)

        for u, desig, mgr in rows:
            u_status = u.status.value if hasattr(u.status, "value") else str(u.status)
            ct_en, _ = determine_call_tracking_status(u_status, u.plan_id, plans_with_call_sync)
            plan_obj = plans_map.get(u.plan_id) if u.plan_id else None
            dt_ist = to_ist(u.created_at)

            writer.writerow([
                u.id,
                neutralize_cell(u.full_name),
                neutralize_cell(u.email),
                neutralize_cell(u.phone or "", is_phone=True),
                neutralize_cell(desig.title if desig else ""),
                neutralize_cell(plan_obj["name"] if plan_obj else ""),
                neutralize_cell(mgr.full_name if mgr else ""),
                "Enabled" if ct_en else "Disabled",
                neutralize_cell(u_status),
                dt_ist.strftime("%Y-%m-%d %H:%M:%S") if dt_ist else "",
            ])

        return output.getvalue().encode("utf-8"), headers

    else:  # xlsx
        headers["Content-Type"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

        def build_xlsx_sync() -> bytes:
            import openpyxl
            wb = openpyxl.Workbook(write_only=True)
            ws = wb.create_sheet(title="Employees")
            ws.append(columns)

            for u, desig, mgr in rows:
                u_status = u.status.value if hasattr(u.status, "value") else str(u.status)
                ct_en, _ = determine_call_tracking_status(u_status, u.plan_id, plans_with_call_sync)
                plan_obj = plans_map.get(u.plan_id) if u.plan_id else None
                dt_ist = to_ist(u.created_at)

                ws.append([
                    u.id,
                    neutralize_cell(u.full_name),
                    neutralize_cell(u.email),
                    str(u.phone or ""),
                    neutralize_cell(desig.title if desig else ""),
                    neutralize_cell(plan_obj["name"] if plan_obj else ""),
                    neutralize_cell(mgr.full_name if mgr else ""),
                    "Enabled" if ct_en else "Disabled",
                    neutralize_cell(u_status),
                    dt_ist.strftime("%Y-%m-%d %H:%M:%S") if dt_ist else "",
                ])

            out = io.BytesIO()
            wb.save(out)
            return out.getvalue()

        xlsx_bytes = await asyncio.to_thread(build_xlsx_sync)
        return xlsx_bytes, headers


# ==============================================================================
# ROUTE 3: EMPLOYEE DETAILS
# ==============================================================================

async def get_employee_details(
    db: AsyncSession,
    master_db: AsyncSession,
    target_user: User,
) -> EmployeeDetailsResponse:
    plans = await get_plans_cached(master_db)
    plans_map = {p["id"]: p for p in plans}
    plans_with_call_sync = {
        p["id"] for p in plans if plan_has_feature(p.get("features", []), "call_sync")
    }

    # Direct reports count
    dr_stmt = select(func.count(User.id)).where(User.reports_to_user_id == target_user.id)
    direct_reports_count = int((await db.execute(dr_stmt)).scalar() or 0)

    # Last call at
    last_call_stmt = select(func.max(CallLog.call_timestamp)).where(CallLog.user_id == target_user.id)
    last_call_at = (await db.execute(last_call_stmt)).scalar_one_or_none()

    # Designation
    desig_brief = (
        DesignationBrief(id=target_user.designation.id, title=target_user.designation.title)
        if target_user.designation else None
    )

    # Plan
    plan_obj = plans_map.get(target_user.plan_id) if target_user.plan_id else None
    plan_brief = PlanBrief(id=plan_obj["id"], name=plan_obj["name"]) if plan_obj else None

    # Manager
    mgr_brief = None
    if target_user.manager:
        mgr_desig_title = (
            target_user.manager.designation.title
            if target_user.manager.designation else None
        )
        mgr_brief = ManagerBrief(
            id=target_user.manager.id,
            full_name=target_user.manager.full_name,
            designation_title=mgr_desig_title,
        )

    # Call Tracking
    u_status = target_user.status.value if hasattr(target_user.status, "value") else str(target_user.status)
    u_role = target_user.role.value if hasattr(target_user.role, "value") else str(target_user.role)
    ct_en, ct_reason = determine_call_tracking_status(
        u_status, target_user.plan_id, plans_with_call_sync
    )

    return EmployeeDetailsResponse(
        id=target_user.id,
        system_id=target_user.id,
        full_name=target_user.full_name,
        email=target_user.email,
        phone=target_user.phone,
        company_phone=target_user.company_phone,
        personal_phone=target_user.personal_phone,
        role=u_role,
        master_duration_hours=target_user.master_duration_hours or 0,
        password_changed_at=target_user.password_changed_at,
        must_change_password=bool(target_user.must_change_password),
        status=u_status,
        created_at=target_user.created_at,
        designation=desig_brief,
        plan=plan_brief,
        reporting_manager=mgr_brief,
        direct_reports_count=direct_reports_count,
        call_tracking=CallTrackingInfo(enabled=ct_en, reason=ct_reason),
        last_call_at=last_call_at,
    )


# ==============================================================================
# ROUTE 4: EMPLOYEE OVERVIEW
# ==============================================================================

async def get_employee_overview(
    db: AsyncSession,
    employee_id: int,
    preset: str = "30d",
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
) -> EmployeeOverviewResponse:
    start_utc, end_utc, prev_start_utc, prev_end_utc, range_dict = resolve_employee_range(
        preset=preset, from_str=from_str, to_str=to_str
    )
    from_d = date.fromisoformat(range_dict["from"])
    to_d = date.fromisoformat(range_dict["to"])
    days = range_dict["days"]

    # 1. Current Period Aggregates (KPIs, Statuses, Types, Reasons) in a single grouped query
    current_agg_stmt = select(
        func.count(CallLog.id).label("total_calls"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered_calls"),
        func.count(CallLog.id).filter(
            and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        ).label("missed_calls"),
        func.coalesce(
            func.sum(CallLog.duration_seconds).filter(
                func.lower(CallLog.status).in_(["completed", "dropped"])
            ),
            0,
        ).label("talk_time_seconds"),
        func.count(CallLog.id).filter(func.lower(CallLog.direction) == "outgoing").label("outgoing_calls"),
        func.count(CallLog.id).filter(
            and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) != "missed")
        ).label("incoming_calls"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "no_answer").label("not_responded_calls"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "dropped").label("dropped_calls"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "failed").label("failed_calls"),
        func.count(CallLog.id).filter(func.lower(CallLog.not_connected_reason) == "busy").label("reason_busy"),
        func.count(CallLog.id).filter(func.lower(CallLog.not_connected_reason) == "switched_off").label("reason_switched_off"),
        func.count(CallLog.id).filter(func.lower(CallLog.not_connected_reason) == "not_answered").label("reason_not_answered"),
        func.count(CallLog.id).filter(func.lower(CallLog.not_connected_reason) == "unknown").label("reason_unknown"),
    ).where(
        CallLog.user_id == employee_id,
        CallLog.call_timestamp >= start_utc,
        CallLog.call_timestamp < end_utc,
    )
    cur_res = await db.execute(current_agg_stmt)
    cur_row = cur_res.one()

    tot_calls = int(cur_row.total_calls or 0)
    ans_calls = int(cur_row.answered_calls or 0)
    mis_calls = int(cur_row.missed_calls or 0)
    talk_sec = int(cur_row.talk_time_seconds or 0)
    avg_talk = compute_avg_talk_seconds(talk_sec, tot_calls)
    ans_rate = compute_rate_pct(ans_calls, tot_calls)
    mis_rate = compute_rate_pct(mis_calls, tot_calls)

    # 2. Previous Period Aggregates
    prev_agg_stmt = select(
        func.count(CallLog.id).label("total_calls"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered_calls"),
        func.count(CallLog.id).filter(
            and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        ).label("missed_calls"),
        func.coalesce(
            func.sum(CallLog.duration_seconds).filter(
                func.lower(CallLog.status).in_(["completed", "dropped"])
            ),
            0,
        ).label("talk_time_seconds"),
    ).where(
        CallLog.user_id == employee_id,
        CallLog.call_timestamp >= prev_start_utc,
        CallLog.call_timestamp < prev_end_utc,
    )
    prev_res = await db.execute(prev_agg_stmt)
    prev_row = prev_res.one()

    p_tot_calls = int(prev_row.total_calls or 0)
    p_ans_calls = int(prev_row.answered_calls or 0)
    p_mis_calls = int(prev_row.missed_calls or 0)
    p_talk_sec = int(prev_row.talk_time_seconds or 0)
    p_avg_talk = compute_avg_talk_seconds(p_talk_sec, p_tot_calls)
    p_ans_rate = compute_rate_pct(p_ans_calls, p_tot_calls)
    p_mis_rate = compute_rate_pct(p_mis_calls, p_tot_calls)

    kpis = KPIsResponse(
        total_calls=tot_calls,
        answered_calls=ans_calls,
        missed_calls=mis_calls,
        talk_time_seconds=talk_sec,
        avg_talk_seconds=avg_talk,
        answer_rate_pct=ans_rate,
        missed_rate_pct=mis_rate,
        previous=KPIData(
            total_calls=p_tot_calls,
            answered_calls=p_ans_calls,
            missed_calls=p_mis_calls,
            talk_time_seconds=p_talk_sec,
            avg_talk_seconds=p_avg_talk,
            answer_rate_pct=p_ans_rate,
            missed_rate_pct=p_mis_rate,
        ),
        delta_pct=KPIDeltaData(
            total_calls=compute_delta_pct(tot_calls, p_tot_calls),
            answered_calls=compute_delta_pct(ans_calls, p_ans_calls),
            missed_calls=compute_delta_pct(mis_calls, p_mis_calls),
            talk_time_seconds=compute_delta_pct(talk_sec, p_talk_sec),
            avg_talk_seconds=compute_delta_pct(avg_talk, p_avg_talk),
            answer_rate_pct=compute_delta_pct(ans_rate, p_ans_rate),
            missed_rate_pct=compute_delta_pct(mis_rate, p_mis_rate),
        ),
    )

    # 3. Trend Buckets
    bucket_type = "day" if days <= 31 else "week"
    trend_stmt = select(
        LocalDate(CallLog.call_timestamp).label("log_date"),
        func.count(CallLog.id).label("total"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered"),
        func.count(CallLog.id).filter(
            and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        ).label("missed"),
        func.coalesce(
            func.sum(CallLog.duration_seconds).filter(
                func.lower(CallLog.status).in_(["completed", "dropped"])
            ),
            0,
        ).label("talk_time"),
    ).where(
        CallLog.user_id == employee_id,
        CallLog.call_timestamp >= start_utc,
        CallLog.call_timestamp < end_utc,
    ).group_by(LocalDate(CallLog.call_timestamp))

    trend_rows = (await db.execute(trend_stmt)).all()
    # Map row by date string YYYY-MM-DD
    day_map: Dict[str, Dict[str, int]] = {}
    for r in trend_rows:
        d_str = str(r.log_date)
        day_map[d_str] = {
            "total": int(r.total or 0),
            "answered": int(r.answered or 0),
            "missed": int(r.missed or 0),
            "talk_time": int(r.talk_time or 0),
        }

    trend_points: List[TrendPointOverview] = []
    if bucket_type == "day":
        for d in build_day_buckets(from_d, to_d):
            ds = d.isoformat()
            vals = day_map.get(ds, {"total": 0, "answered": 0, "missed": 0, "talk_time": 0})
            trend_points.append(
                TrendPointOverview(
                    start=ds,
                    total=vals["total"],
                    answered=vals["answered"],
                    missed=vals["missed"],
                    talk_time_seconds=vals["talk_time"],
                )
            )
    else:  # week buckets starting on Monday
        week_buckets = build_week_buckets(from_d, to_d)
        week_map: Dict[str, Dict[str, int]] = {
            wb.isoformat(): {"total": 0, "answered": 0, "missed": 0, "talk_time": 0}
            for wb in week_buckets
        }
        for ds, vals in day_map.items():
            dt_obj = date.fromisoformat(ds)
            # Find matching Monday
            mon_obj = dt_obj - timedelta(days=dt_obj.weekday())
            mon_str = mon_obj.isoformat()
            if mon_str in week_map:
                week_map[mon_str]["total"] += vals["total"]
                week_map[mon_str]["answered"] += vals["answered"]
                week_map[mon_str]["missed"] += vals["missed"]
                week_map[mon_str]["talk_time"] += vals["talk_time"]

        for wb in week_buckets:
            ms = wb.isoformat()
            wvals = week_map[ms]
            trend_points.append(
                TrendPointOverview(
                    start=ms,
                    total=wvals["total"],
                    answered=wvals["answered"],
                    missed=wvals["missed"],
                    talk_time_seconds=wvals["talk_time"],
                )
            )

    trend = TrendOverviewResponse(bucket=bucket_type, points=trend_points)

    # 4. Type Distribution (outgoing, incoming, missed add up to total)
    out_cnt = int(cur_row.outgoing_calls or 0)
    inc_cnt = int(cur_row.incoming_calls or 0)  # incoming and not missed
    mis_cnt = int(cur_row.missed_calls or 0)    # incoming and missed

    type_dist = TypeDistribution(
        total=tot_calls,
        outgoing=CountPct(count=out_cnt, pct=compute_rate_pct(out_cnt, tot_calls)),
        incoming=CountPct(count=inc_cnt, pct=compute_rate_pct(inc_cnt, tot_calls)),
        missed=CountPct(count=mis_cnt, pct=compute_rate_pct(mis_cnt, tot_calls)),
    )

    # 5. Status Breakdown (adds up to total)
    not_resp_cnt = int(cur_row.not_responded_calls or 0)
    drop_cnt = int(cur_row.dropped_calls or 0)
    # Remaining unmapped or explicitly failed count
    failed_cnt = tot_calls - (ans_calls + mis_calls + not_resp_cnt + drop_cnt)
    if failed_cnt < 0:
        failed_cnt = int(cur_row.failed_calls or 0)

    status_breakdown = [
        StatusBreakdownItem(key="answered", count=ans_calls, pct=compute_rate_pct(ans_calls, tot_calls)),
        StatusBreakdownItem(key="missed", count=mis_calls, pct=compute_rate_pct(mis_calls, tot_calls)),
        StatusBreakdownItem(key="not_responded", count=not_resp_cnt, pct=compute_rate_pct(not_resp_cnt, tot_calls)),
        StatusBreakdownItem(key="dropped", count=drop_cnt, pct=compute_rate_pct(drop_cnt, tot_calls)),
        StatusBreakdownItem(key="failed", count=failed_cnt, pct=compute_rate_pct(failed_cnt, tot_calls)),
    ]

    # 6. Reasons
    reasons = NotConnectedReasons(
        busy=int(cur_row.reason_busy or 0),
        switched_off=int(cur_row.reason_switched_off or 0),
        not_answered=int(cur_row.reason_not_answered or 0),
        unknown=int(cur_row.reason_unknown or 0),
    )

    # 7. Top 5 Numbers (by total calls)
    top_stmt = (
        select(
            CallLog.phone_number,
            func.count(CallLog.id).label("calls"),
            func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered"),
            func.max(CallLog.call_timestamp).label("last_call_at"),
        )
        .where(
            CallLog.user_id == employee_id,
            CallLog.call_timestamp >= start_utc,
            CallLog.call_timestamp < end_utc,
        )
        .group_by(CallLog.phone_number)
        .order_by(desc("calls"), desc("last_call_at"))
        .limit(5)
    )
    top_rows = (await db.execute(top_stmt)).all()

    top_phones = {r.phone_number for r in top_rows if r.phone_number}
    top_contacts = await resolve_contact_names(db, top_phones)

    top_numbers = [
        TopNumberItem(
            phone_number=r.phone_number,
            contact_name=top_contacts.get(r.phone_number),
            calls=int(r.calls or 0),
            answered=int(r.answered or 0),
            last_call_at=r.last_call_at,
        )
        for r in top_rows
    ]

    # 8. Recent 5 Missed Calls
    missed_filter = and_(
        CallLog.user_id == employee_id,
        func.lower(CallLog.direction) == "incoming",
        func.lower(CallLog.status) == "missed",
        CallLog.call_timestamp >= start_utc,
        CallLog.call_timestamp < end_utc,
    )
    missed_stats_stmt = select(
        func.count(CallLog.id).label("total_missed"),
        func.count(CallLog.id).filter(~responded_anytime_expr(CallLog)).label("unresponded"),
    ).where(missed_filter)
    m_stats = (await db.execute(missed_stats_stmt)).one()

    recent_missed_stmt = (
        select(CallLog, responded_anytime_expr(CallLog).label("responded"))
        .where(missed_filter)
        .order_by(desc(CallLog.call_timestamp), desc(CallLog.id))
        .limit(5)
    )
    recent_m_rows = (await db.execute(recent_missed_stmt)).all()

    recent_phones = {log.phone_number for log, _ in recent_m_rows if log.phone_number}
    recent_contacts = await resolve_contact_names(db, recent_phones)

    recent_missed_items = [
        RecentMissedItem(
            id=log.id,
            phone_number=log.phone_number,
            contact_name=recent_contacts.get(log.phone_number),
            call_timestamp=log.call_timestamp,
            responded=bool(resp),
        )
        for log, resp in recent_m_rows
    ]

    recent_missed = RecentMissedResponse(
        total_missed=int(m_stats.total_missed or 0),
        unresponded=int(m_stats.unresponded or 0),
        items=recent_missed_items,
    )

    # 9. Talk Time Section (Extrema)
    longest_stmt = (
        select(CallLog)
        .where(
            CallLog.user_id == employee_id,
            CallLog.call_timestamp >= start_utc,
            CallLog.call_timestamp < end_utc,
            func.lower(CallLog.status) == "completed",
        )
        .order_by(desc(CallLog.duration_seconds), desc(CallLog.id))
        .limit(1)
    )
    longest_log = (await db.execute(longest_stmt)).scalar_one_or_none()

    shortest_stmt = (
        select(CallLog)
        .where(
            CallLog.user_id == employee_id,
            CallLog.call_timestamp >= start_utc,
            CallLog.call_timestamp < end_utc,
            func.lower(CallLog.status) == "completed",
            CallLog.duration_seconds > 0,
        )
        .order_by(asc(CallLog.duration_seconds), asc(CallLog.id))
        .limit(1)
    )
    shortest_log = (await db.execute(shortest_stmt)).scalar_one_or_none()

    longest_extrema = (
        TalkTimeExtrema(
            seconds=longest_log.duration_seconds,
            call_log_id=longest_log.id,
            call_timestamp=longest_log.call_timestamp,
            phone_number=longest_log.phone_number,
        )
        if longest_log else None
    )

    shortest_extrema = (
        TalkTimeExtrema(
            seconds=shortest_log.duration_seconds,
            call_log_id=shortest_log.id,
            call_timestamp=shortest_log.call_timestamp,
            phone_number=shortest_log.phone_number,
        )
        if shortest_log else None
    )

    talk_time_section = TalkTimeSection(
        total_seconds=talk_sec,
        avg_seconds=avg_talk,
        previous_avg_seconds=p_avg_talk,
        delta_pct=compute_delta_pct(avg_talk, p_avg_talk),
        longest=longest_extrema,
        shortest=shortest_extrema,
    )

    return EmployeeOverviewResponse(
        range=InsightsRangeInfo(**range_dict),
        kpis=kpis,
        trend=trend,
        type_distribution=type_dist,
        status_breakdown=status_breakdown,
        reasons=reasons,
        top_numbers=top_numbers,
        recent_missed=recent_missed,
        talk_time=talk_time_section,
    )


# ==============================================================================
# ROUTE 5: EMPLOYEE PERFORMANCE
# ==============================================================================

async def get_employee_performance(
    db: AsyncSession,
    employee_id: int,
    preset: str = "30d",
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    interval: str = "day",
) -> EmployeePerformanceResponse:
    start_utc, end_utc, prev_start_utc, prev_end_utc, range_dict = resolve_employee_range(
        preset=preset, from_str=from_str, to_str=to_str
    )
    from_d = date.fromisoformat(range_dict["from"])
    to_d = date.fromisoformat(range_dict["to"])
    clean_interval = (interval or "day").lower().strip()
    if clean_interval not in ("day", "week"):
        raise BadRequestError("interval must be 'day' or 'week'", code="VALIDATION_ERROR")

    # 1. KPIs (identical to overview)
    current_agg_stmt = select(
        func.count(CallLog.id).label("total_calls"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered_calls"),
        func.count(CallLog.id).filter(
            and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        ).label("missed_calls"),
        func.coalesce(
            func.sum(CallLog.duration_seconds).filter(
                func.lower(CallLog.status).in_(["completed", "dropped"])
            ),
            0,
        ).label("talk_time_seconds"),
    ).where(
        CallLog.user_id == employee_id,
        CallLog.call_timestamp >= start_utc,
        CallLog.call_timestamp < end_utc,
    )
    cur_row = (await db.execute(current_agg_stmt)).one()

    tot_calls = int(cur_row.total_calls or 0)
    ans_calls = int(cur_row.answered_calls or 0)
    mis_calls = int(cur_row.missed_calls or 0)
    talk_sec = int(cur_row.talk_time_seconds or 0)
    avg_talk = compute_avg_talk_seconds(talk_sec, tot_calls)
    ans_rate = compute_rate_pct(ans_calls, tot_calls)
    mis_rate = compute_rate_pct(mis_calls, tot_calls)

    prev_agg_stmt = select(
        func.count(CallLog.id).label("total_calls"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered_calls"),
        func.count(CallLog.id).filter(
            and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        ).label("missed_calls"),
        func.coalesce(
            func.sum(CallLog.duration_seconds).filter(
                func.lower(CallLog.status).in_(["completed", "dropped"])
            ),
            0,
        ).label("talk_time_seconds"),
    ).where(
        CallLog.user_id == employee_id,
        CallLog.call_timestamp >= prev_start_utc,
        CallLog.call_timestamp < prev_end_utc,
    )
    prev_row = (await db.execute(prev_agg_stmt)).one()

    p_tot_calls = int(prev_row.total_calls or 0)
    p_ans_calls = int(prev_row.answered_calls or 0)
    p_mis_calls = int(prev_row.missed_calls or 0)
    p_talk_sec = int(prev_row.talk_time_seconds or 0)
    p_avg_talk = compute_avg_talk_seconds(p_talk_sec, p_tot_calls)
    p_ans_rate = compute_rate_pct(p_ans_calls, p_tot_calls)
    p_mis_rate = compute_rate_pct(p_mis_calls, p_tot_calls)

    kpis = KPIsResponse(
        total_calls=tot_calls,
        answered_calls=ans_calls,
        missed_calls=mis_calls,
        talk_time_seconds=talk_sec,
        avg_talk_seconds=avg_talk,
        answer_rate_pct=ans_rate,
        missed_rate_pct=mis_rate,
        previous=KPIData(
            total_calls=p_tot_calls,
            answered_calls=p_ans_calls,
            missed_calls=p_mis_calls,
            talk_time_seconds=p_talk_sec,
            avg_talk_seconds=p_avg_talk,
            answer_rate_pct=p_ans_rate,
            missed_rate_pct=p_mis_rate,
        ),
        delta_pct=KPIDeltaData(
            total_calls=compute_delta_pct(tot_calls, p_tot_calls),
            answered_calls=compute_delta_pct(ans_calls, p_ans_calls),
            missed_calls=compute_delta_pct(mis_calls, p_mis_calls),
            talk_time_seconds=compute_delta_pct(talk_sec, p_talk_sec),
            avg_talk_seconds=compute_delta_pct(avg_talk, p_avg_talk),
            answer_rate_pct=compute_delta_pct(ans_rate, p_ans_rate),
            missed_rate_pct=compute_delta_pct(mis_rate, p_mis_rate),
        ),
    )

    # 2. Performance Trend
    trend_stmt = select(
        LocalDate(CallLog.call_timestamp).label("log_date"),
        func.count(CallLog.id).label("total"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered"),
        func.count(CallLog.id).filter(
            and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        ).label("missed"),
    ).where(
        CallLog.user_id == employee_id,
        CallLog.call_timestamp >= start_utc,
        CallLog.call_timestamp < end_utc,
    ).group_by(LocalDate(CallLog.call_timestamp))

    trend_rows = (await db.execute(trend_stmt)).all()
    day_map: Dict[str, Dict[str, int]] = {}
    for r in trend_rows:
        d_str = str(r.log_date)
        day_map[d_str] = {
            "total": int(r.total or 0),
            "answered": int(r.answered or 0),
            "missed": int(r.missed or 0),
        }

    points: List[TrendPointPerformance] = []
    if clean_interval == "day":
        for d in build_day_buckets(from_d, to_d):
            ds = d.isoformat()
            vals = day_map.get(ds, {"total": 0, "answered": 0, "missed": 0})
            points.append(
                TrendPointPerformance(
                    start=ds,
                    total=vals["total"],
                    answered=vals["answered"],
                    missed=vals["missed"],
                )
            )
    else:  # week
        week_buckets = build_week_buckets(from_d, to_d)
        week_map: Dict[str, Dict[str, int]] = {
            wb.isoformat(): {"total": 0, "answered": 0, "missed": 0}
            for wb in week_buckets
        }
        for ds, vals in day_map.items():
            dt_obj = date.fromisoformat(ds)
            mon_obj = dt_obj - timedelta(days=dt_obj.weekday())
            mon_str = mon_obj.isoformat()
            if mon_str in week_map:
                week_map[mon_str]["total"] += vals["total"]
                week_map[mon_str]["answered"] += vals["answered"]
                week_map[mon_str]["missed"] += vals["missed"]

        for wb in week_buckets:
            ms = wb.isoformat()
            wvals = week_map[ms]
            points.append(
                TrendPointPerformance(
                    start=ms,
                    total=wvals["total"],
                    answered=wvals["answered"],
                    missed=wvals["missed"],
                )
            )

    trend = TrendPerformanceResponse(interval=clean_interval, points=points)

    # 3. By Call Type (outgoing vs incoming; unanswered = status in (missed, no_answer))
    type_stmt = select(
        func.lower(CallLog.direction).label("direction"),
        func.count(CallLog.id).label("total"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered"),
        func.count(CallLog.id).filter(func.lower(CallLog.status).in_(["missed", "no_answer"])).label("unanswered"),
        func.coalesce(
            func.sum(CallLog.duration_seconds).filter(
                func.lower(CallLog.status).in_(["completed", "dropped"])
            ),
            0,
        ).label("talk_time"),
    ).where(
        CallLog.user_id == employee_id,
        CallLog.call_timestamp >= start_utc,
        CallLog.call_timestamp < end_utc,
    ).group_by(func.lower(CallLog.direction))

    type_rows = (await db.execute(type_stmt)).all()
    type_data: Dict[str, Dict[str, int]] = {}
    for r in type_rows:
        dir_name = str(r.direction or "").lower().strip()
        type_data[dir_name] = {
            "total": int(r.total or 0),
            "answered": int(r.answered or 0),
            "unanswered": int(r.unanswered or 0),
            "talk_time": int(r.talk_time or 0),
        }

    by_call_type: List[CallTypePerformanceItem] = []
    for d_key in ("outgoing", "incoming"):
        v = type_data.get(d_key, {"total": 0, "answered": 0, "unanswered": 0, "talk_time": 0})
        t = v["total"]
        ans = v["answered"]
        by_call_type.append(
            CallTypePerformanceItem(
                type=d_key,
                total=t,
                answered=ans,
                unanswered=v["unanswered"],
                answer_rate_pct=compute_rate_pct(ans, t),
                avg_talk_seconds=compute_avg_talk_seconds(v["talk_time"], t),
            )
        )

    # 4. Recent Days (newest 7 days of the range, zero-filled, newest first)
    # The 7 days ending at to_d, but bounded at from_d
    all_days = build_day_buckets(from_d, to_d)
    newest_7_days = list(reversed(all_days[-7:]))

    # Daily aggregation for avg talk time and counts
    recent_stmt = select(
        LocalDate(CallLog.call_timestamp).label("log_date"),
        func.count(CallLog.id).label("total"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered"),
        func.count(CallLog.id).filter(
            and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        ).label("missed"),
        func.coalesce(
            func.sum(CallLog.duration_seconds).filter(
                func.lower(CallLog.status).in_(["completed", "dropped"])
            ),
            0,
        ).label("talk_time"),
    ).where(
        CallLog.user_id == employee_id,
        CallLog.call_timestamp >= start_utc,
        CallLog.call_timestamp < end_utc,
    ).group_by(LocalDate(CallLog.call_timestamp))

    recent_rows = (await db.execute(recent_stmt)).all()
    rec_day_map: Dict[str, Dict[str, int]] = {}
    for r in recent_rows:
        ds = str(r.log_date)
        rec_day_map[ds] = {
            "total": int(r.total or 0),
            "answered": int(r.answered or 0),
            "missed": int(r.missed or 0),
            "talk_time": int(r.talk_time or 0),
        }

    recent_days: List[RecentDayPerformanceItem] = []
    for d in newest_7_days:
        ds = d.isoformat()
        vals = rec_day_map.get(ds, {"total": 0, "answered": 0, "missed": 0, "talk_time": 0})
        t = vals["total"]
        recent_days.append(
            RecentDayPerformanceItem(
                date=ds,
                total=t,
                answered=vals["answered"],
                missed=vals["missed"],
                avg_talk_seconds=compute_avg_talk_seconds(vals["talk_time"], t),
            )
        )

    return EmployeePerformanceResponse(
        range=InsightsRangeInfo(**range_dict),
        kpis=kpis,
        trend=trend,
        by_call_type=by_call_type,
        recent_days=recent_days,
    )


# ==============================================================================
# ROUTE 6: EMPLOYEE CALL LOGS
# ==============================================================================

async def get_employee_call_logs(
    db: AsyncSession,
    employee_id: int,
    preset: str = "30d",
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    direction: Optional[str] = None,
    status: Optional[str] = None,
    call_source: Optional[str] = None,
    response_status: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
    include_summary: bool = True,
) -> EmployeeCallLogsResponse:
    start_utc, end_utc, _, _, range_dict = resolve_employee_range(
        preset=preset, from_str=from_str, to_str=to_str
    )

    # 1. Summary (only when include_summary is True; ignores filters & search, uses only range)
    summary_data = None
    if include_summary:
        missed_cond = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        sum_stmt = select(
            func.count(CallLog.id).label("total"),
            func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered"),
            func.count(CallLog.id).filter(missed_cond).label("missed"),
            func.count(CallLog.id).filter(func.lower(CallLog.status) == "dropped").label("dropped"),
            func.count(CallLog.id).filter(func.lower(CallLog.status) == "no_answer").label("not_responded"),
            func.count(CallLog.id).filter(func.lower(CallLog.status) == "failed").label("failed"),
            func.count(CallLog.id).filter(and_(missed_cond, responded_anytime_expr(CallLog))).label("responded"),
        ).where(
            CallLog.user_id == employee_id,
            CallLog.call_timestamp >= start_utc,
            CallLog.call_timestamp < end_utc,
        )
        s_row = (await db.execute(sum_stmt)).one()
        s_tot = int(s_row.total or 0)
        s_ans = int(s_row.answered or 0)
        s_mis = int(s_row.missed or 0)
        s_drp = int(s_row.dropped or 0)
        s_not = int(s_row.not_responded or 0)
        s_fld = s_tot - (s_ans + s_mis + s_drp + s_not)
        if s_fld < 0:
            s_fld = int(s_row.failed or 0)
        s_resp = int(s_row.responded or 0)
        s_unresp = max(0, s_mis - s_resp)

        summary_data = CallLogSummary(
            total=s_tot,
            answered=s_ans,
            missed=s_mis,
            dropped=s_drp,
            not_responded=s_not,
            failed=s_fld,
            responded_calls=s_resp,
            unresponded_calls=s_unresp,
            pct_of_total=CallLogSummaryPct(
                answered=compute_rate_pct(s_ans, s_tot),
                missed=compute_rate_pct(s_mis, s_tot),
                dropped=compute_rate_pct(s_drp, s_tot),
                not_responded=compute_rate_pct(s_not, s_tot),
                failed=compute_rate_pct(s_fld, s_tot),
                responded=compute_rate_pct(s_resp, s_tot),
                unresponded=compute_rate_pct(s_unresp, s_tot),
            ),
        )

    # 2. Build Filtered Query
    conditions = [
        CallLog.user_id == employee_id,
        CallLog.call_timestamp >= start_utc,
        CallLog.call_timestamp < end_utc,
    ]

    if direction:
        conditions.append(func.lower(CallLog.direction) == direction.strip().lower())

    if status:
        st_clean = status.strip().lower()
        if st_clean == "missed":
            conditions.append(
                and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
            )
        else:
            conditions.append(func.lower(CallLog.status) == st_clean)

    if call_source:
        conditions.append(func.lower(CallLog.call_source) == call_source.strip().lower())

    if response_status:
        rs = response_status.strip().lower()
        missed_cond = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        if rs == "responded":
            conditions.append(and_(missed_cond, responded_anytime_expr(CallLog)))
        elif rs == "unresponded":
            conditions.append(and_(missed_cond, ~responded_anytime_expr(CallLog)))

    if response_status:
        rs = response_status.strip().lower()
        missed_cond = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        if rs == "responded":
            conditions.append(and_(missed_cond, responded_anytime_expr(CallLog)))
        elif rs == "unresponded":
            conditions.append(and_(missed_cond, ~responded_anytime_expr(CallLog)))

    if search:
        s = search.strip()
        # ignore searches shorter than 3 characters
        if len(s) >= 3:
            # Match digits contains on phone_number
            or_clauses = [CallLog.phone_number.ilike(f"%{s}%")]

            # Match lead name: find lead phones first, then phone_number IN (...)
            lead_stmt = select(Lead.phone).distinct().where(
                or_(
                    Lead.first_name.ilike(f"%{s}%"),
                    Lead.last_name.ilike(f"%{s}%"),
                    func.concat(Lead.first_name, " ", func.coalesce(Lead.last_name, "")).ilike(f"%{s}%"),
                )
            )
            lead_phones = (await db.execute(lead_stmt)).scalars().all()
            if lead_phones:
                or_clauses.append(CallLog.phone_number.in_(lead_phones))

            conditions.append(or_(*or_clauses))

    # Count matching
    count_stmt = select(func.count(CallLog.id)).where(*conditions)
    total_count = int((await db.execute(count_stmt)).scalar() or 0)
    total_pages = (total_count + page_size - 1) // page_size if total_count > 0 else 0

    # Paged query (order: call_timestamp desc, id desc)
    resp_col = responded_anytime_expr(CallLog).label("is_responded")
    items_stmt = (
        select(CallLog, resp_col)
        .where(*conditions)
        .order_by(desc(CallLog.call_timestamp), desc(CallLog.id))
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await db.execute(items_stmt)).all()

    # Lookups for current page
    page_phones = {log.phone_number for log, _ in rows if log.phone_number}
    page_contacts = await resolve_contact_names(db, page_phones)

    page_sids = {log.system_call_id for log, _ in rows if log.system_call_id}
    page_dialer = await resolve_dialer_notes_and_dispositions(db, page_sids)

    items: List[CallLogItem] = []
    for log, is_resp in rows:
        # Notes & disposition from DialerCallLog if present
        dialer_info = page_dialer.get(log.system_call_id, (None, None))
        notes = dialer_info[0]
        disposition = dialer_info[1]

        # has_recording boolean: Never return recording_url
        has_rec = bool(log.recording_url and log.recording_url.strip())

        is_missed = (log.direction or "").lower() == "incoming" and (log.status or "").lower() == "missed"
        responded_val = bool(is_resp) if is_missed else None

        items.append(
            CallLogItem(
                id=log.id,
                call_timestamp=log.call_timestamp,
                phone_number=log.phone_number,
                contact_name=page_contacts.get(log.phone_number),
                direction=log.direction,
                status=log.status,
                duration_seconds=log.duration_seconds or 0,
                call_source=log.call_source,
                not_connected_reason=log.not_connected_reason,
                notes=notes,
                disposition=disposition,
                has_recording=has_rec,
                responded=responded_val,
            )
        )

    return EmployeeCallLogsResponse(
        range=InsightsRangeInfo(**range_dict),
        summary=summary_data,
        items=items,
        page=page,
        page_size=page_size,
        total_count=total_count,
        total_pages=total_pages,
    )


# ==============================================================================
# ROUTE 7: EXPORT EMPLOYEE CALL LOGS
# ==============================================================================

async def export_employee_call_logs(
    db: AsyncSession,
    current_user_id: int,
    employee_id: int,
    fmt: str = "csv",
    preset: str = "30d",
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    direction: Optional[str] = None,
    status: Optional[str] = None,
    call_source: Optional[str] = None,
    response_status: Optional[str] = None,
    search: Optional[str] = None,
) -> Tuple[Any, Dict[str, str]]:
    clean_fmt = (fmt or "csv").lower().strip()
    if clean_fmt not in ("csv", "xlsx", "pdf"):
        raise BadRequestError("Format must be 'csv', 'xlsx', or 'pdf'", code="VALIDATION_ERROR")

    # Rate limiting
    if not export_rate_limiter.is_allowed(current_user_id):
        raise RateLimitError(
            "Export rate limit exceeded. Maximum 5 exports per minute.",
            code="RATE_LIMITED",
        )

    start_utc, end_utc, _, _, range_dict = resolve_employee_range(
        preset=preset, from_str=from_str, to_str=to_str
    )

    conditions = [
        CallLog.user_id == employee_id,
        CallLog.call_timestamp >= start_utc,
        CallLog.call_timestamp < end_utc,
    ]

    if direction:
        conditions.append(func.lower(CallLog.direction) == direction.strip().lower())

    if status:
        st_clean = status.strip().lower()
        if st_clean == "missed":
            conditions.append(
                and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
            )
        else:
            conditions.append(func.lower(CallLog.status) == st_clean)

    if call_source:
        conditions.append(func.lower(CallLog.call_source) == call_source.strip().lower())

    if response_status:
        rs = response_status.strip().lower()
        missed_cond = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        if rs == "responded":
            conditions.append(and_(missed_cond, responded_anytime_expr(CallLog)))
        elif rs == "unresponded":
            conditions.append(and_(missed_cond, ~responded_anytime_expr(CallLog)))

    if response_status:
        rs = response_status.strip().lower()
        missed_cond = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        if rs == "responded":
            conditions.append(and_(missed_cond, responded_anytime_expr(CallLog)))
        elif rs == "unresponded":
            conditions.append(and_(missed_cond, ~responded_anytime_expr(CallLog)))

    if search:
        s = search.strip()
        if len(s) >= 3:
            or_clauses = [CallLog.phone_number.ilike(f"%{s}%")]
            lead_stmt = select(Lead.phone).distinct().where(
                or_(
                    Lead.first_name.ilike(f"%{s}%"),
                    Lead.last_name.ilike(f"%{s}%"),
                    func.concat(Lead.first_name, " ", func.coalesce(Lead.last_name, "")).ilike(f"%{s}%"),
                )
            )
            lead_phones = (await db.execute(lead_stmt)).scalars().all()
            if lead_phones:
                or_clauses.append(CallLog.phone_number.in_(lead_phones))
            conditions.append(or_(*or_clauses))

    # Caps
    cap = 2000 if clean_fmt == "pdf" else 50000
    count_stmt = select(func.count(CallLog.id)).where(*conditions)
    total_matching = int((await db.execute(count_stmt)).scalar() or 0)
    is_truncated = total_matching > cap

    # Fetch rows
    resp_col = responded_anytime_expr(CallLog).label("is_responded")
    stmt = (
        select(CallLog, resp_col)
        .where(*conditions)
        .order_by(desc(CallLog.call_timestamp), desc(CallLog.id))
        .limit(cap)
    )
    rows = (await db.execute(stmt)).all()

    # Lookups for exported rows
    export_phones = {log.phone_number for log, _ in rows if log.phone_number}
    export_contacts = await resolve_contact_names(db, export_phones)

    export_sids = {log.system_call_id for log, _ in rows if log.system_call_id}
    export_dialer = await resolve_dialer_notes_and_dispositions(db, export_sids)

    # Audit Row
    audit_entry = AuditLog(
        user_id=current_user_id,
        action="export_employee_calls",
        details={
            "employee_id": employee_id,
            "format": clean_fmt,
            "range": preset,
            "row_count": min(total_matching, cap),
            "total_matching": total_matching,
            "truncated": is_truncated,
        },
        created_at=now_ist(),
    )
    db.add(audit_entry)
    await db.commit()

    filename = f"calls_{employee_id}_{now_ist().strftime('%Y%m%d_%H%M%S')}.{clean_fmt}"
    headers = {
        "Content-Disposition": f'attachment; filename="{filename}"',
    }
    if is_truncated:
        headers["X-Export-Truncated"] = "true"
        headers["X-Export-Total"] = str(total_matching)

    columns = [
        "Date (Times in IST)",
        "Time (Times in IST)",
        "Number",
        "Name",
        "Direction",
        "Status",
        "Duration (hh:mm:ss)",
        "Source",
        "Notes",
        "Disposition",
        "Has recording",
        "Responded",
    ]

    # 1. CSV EXPORT
    if clean_fmt == "csv":
        headers["Content-Type"] = "text/csv; charset=utf-8"
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(columns)

        for log, is_resp in rows:
            dt_ist = to_ist(log.call_timestamp)
            sec = log.duration_seconds or 0
            dur_str = f"{sec // 3600:02d}:{(sec % 3600) // 60:02d}:{sec % 60:02d}"
            c_name = export_contacts.get(log.phone_number, "")
            d_notes, d_disp = export_dialer.get(log.system_call_id, ("", ""))
            has_rec = "Yes" if bool(log.recording_url and log.recording_url.strip()) else "No"
            is_missed = (log.direction or "").lower() == "incoming" and (log.status or "").lower() == "missed"
            resp_str = ("Yes" if is_resp else "No") if is_missed else "-"

            writer.writerow([
                dt_ist.strftime("%Y-%m-%d") if dt_ist else "",
                dt_ist.strftime("%H:%M:%S") if dt_ist else "",
                neutralize_cell(log.phone_number, is_phone=True),
                neutralize_cell(c_name),
                neutralize_cell(log.direction),
                neutralize_cell(log.status),
                dur_str,
                neutralize_cell(log.call_source or "manual"),
                neutralize_cell(d_notes or ""),
                neutralize_cell(d_disp or ""),
                has_rec,
                resp_str,
            ])

        return output.getvalue().encode("utf-8"), headers

    # 2. XLSX EXPORT
    elif clean_fmt == "xlsx":
        headers["Content-Type"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

        def build_xlsx_sync() -> bytes:
            import openpyxl
            wb = openpyxl.Workbook(write_only=True)
            ws = wb.create_sheet(title="Call Logs")
            ws.append(columns)

            for log, is_resp in rows:
                dt_ist = to_ist(log.call_timestamp)
                sec = log.duration_seconds or 0
                dur_str = f"{sec // 3600:02d}:{(sec % 3600) // 60:02d}:{sec % 60:02d}"
                c_name = export_contacts.get(log.phone_number, "")
                d_notes, d_disp = export_dialer.get(log.system_call_id, ("", ""))
                has_rec = "Yes" if bool(log.recording_url and log.recording_url.strip()) else "No"
                is_missed = (log.direction or "").lower() == "incoming" and (log.status or "").lower() == "missed"
                resp_str = ("Yes" if is_resp else "No") if is_missed else "-"

                ws.append([
                    dt_ist.strftime("%Y-%m-%d") if dt_ist else "",
                    dt_ist.strftime("%H:%M:%S") if dt_ist else "",
                    str(log.phone_number),
                    neutralize_cell(c_name),
                    neutralize_cell(log.direction),
                    neutralize_cell(log.status),
                    dur_str,
                    neutralize_cell(log.call_source or "manual"),
                    neutralize_cell(d_notes or ""),
                    neutralize_cell(d_disp or ""),
                    has_rec,
                    resp_str,
                ])

            out = io.BytesIO()
            wb.save(out)
            return out.getvalue()

        xlsx_bytes = await asyncio.to_thread(build_xlsx_sync)
        return xlsx_bytes, headers

    # 3. PDF EXPORT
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
                leftMargin=20,
                rightMargin=20,
                topMargin=20,
                bottomMargin=20,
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
                leading=12,
                textColor=colors.HexColor("#374151"),
            )
            note_style = ParagraphStyle(
                "PdfNote",
                parent=styles["Normal"],
                fontSize=8,
                leading=12,
                textColor=colors.HexColor("#B91C1C"),
                fontName="Helvetica-Bold",
            )

            elements = [
                Paragraph("<b>LeadLens Employee Call History - Times in IST</b>", title_style),
                Spacer(1, 4),
                Paragraph(
                    f"<b>Employee ID:</b> {employee_id} &nbsp;|&nbsp; <b>Range:</b> {range_dict['from']} to {range_dict['to']} (Times in IST) &nbsp;|&nbsp; <b>Total:</b> {total_matching}",
                    sub_style,
                ),
                Spacer(1, 6),
            ]

            if is_truncated:
                elements.append(
                    Paragraph(
                        f"Showing newest 2,000 of {total_matching} records. Use CSV export for full data.",
                        note_style,
                    )
                )
                elements.append(Spacer(1, 6))

            table_data = [[
                "Date",
                "Time",
                "Number",
                "Name",
                "Direction",
                "Status",
                "Duration",
                "Source",
                "Notes",
                "Disp",
                "Rec",
                "Resp",
            ]]

            for log, is_resp in rows[:2000]:
                dt_ist = to_ist(log.call_timestamp)
                sec = log.duration_seconds or 0
                dur_str = f"{sec // 3600:02d}:{(sec % 3600) // 60:02d}:{sec % 60:02d}"
                c_name = export_contacts.get(log.phone_number, "")
                d_notes, d_disp = export_dialer.get(log.system_call_id, ("", ""))
                has_rec = "Yes" if bool(log.recording_url and log.recording_url.strip()) else "No"
                is_missed = (log.direction or "").lower() == "incoming" and (log.status or "").lower() == "missed"
                resp_str = ("Yes" if is_resp else "No") if is_missed else "-"

                table_data.append([
                    dt_ist.strftime("%Y-%m-%d") if dt_ist else "",
                    dt_ist.strftime("%H:%M:%S") if dt_ist else "",
                    str(log.phone_number),
                    str(c_name)[:15],
                    str(log.direction)[:8],
                    str(log.status)[:10],
                    dur_str,
                    str(log.call_source or "manual")[:8],
                    str(d_notes or "")[:15],
                    str(d_disp or "")[:12],
                    has_rec,
                    resp_str,
                ])

            t = Table(table_data, repeatRows=1)
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F3F4F6")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#111827")),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
                ("TOPPADDING", (0, 0), (-1, -1), 2),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F9FAFB")]),
            ]))
            elements.append(t)
            doc.build(elements)
            return buf.getvalue(), headers


# ==============================================================================
# ROUTE 8: RECORDING PLAYBACK / DOWNLOAD
# ==============================================================================

async def get_call_recording(
    db: AsyncSession,
    current_user_id: int,
    allowed_user_ids: Optional[List[int]],
    call_log_id: int,
    download: bool = False,
) -> RecordingResponse:
    # 1. Fetch CallLog
    stmt = select(CallLog).where(CallLog.id == call_log_id)
    res = await db.execute(stmt)
    call_log = res.scalar_one_or_none()
    if not call_log:
        raise NotFoundError(f"Call log ID {call_log_id} not found", code="NOT_FOUND")

    # 2. Scope check: Call owner must be in allowed_user_ids
    if allowed_user_ids is not None and call_log.user_id not in allowed_user_ids:
        raise ForbiddenError(
            f"You do not have permission to access recording for user {call_log.user_id}",
            code="PERMISSION_DENIED",
        )

    # 3. Check recording URL existence
    if not call_log.recording_url or not call_log.recording_url.strip():
        raise NotFoundError(
            f"No audio recording found for call log {call_log_id}",
            code="NOT_FOUND",
        )

    # 4. Fetch call owner employee
    user_stmt = select(User).where(User.id == call_log.user_id)
    emp = (await db.execute(user_stmt)).scalar_one_or_none()
    emp_brief = EmployeeBrief(
        id=call_log.user_id,
        full_name=emp.full_name if emp else f"User {call_log.user_id}",
    )

    # 5. Generate secure temporary read SAS URL (expires in 300 seconds)
    download_filename = (
        f"recording_{call_log_id}_{call_log.user_id}.mp4" if download else None
    )
    expires_in_sec = 300
    temp_url = storage_service.generate_read_url(
        call_log.recording_url,
        expires_in=expires_in_sec,
        download_name=download_filename,
    )
    expires_at_dt = now_ist() + timedelta(seconds=expires_in_sec)

    # 6. Write AuditLog row
    action = "recording_downloaded" if download else "recording_played"
    audit_entry = AuditLog(
        user_id=current_user_id,
        action=action,
        details={
            "entity": "call_log",
            "entity_id": call_log_id,
            "call_log_id": call_log_id,
            "download": download,
        },
        created_at=now_ist(),
    )
    db.add(audit_entry)
    await db.commit()

    return RecordingResponse(
        call_log_id=call_log.id,
        url=temp_url,
        expires_at=expires_at_dt,
        content_type="audio/mp4",
        duration_seconds=call_log.duration_seconds or 0,
        employee=emp_brief,
    )
