import zoneinfo
from datetime import datetime, date, time, timedelta, timezone
from typing import Optional, List, Dict, Any, Set, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_, distinct, text, case, literal, exists, desc, asc, not_
from app.shared.phone import normalize_phone_number
import re
from sqlalchemy.orm import aliased

from app.modules.call_sync.models import CallLog
from app.modules.tenant_users.models import User, TenantUserStatus, UserRole
from app.modules.hierarchy.models import Designation
from app.modules.hierarchy.service import get_subtree_user_ids
from app.modules.autodialer.models import (
    OrgSetting,
    DialerCallLog,
    DialerSession,
    Lead,
    Campaign,
    CampaignAgent,
    CampaignType,
    CampaignStatus,
    CallCategory,
    NotConnectedSubReason,
    InvalidSubReason,
    LeadStatus,
    CallDisposition,
    SessionStatus,
)
from app.shared.exceptions import ValidationError, ForbiddenError
from app.modules.dashboard.schemas import (
    MAX_DASHBOARD_DAYS,
    DateRangeInfo,
    DashboardMetrics,
    DeltaPct,
    RatesInfo,
    SummarySeries,
    SummaryResponse,
    TrendPoint,
    TrendResponse,
    OutcomesResponse,
    HourlyPoint,
    HourlyResponse,
    DirectionCounts,
    RecoveryCounts,
    RatioRecoveryResponse,
    DesignationFilterItem,
    ManagerFilterItem,
    EmployeeFilterItem,
    FiltersResponse,
    RegistryDateRange,
    EmployeeRegistryItem,
    EmployeeRegistryPagination,
    EmployeeRegistrySummary,
    EmployeeRegistryResponse,
    AutodialerCards,
    AutodialerDailyTrendPoint,
    AutodialerDispositionBreakdown,
    AutodialerTelecomReasonBreakdown,
    AutodialerHourlyPoint,
    AutodialerGraphs,
    AutodialerCampaignOption,
    AutodialerAnalyticsResponse,
    AutodialerAgentPerformanceItem,
    AutodialerAgentReportSummary,
    AutodialerAgentReportPagination,
    AutodialerAgentReportResponse,
    AutodialerCallItem,
    AutodialerCallDrilldownSummary,
    AutodialerCallDrilldownResponse,
    AutodialerWarriorDrilldownItem,
    AutodialerWarriorDrilldownSummary,
    AutodialerWarriorDrilldownResponse,
    AutodialerUserLeadPipelineItem,
    AutodialerLeadsDrilldownSummary,
    AutodialerLeadsDrilldownResponse,
    DrilldownEmployeeBrief,
    DrilldownLeadBrief,
    DrilldownCampaignBrief,
    DrilldownColleagueBrief,
    DrilldownOutcomeInfo,
    DashboardCallItem,
    DashboardCallSummaryCounts,
    DashboardCallDrilldownResponse,
    ActiveAgentItem,
    ActiveAgentsDrilldownSummary,
    ActiveAgentsPagination,
    ActiveAgentsDrilldownResponse,
)
from app.modules.calling_analytics.service import (
    batch_resolve_leads,
    batch_resolve_colleagues,
    batch_resolve_dialer_logs,
)
from app.modules.calling_analytics.outcomes import derive_outcome



def parse_and_validate_dates(from_str: str, to_str: str) -> Tuple[date, date, int]:
    try:
        from_date = date.fromisoformat(from_str)
        to_date = date.fromisoformat(to_str)
    except ValueError:
        raise ValidationError("Invalid date format. Expected YYYY-MM-DD", code="VALIDATION_ERROR")

    if to_date < from_date:
        raise ValidationError("to date must be greater than or equal to from date", code="VALIDATION_ERROR")

    days = (to_date - from_date).days + 1
    if days > MAX_DASHBOARD_DAYS:
        raise ValidationError(f"Date range cannot exceed {MAX_DASHBOARD_DAYS} days", code="VALIDATION_ERROR")

    return from_date, to_date, days


def get_utc_window(from_date: date, to_date: date, org_tz: str) -> Tuple[datetime, datetime]:
    tz = zoneinfo.ZoneInfo(org_tz)
    local_start = datetime.combine(from_date, time.min, tzinfo=tz)
    local_end = datetime.combine(to_date + timedelta(days=1), time.min, tzinfo=tz)
    return local_start.astimezone(timezone.utc), local_end.astimezone(timezone.utc)


async def resolve_effective_user_ids(
    db: AsyncSession,
    allowed_user_ids: Optional[List[int]],
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    user_id: Optional[int] = None,
) -> Tuple[Optional[Set[int]], bool]:
    """
    Computes effective user IDs intersection: allowed ∩ designation members ∩ subtree(manager_id) ∩ {user_id}.
    Returns (effective_ids_set_or_none, is_empty_flag).
    If caller's scope allowed_user_ids is provided and user_id/manager_id is outside it, raises ForbiddenError (403).
    """
    allowed_set: Optional[Set[int]] = set(allowed_user_ids) if allowed_user_ids is not None else None

    # 1. Validate user_id against allowed scope
    if user_id is not None:
        if allowed_set is not None and user_id not in allowed_set:
            raise ForbiddenError(f"User ID {user_id} is outside your permitted access scope", code="PERMISSION_DENIED")

    # 2. Validate manager_id against allowed scope
    if manager_id is not None:
        if allowed_set is not None and manager_id not in allowed_set:
            raise ForbiddenError(f"Manager ID {manager_id} is outside your permitted access scope", code="PERMISSION_DENIED")

    # Build component sets
    user_set: Optional[Set[int]] = {user_id} if user_id is not None else None

    manager_set: Optional[Set[int]] = None
    if manager_id is not None:
        sub_ids = await get_subtree_user_ids(db, manager_id)
        manager_set = set(sub_ids)

    designation_set: Optional[Set[int]] = None
    if designation_id is not None:
        res = await db.execute(select(User.id).where(User.designation_id == designation_id))
        designation_set = set(res.scalars().all())

    # Perform intersection
    result_set: Optional[Set[int]] = allowed_set

    for s in [user_set, manager_set, designation_set]:
        if s is not None:
            if result_set is None:
                result_set = set(s)
            else:
                result_set = result_set.intersection(s)

    if result_set is not None and len(result_set) == 0:
        return set(), True

    return result_set, False


async def get_total_agents(db: AsyncSession, effective_ids: Optional[Set[int]]) -> int:
    stmt = select(func.count(User.id)).where(
        User.status == TenantUserStatus.ACTIVE,
        User.plan_id.isnot(None),
    )
    if effective_ids is not None:
        if not effective_ids:
            return 0
        stmt = stmt.where(User.id.in_(effective_ids))

    res = await db.execute(stmt)
    return int(res.scalar_one_or_none() or 0)


def responded_anytime_expr(call_alias):
    """
    SQL expression (EXISTS) checking if a missed incoming call has been responded to.
    Responded when ANY user in the tenant has a later call on the same phone_number
    (without time limit) that is outgoing (any status) OR incoming completed.
    """
    RespondentCall = aliased(CallLog, name="respondent_call")
    sub = (
        select(1)
        .select_from(RespondentCall)
        .where(
            RespondentCall.phone_number == call_alias.phone_number,
            RespondentCall.call_timestamp > call_alias.call_timestamp,
            or_(
                func.lower(RespondentCall.direction) == "outgoing",
                and_(
                    func.lower(RespondentCall.direction) == "incoming",
                    func.lower(RespondentCall.status) == "completed",
                ),
            ),
        )
    )
    return exists(sub)


async def get_period_metrics(
    db: AsyncSession,
    utc_start: datetime,
    utc_end: datetime,
    effective_ids: Optional[Set[int]],
) -> Dict[str, Any]:
    if effective_ids is not None and not effective_ids:
        return {
            "total_calls": 0,
            "answered_calls": 0,
            "missed_calls": 0,
            "responded_calls": 0,
            "unresponded_calls": 0,
            "talk_time_seconds": 0,
            "avg_duration_seconds": 0,
            "active_agents": 0,
        }

    conditions = [
        CallLog.call_timestamp >= utc_start,
        CallLog.call_timestamp < utc_end,
    ]
    if effective_ids is not None:
        conditions.append(CallLog.user_id.in_(effective_ids))

    is_missed = and_(
        func.lower(CallLog.direction) == "incoming",
        func.lower(CallLog.status) == "missed",
    )

    stmt = select(
        func.count(CallLog.id).label("total_calls"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered_calls"),
        func.count(CallLog.id).filter(is_missed).label("missed_calls"),
        func.count(CallLog.id).filter(and_(is_missed, responded_anytime_expr(CallLog))).label("responded_calls"),
        func.coalesce(
            func.sum(CallLog.duration_seconds).filter(
                func.lower(CallLog.status).in_(["completed", "dropped"])
            ),
            0,
        ).label("talk_time_seconds"),
        func.count(distinct(CallLog.user_id)).label("active_agents"),
    ).where(and_(*conditions))

    res = await db.execute(stmt)
    row = res.one()

    total_calls = int(row.total_calls or 0)
    missed_calls = int(row.missed_calls or 0)
    responded_calls = int(row.responded_calls or 0)
    unresponded_calls = max(0, missed_calls - responded_calls)
    talk_time = int(row.talk_time_seconds or 0)
    avg_duration = round(talk_time / total_calls) if total_calls > 0 else 0

    return {
        "total_calls": total_calls,
        "answered_calls": int(row.answered_calls or 0),
        "missed_calls": missed_calls,
        "responded_calls": responded_calls,
        "unresponded_calls": unresponded_calls,
        "talk_time_seconds": talk_time,
        "avg_duration_seconds": avg_duration,
        "active_agents": int(row.active_agents or 0),
    }


def compute_delta(curr: float, prev: float) -> Optional[float]:
    if prev == 0:
        return None
    return round(((curr - prev) / prev) * 100.0, 2)


async def get_dashboard_summary(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    from_str: str,
    to_str: str,
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    user_id: Optional[int] = None,
) -> SummaryResponse:
    from_date, to_date, days = parse_and_validate_dates(from_str, to_str)
    effective_ids, is_empty = await resolve_effective_user_ids(db, allowed_user_ids, designation_id, manager_id, user_id)

    utc_start, utc_end = get_utc_window(from_date, to_date, org_tz)

    # Previous period
    prev_from_date = from_date - timedelta(days=days)
    prev_to_date = from_date - timedelta(days=1)
    prev_utc_start, prev_utc_end = get_utc_window(prev_from_date, prev_to_date, org_tz)

    totals_data = await get_period_metrics(db, utc_start, utc_end, effective_ids)
    prev_data = await get_period_metrics(db, prev_utc_start, prev_utc_end, effective_ids)

    total_agents = await get_total_agents(db, effective_ids)
    prev_total_agents = total_agents  # total active agents in structure is constant for static period

    totals = DashboardMetrics(
        total_calls=totals_data["total_calls"],
        answered_calls=totals_data["answered_calls"],
        missed_calls=totals_data["missed_calls"],
        responded_calls=totals_data["responded_calls"],
        unresponded_calls=totals_data["unresponded_calls"],
        talk_time_seconds=totals_data["talk_time_seconds"],
        avg_duration_seconds=totals_data["avg_duration_seconds"],
        active_agents=totals_data["active_agents"],
        total_agents=total_agents,
    )

    previous = DashboardMetrics(
        total_calls=prev_data["total_calls"],
        answered_calls=prev_data["answered_calls"],
        missed_calls=prev_data["missed_calls"],
        responded_calls=prev_data["responded_calls"],
        unresponded_calls=prev_data["unresponded_calls"],
        talk_time_seconds=prev_data["talk_time_seconds"],
        avg_duration_seconds=prev_data["avg_duration_seconds"],
        active_agents=prev_data["active_agents"],
        total_agents=prev_total_agents,
    )

    delta_pct = DeltaPct(
        total_calls=compute_delta(totals.total_calls, previous.total_calls),
        answered_calls=compute_delta(totals.answered_calls, previous.answered_calls),
        missed_calls=compute_delta(totals.missed_calls, previous.missed_calls),
        responded_calls=compute_delta(totals.responded_calls, previous.responded_calls),
        unresponded_calls=compute_delta(totals.unresponded_calls, previous.unresponded_calls),
        talk_time_seconds=compute_delta(totals.talk_time_seconds, previous.talk_time_seconds),
        avg_duration_seconds=compute_delta(totals.avg_duration_seconds, previous.avg_duration_seconds),
        active_agents=compute_delta(totals.active_agents, previous.active_agents),
        total_agents=compute_delta(totals.total_agents, previous.total_agents),
    )

    rates = RatesInfo(
        answer_rate_pct=round((totals.answered_calls / totals.total_calls) * 100.0, 2) if totals.total_calls > 0 else 0.0,
        missed_rate_pct=round((totals.missed_calls / totals.total_calls) * 100.0, 2) if totals.total_calls > 0 else 0.0,
        response_rate_pct=round((totals.responded_calls / totals.missed_calls) * 100.0, 2) if totals.missed_calls > 0 else 0.0,
        active_agent_pct=round((totals.active_agents / totals.total_agents) * 100.0, 2) if totals.total_agents > 0 else 0.0,
    )

    # Series daily breakdown
    date_list = [from_date + timedelta(days=i) for i in range(days)]
    date_strs = [d.isoformat() for d in date_list]

    daily_map = {
        d: {
            "total": 0,
            "answered": 0,
            "missed": 0,
            "responded": 0,
            "unresponded": 0,
            "talk_time": 0,
            "agents": set(),
        }
        for d in date_strs
    }

    if not is_empty:
        conditions = [CallLog.call_timestamp >= utc_start, CallLog.call_timestamp < utc_end]
        if effective_ids is not None:
            conditions.append(CallLog.user_id.in_(effective_ids))

        stmt_series = (
            select(
                CallLog.call_timestamp,
                CallLog.status,
                CallLog.direction,
                CallLog.duration_seconds,
                CallLog.user_id,
                responded_anytime_expr(CallLog).label("is_responded"),
            )
            .where(and_(*conditions))
        )
        res_series = await db.execute(stmt_series)
        tz = zoneinfo.ZoneInfo(org_tz)

        for row in res_series:
            local_dt = row.call_timestamp.astimezone(tz)
            d_str = local_dt.date().isoformat()
            if d_str in daily_map:
                st = (row.status or "").lower()
                dr = (row.direction or "").lower()
                dur = row.duration_seconds or 0
                uid = row.user_id

                daily_map[d_str]["total"] += 1
                if st == "completed":
                    daily_map[d_str]["answered"] += 1
                if dr == "incoming" and st == "missed":
                    daily_map[d_str]["missed"] += 1
                    if bool(row.is_responded):
                        daily_map[d_str]["responded"] += 1
                    else:
                        daily_map[d_str]["unresponded"] += 1
                if st in ["completed", "dropped"]:
                    daily_map[d_str]["talk_time"] += dur
                daily_map[d_str]["agents"].add(uid)

    series = SummarySeries(
        dates=date_strs,
        total_calls=[daily_map[d]["total"] for d in date_strs],
        answered_calls=[daily_map[d]["answered"] for d in date_strs],
        missed_calls=[daily_map[d]["missed"] for d in date_strs],
        responded_calls=[daily_map[d]["responded"] for d in date_strs],
        unresponded_calls=[daily_map[d]["unresponded"] for d in date_strs],
        talk_time_seconds=[daily_map[d]["talk_time"] for d in date_strs],
        active_agents=[len(daily_map[d]["agents"]) for d in date_strs],
    )

    return SummaryResponse(
        range=DateRangeInfo(
            from_date=from_date.isoformat(),
            to_date=to_date.isoformat(),
            previous_from=prev_from_date.isoformat(),
            previous_to=prev_to_date.isoformat(),
            days=days,
        ),
        totals=totals,
        previous=previous,
        delta_pct=delta_pct,
        rates=rates,
        series=series,
    )


async def get_dashboard_trend(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    from_str: str,
    to_str: str,
    metric: str = "calls",
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    user_id: Optional[int] = None,
) -> TrendResponse:
    from_date, to_date, days = parse_and_validate_dates(from_str, to_str)
    effective_ids, is_empty = await resolve_effective_user_ids(db, allowed_user_ids, designation_id, manager_id, user_id)
    utc_start, utc_end = get_utc_window(from_date, to_date, org_tz)

    bucket = "day" if days <= 31 else "week"

    # Build bucket list
    buckets: List[str] = []
    if bucket == "day":
        curr = from_date
        while curr <= to_date:
            buckets.append(curr.isoformat())
            curr += timedelta(days=1)
    else:  # week bucket (Mondays)
        # Find start of week for from_date
        curr = from_date - timedelta(days=from_date.weekday())
        while curr <= to_date:
            buckets.append(curr.isoformat())
            curr += timedelta(days=7)

    point_map = {b: {"incoming": 0, "outgoing": 0} for b in buckets}

    if not is_empty:
        conditions = [CallLog.call_timestamp >= utc_start, CallLog.call_timestamp < utc_end]
        if effective_ids is not None:
            conditions.append(CallLog.user_id.in_(effective_ids))

        stmt = select(
            CallLog.call_timestamp,
            CallLog.direction,
            CallLog.status,
            CallLog.duration_seconds,
        ).where(and_(*conditions))

        res = await db.execute(stmt)
        tz = zoneinfo.ZoneInfo(org_tz)

        for row in res:
            local_dt = row.call_timestamp.astimezone(tz)
            dr = (row.direction or "").lower()
            st = (row.status or "").lower()
            dur = row.duration_seconds or 0

            if bucket == "day":
                b_key = local_dt.date().isoformat()
            else:
                monday_dt = local_dt.date() - timedelta(days=local_dt.date().weekday())
                b_key = monday_dt.isoformat()

            if b_key in point_map:
                if metric == "talk_time":
                    if st in ["completed", "dropped"]:
                        if dr == "incoming":
                            point_map[b_key]["incoming"] += dur
                        elif dr == "outgoing":
                            point_map[b_key]["outgoing"] += dur
                else:  # calls
                    if dr == "incoming":
                        point_map[b_key]["incoming"] += 1
                    elif dr == "outgoing":
                        point_map[b_key]["outgoing"] += 1

    points = [TrendPoint(start=b, incoming=point_map[b]["incoming"], outgoing=point_map[b]["outgoing"]) for b in buckets]

    return TrendResponse(bucket=bucket, metric=metric, points=points)


async def get_dashboard_outcomes(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    from_str: str,
    to_str: str,
    call_filter: str = "all",
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    user_id: Optional[int] = None,
) -> OutcomesResponse:
    from_date, to_date, days = parse_and_validate_dates(from_str, to_str)
    effective_ids, is_empty = await resolve_effective_user_ids(db, allowed_user_ids, designation_id, manager_id, user_id)
    utc_start, utc_end = get_utc_window(from_date, to_date, org_tz)

    if is_empty:
        return OutcomesResponse(call_filter=call_filter, total=0, completed=0, missed=0, no_answer=0, dropped=0, failed=0)

    conditions = [CallLog.call_timestamp >= utc_start, CallLog.call_timestamp < utc_end]
    if effective_ids is not None:
        conditions.append(CallLog.user_id.in_(effective_ids))

    flt = call_filter.lower()
    if flt in ["incoming", "outgoing"]:
        conditions.append(func.lower(CallLog.direction) == flt)
    elif flt == "missed":
        conditions.append(func.lower(CallLog.status).in_(["missed", "no_answer"]))
    elif flt == "dropped":
        conditions.append(func.lower(CallLog.status) == "dropped")

    stmt = select(CallLog.status).where(and_(*conditions))
    res = await db.execute(stmt)

    counts = {"total": 0, "completed": 0, "missed": 0, "no_answer": 0, "dropped": 0, "failed": 0}

    for row in res:
        st = (row.status or "").lower()
        counts["total"] += 1
        if st == "completed":
            counts["completed"] += 1
        elif st == "missed":
            counts["missed"] += 1
        elif st == "no_answer":
            counts["no_answer"] += 1
        elif st == "dropped":
            counts["dropped"] += 1
        elif st in ["failed", "rejected", "busy"]:
            counts["failed"] += 1

    return OutcomesResponse(
        call_filter=call_filter,
        total=counts["total"],
        completed=counts["completed"],
        missed=counts["missed"],
        no_answer=counts["no_answer"],
        dropped=counts["dropped"],
        failed=counts["failed"],
    )


async def get_dashboard_hourly(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    from_str: str,
    to_str: str,
    metric: str = "calls",
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    user_id: Optional[int] = None,
) -> HourlyResponse:
    from_date, to_date, days = parse_and_validate_dates(from_str, to_str)
    effective_ids, is_empty = await resolve_effective_user_ids(db, allowed_user_ids, designation_id, manager_id, user_id)
    utc_start, utc_end = get_utc_window(from_date, to_date, org_tz)

    hourly_data = {h: {"inc_calls": 0, "out_calls": 0, "inc_tt": 0, "out_tt": 0} for h in range(24)}

    if not is_empty:
        conditions = [CallLog.call_timestamp >= utc_start, CallLog.call_timestamp < utc_end]
        if effective_ids is not None:
            conditions.append(CallLog.user_id.in_(effective_ids))

        stmt = select(
            CallLog.call_timestamp,
            CallLog.direction,
            CallLog.status,
            CallLog.duration_seconds,
        ).where(and_(*conditions))

        res = await db.execute(stmt)
        tz = zoneinfo.ZoneInfo(org_tz)

        for row in res:
            local_dt = row.call_timestamp.astimezone(tz)
            h = local_dt.hour
            dr = (row.direction or "").lower()
            st = (row.status or "").lower()
            dur = row.duration_seconds or 0

            if dr == "incoming":
                hourly_data[h]["inc_calls"] += 1
                if st in ["completed", "dropped"]:
                    hourly_data[h]["inc_tt"] += dur
            elif dr == "outgoing":
                hourly_data[h]["out_calls"] += 1
                if st in ["completed", "dropped"]:
                    hourly_data[h]["out_tt"] += dur

    points: List[HourlyPoint] = []
    for h in range(24):
        d = hourly_data[h]
        if metric == "talk_time":
            inc_val = d["inc_tt"]
            out_val = d["out_tt"]
        elif metric == "avg":
            inc_val = round(d["inc_tt"] / d["inc_calls"]) if d["inc_calls"] > 0 else 0
            out_val = round(d["out_tt"] / d["out_calls"]) if d["out_calls"] > 0 else 0
        else:  # calls
            inc_val = d["inc_calls"]
            out_val = d["out_calls"]

        points.append(HourlyPoint(hour=h, incoming=inc_val, outgoing=out_val))

    return HourlyResponse(metric=metric, timezone=org_tz, points=points)


async def get_dashboard_ratio_recovery(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    from_str: str,
    to_str: str,
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    user_id: Optional[int] = None,
) -> RatioRecoveryResponse:
    from_date, to_date, days = parse_and_validate_dates(from_str, to_str)
    effective_ids, is_empty = await resolve_effective_user_ids(db, allowed_user_ids, designation_id, manager_id, user_id)
    utc_start, utc_end = get_utc_window(from_date, to_date, org_tz)

    # 1. Fetch recovery window from org_settings
    stmt_win = select(OrgSetting.value).where(OrgSetting.key == "recovery_window_hours")
    res_win = await db.execute(stmt_win)
    win_val = res_win.scalar_one_or_none()
    window_hours = int(win_val.strip()) if win_val and win_val.strip().isdigit() else 24

    if is_empty:
        return RatioRecoveryResponse(
            direction=DirectionCounts(incoming=0, outgoing=0, total=0),
            recovery=RecoveryCounts(missed_total=0, recovered=0, unrecovered=0, window_hours=window_hours),
        )

    # 2. Get total direction counts
    conditions = [CallLog.call_timestamp >= utc_start, CallLog.call_timestamp < utc_end]
    if effective_ids is not None:
        conditions.append(CallLog.user_id.in_(effective_ids))

    stmt_dir = select(CallLog.direction, CallLog.status, CallLog.phone_number, CallLog.call_timestamp).where(and_(*conditions))
    res_dir = await db.execute(stmt_dir)

    inc_count = 0
    out_count = 0
    total_count = 0
    missed_calls_list = []

    for row in res_dir:
        dr = (row.direction or "").lower()
        st = (row.status or "").lower()
        total_count += 1
        if dr == "incoming":
            inc_count += 1
            if st == "missed":
                missed_calls_list.append((row.phone_number, row.call_timestamp))
        elif dr == "outgoing":
            out_count += 1

    # 3. Compute recovery for each missed incoming call (org-wide check, unbounded anytime)
    recovered_count = 0

    for phone_num, call_ts in missed_calls_list:
        # Check org-wide call logs for recovery
        stmt_rec = (
            select(CallLog.id)
            .where(
                CallLog.phone_number == phone_num,
                CallLog.call_timestamp > call_ts,
                or_(
                    func.lower(CallLog.direction) == "outgoing",
                    and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "completed"),
                ),
            )
            .limit(1)
        )
        rec_res = await db.execute(stmt_rec)
        if rec_res.first():
            recovered_count += 1

    missed_total = len(missed_calls_list)
    unrecovered = missed_total - recovered_count

    return RatioRecoveryResponse(
        direction=DirectionCounts(incoming=inc_count, outgoing=out_count, total=total_count),
        recovery=RecoveryCounts(
            missed_total=missed_total,
            recovered=recovered_count,
            unrecovered=unrecovered,
            window_hours=window_hours,
        ),
    )


async def get_dashboard_filters(
    db: AsyncSession,
    allowed_user_ids: Optional[List[int]],
) -> FiltersResponse:
    """
    Returns available filter options for the caller's scope and active users.
    - designations: active users' designations in scope
    - managers: in-scope active users with at least one in-scope active direct report
    - employees: in-scope active users
    """
    conditions = [User.status == TenantUserStatus.ACTIVE]
    if allowed_user_ids is not None:
        if not allowed_user_ids:
            return FiltersResponse(designations=[], managers=[], employees=[])
        conditions.append(User.id.in_(allowed_user_ids))

    stmt = select(User).where(and_(*conditions)).order_by(User.full_name.asc())
    res = await db.execute(stmt)
    active_users = list(res.scalars().all())

    user_map = {u.id: u for u in active_users}
    in_scope_ids = set(user_map.keys())

    # Build managers set (users who are manager to at least one active in-scope user)
    manager_ids = set()
    for u in active_users:
        if u.reports_to_user_id and u.reports_to_user_id in in_scope_ids:
            manager_ids.add(u.reports_to_user_id)

    # Fetch designations
    desig_ids = {u.designation_id for u in active_users if u.designation_id is not None}
    designations_list: List[DesignationFilterItem] = []
    if desig_ids:
        stmt_d = select(Designation).where(Designation.id.in_(desig_ids)).order_by(Designation.title.asc())
        res_d = await db.execute(stmt_d)
        desigs = res_d.scalars().all()
        designations_list = [DesignationFilterItem(id=d.id, title=d.title) for d in desigs]

    desig_title_map = {d.id: d.title for d in designations_list}

    employees_list: List[EmployeeFilterItem] = []
    managers_list: List[ManagerFilterItem] = []

    for u in active_users:
        d_title = desig_title_map.get(u.designation_id) if u.designation_id else None

        employees_list.append(
            EmployeeFilterItem(
                id=u.id,
                full_name=u.full_name,
                designation_id=u.designation_id,
                designation_title=d_title,
                reports_to_user_id=u.reports_to_user_id,
            )
        )

        if u.id in manager_ids:
            managers_list.append(
                ManagerFilterItem(
                    id=u.id,
                    full_name=u.full_name,
                    designation_title=d_title,
                )
            )

    return FiltersResponse(
        designations=designations_list,
        managers=managers_list,
        employees=employees_list,
    )


async def get_employee_registry(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    from_str: str,
    to_str: str,
    search: Optional[str] = None,
    role: Optional[str] = None,
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    page: int = 1,
    page_size: int = 20,
    sort_by: str = "total_calls",
    sort_order: str = "desc",
) -> EmployeeRegistryResponse:
    from_date, to_date, days = parse_and_validate_dates(from_str, to_str)
    effective_ids, is_empty = await resolve_effective_user_ids(
        db, allowed_user_ids, designation_id=designation_id, manager_id=manager_id
    )

    if is_empty:
        return EmployeeRegistryResponse(
            range=RegistryDateRange(from_date=from_date.isoformat(), to_date=to_date.isoformat(), days=days),
            summary=EmployeeRegistrySummary(
                total_employees=0,
                total_calls=0,
                answered_calls=0,
                missed_calls=0,
                total_talk_time_seconds=0,
            ),
            pagination=EmployeeRegistryPagination(
                total_records=0,
                page=page,
                page_size=page_size,
                total_pages=0,
            ),
            items=[],
        )

    valid_roles = {r.value: r for r in UserRole}
    user_conditions = [User.status == TenantUserStatus.ACTIVE]

    if effective_ids is not None:
        user_conditions.append(User.id.in_(effective_ids))

    if role:
        r_clean = role.strip().lower()
        if r_clean not in valid_roles:
            raise ValidationError(
                f"Invalid role '{role}'. Valid roles are: {', '.join(valid_roles.keys())}",
                code="VALIDATION_ERROR",
            )
        user_conditions.append(User.role == valid_roles[r_clean])

    if search and search.strip():
        s = f"%{search.strip()}%"
        user_conditions.append(
            or_(
                User.full_name.ilike(s),
                User.email.ilike(s),
                User.phone.ilike(s),
            )
        )

    utc_start, utc_end = get_utc_window(from_date, to_date, org_tz)

    # Pre-fetch all active colleagues' phone numbers (company, personal, legacy)
    colleague_stmt = select(User.company_phone, User.personal_phone, User.phone).where(User.status == TenantUserStatus.ACTIVE)
    colleague_res = await db.execute(colleague_stmt)
    colleague_phones: Set[str] = set()
    for cp, pp, lp in colleague_res.all():
        for p in filter(None, [cp, pp, lp]):
            raw = p.strip()
            norm = normalize_phone_number(raw) or raw
            digits = re.sub(r"\D", "", raw)
            colleague_phones.add(raw)
            colleague_phones.add(norm)
            if len(digits) >= 10:
                d10 = digits[-10:]
                colleague_phones.add(d10)
                colleague_phones.add(f"+91{d10}")
                colleague_phones.add(f"91{d10}")
                colleague_phones.add(f"0{d10}")

    colleague_phone_list = list(colleague_phones)
    internal_cond = CallLog.phone_number.in_(colleague_phone_list) if colleague_phone_list else literal(False)
    missed_cond = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
    call_agg = (
        select(
            CallLog.user_id.label("user_id"),
            func.count(CallLog.id).label("total_calls"),
            func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered_calls"),
            func.count(CallLog.id).filter(missed_cond).label("missed_calls"),
            func.count(CallLog.id).filter(and_(missed_cond, responded_anytime_expr(CallLog))).label("responded_calls"),
            func.count(CallLog.id).filter(func.lower(CallLog.direction) == "incoming").label("incoming_calls"),
            func.count(CallLog.id).filter(func.lower(CallLog.direction) == "outgoing").label("outgoing_calls"),
            func.count(CallLog.id).filter(
                and_(func.lower(CallLog.direction) == "incoming", internal_cond)
            ).label("internal_incoming_calls"),
            func.count(CallLog.id).filter(
                and_(func.lower(CallLog.direction) == "outgoing", internal_cond)
            ).label("internal_outgoing_calls"),
            func.coalesce(
                func.sum(CallLog.duration_seconds).filter(
                    func.lower(CallLog.status).in_(["completed", "dropped"])
                ),
                0,
            ).label("total_talk_time_seconds"),
        )
        .where(
            CallLog.call_timestamp >= utc_start,
            CallLog.call_timestamp < utc_end,
        )
        .group_by(CallLog.user_id)
        .subquery()
    )

    summary_stmt = (
        select(
            func.count(distinct(User.id)).label("total_employees"),
            func.coalesce(func.sum(call_agg.c.total_calls), 0).label("total_calls"),
            func.coalesce(func.sum(call_agg.c.answered_calls), 0).label("answered_calls"),
            func.coalesce(func.sum(call_agg.c.missed_calls), 0).label("missed_calls"),
            func.coalesce(func.sum(call_agg.c.internal_incoming_calls), 0).label("internal_incoming_calls"),
            func.coalesce(func.sum(call_agg.c.internal_outgoing_calls), 0).label("internal_outgoing_calls"),
            func.coalesce(func.sum(call_agg.c.responded_calls), 0).label("responded_calls"),
            func.coalesce(func.sum(call_agg.c.total_talk_time_seconds), 0).label("total_talk_time_seconds"),
        )
        .select_from(User)
        .outerjoin(call_agg, User.id == call_agg.c.user_id)
        .where(and_(*user_conditions))
    )
    sum_res = await db.execute(summary_stmt)
    sum_row = sum_res.one()

    total_records = int(sum_row.total_employees or 0)
    total_pages = (total_records + page_size - 1) // page_size if total_records > 0 else 0

    sum_mis = int(sum_row.missed_calls or 0)
    sum_resp = int(sum_row.responded_calls or 0)
    sum_unresp = max(0, sum_mis - sum_resp)

    summary_data = EmployeeRegistrySummary(
        total_employees=total_records,
        total_calls=int(sum_row.total_calls or 0),
        answered_calls=int(sum_row.answered_calls or 0),
        missed_calls=sum_mis,
        responded_calls=sum_resp,
        unresponded_calls=sum_unresp,
        internal_incoming_calls=int(sum_row.internal_incoming_calls or 0),
        internal_outgoing_calls=int(sum_row.internal_outgoing_calls or 0),
        total_talk_time_seconds=int(sum_row.total_talk_time_seconds or 0),
    )

    ManagerUser = aliased(User)

    items_query = (
        select(
            User.id,
            User.full_name,
            User.email,
            User.phone,
            User.role,
            User.status,
            User.designation_id,
            Designation.title.label("designation_title"),
            User.reports_to_user_id,
            ManagerUser.full_name.label("manager_name"),
            func.coalesce(call_agg.c.total_calls, 0).label("total_calls"),
            func.coalesce(call_agg.c.answered_calls, 0).label("answered_calls"),
            func.coalesce(call_agg.c.missed_calls, 0).label("missed_calls"),
            func.coalesce(call_agg.c.responded_calls, 0).label("responded_calls"),
            func.coalesce(call_agg.c.incoming_calls, 0).label("incoming_calls"),
            func.coalesce(call_agg.c.outgoing_calls, 0).label("outgoing_calls"),
            func.coalesce(call_agg.c.internal_incoming_calls, 0).label("internal_incoming_calls"),
            func.coalesce(call_agg.c.internal_outgoing_calls, 0).label("internal_outgoing_calls"),
            func.coalesce(call_agg.c.total_talk_time_seconds, 0).label("total_talk_time_seconds"),
        )
        .select_from(User)
        .outerjoin(call_agg, User.id == call_agg.c.user_id)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .outerjoin(ManagerUser, User.reports_to_user_id == ManagerUser.id)
        .where(and_(*user_conditions))
    )

    sort_map = {
        "full_name": User.full_name,
        "email": User.email,
        "role": User.role,
        "total_calls": func.coalesce(call_agg.c.total_calls, 0),
        "answered_calls": func.coalesce(call_agg.c.answered_calls, 0),
        "missed_calls": func.coalesce(call_agg.c.missed_calls, 0),
        "responded_calls": func.coalesce(call_agg.c.responded_calls, 0),
        "unresponded_calls": func.coalesce(call_agg.c.missed_calls, 0) - func.coalesce(call_agg.c.responded_calls, 0),
        "incoming_calls": func.coalesce(call_agg.c.incoming_calls, 0),
        "outgoing_calls": func.coalesce(call_agg.c.outgoing_calls, 0),
        "internal_incoming_calls": func.coalesce(call_agg.c.internal_incoming_calls, 0),
        "internal_outgoing_calls": func.coalesce(call_agg.c.internal_outgoing_calls, 0),
        "total_talk_time_seconds": func.coalesce(call_agg.c.total_talk_time_seconds, 0),
    }

    order_col = sort_map.get(sort_by, func.coalesce(call_agg.c.total_calls, 0))
    if sort_order == "asc":
        items_query = items_query.order_by(order_col.asc(), User.id.asc())
    else:
        items_query = items_query.order_by(order_col.desc(), User.id.asc())

    items_query = items_query.offset((page - 1) * page_size).limit(page_size)

    res = await db.execute(items_query)
    rows = res.all()

    items: List[EmployeeRegistryItem] = []
    for row in rows:
        t_calls = int(row.total_calls or 0)
        ans_calls = int(row.answered_calls or 0)
        m_calls = int(row.missed_calls or 0)
        resp_calls = int(row.responded_calls or 0)
        unresp_calls = max(0, m_calls - resp_calls)
        in_calls = int(row.incoming_calls or 0)
        out_calls = int(row.outgoing_calls or 0)
        talk_secs = int(row.total_talk_time_seconds or 0)
        avg_dur = round(talk_secs / t_calls) if t_calls > 0 else 0
        ans_pct = round((ans_calls / t_calls) * 100.0, 2) if t_calls > 0 else 0.0

        role_val = row.role.value if hasattr(row.role, "value") else str(row.role)
        status_val = row.status.value if hasattr(row.status, "value") else str(row.status)

        items.append(
            EmployeeRegistryItem(
                id=row.id,
                full_name=row.full_name,
                email=row.email,
                phone=row.phone,
                role=role_val,
                status=status_val,
                designation_id=row.designation_id,
                designation_title=row.designation_title,
                reports_to_user_id=row.reports_to_user_id,
                manager_name=row.manager_name,
                total_calls=t_calls,
                answered_calls=ans_calls,
                missed_calls=m_calls,
                responded_calls=resp_calls,
                unresponded_calls=unresp_calls,
                incoming_calls=in_calls,
                outgoing_calls=out_calls,
                internal_incoming_calls=int(row.internal_incoming_calls or 0),
                internal_outgoing_calls=int(row.internal_outgoing_calls or 0),
                total_talk_time_seconds=talk_secs,
                avg_duration_seconds=avg_dur,
                answer_rate_pct=ans_pct,
            )
        )

    return EmployeeRegistryResponse(
        range=RegistryDateRange(from_date=from_date.isoformat(), to_date=to_date.isoformat(), days=days),
        summary=summary_data,
        pagination=EmployeeRegistryPagination(
            total_records=total_records,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        ),
        items=items,
    )


# ==========================================
# AUTODIALER ANALYTICS SERVICE
# ==========================================

async def get_dashboard_autodialer(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    from_str: str,
    to_str: str,
    campaign_id: Optional[int] = None,
    user_id: Optional[int] = None,
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
) -> AutodialerAnalyticsResponse:
    from_date, to_date, days = parse_and_validate_dates(from_str, to_str)
    start_dt, end_dt = get_utc_window(from_date, to_date, org_tz)
    tz = zoneinfo.ZoneInfo(org_tz)

    effective_user_ids, is_empty = await resolve_effective_user_ids(
        db, allowed_user_ids, designation_id=designation_id, manager_id=manager_id, user_id=user_id
    )

    # Fetch available campaigns for dropdown selector (Auto-Dialer only, non-deleted)
    camp_stmt = (
        select(Campaign.id, Campaign.name, Campaign.status)
        .where(
            Campaign.campaign_type == CampaignType.AUTODIALER.value,
            Campaign.status != CampaignStatus.DELETED.value,
            Campaign.deleted_at.is_(None),
        )
        .order_by(Campaign.name.asc())
    )
    camp_res = await db.execute(camp_stmt)
    available_campaigns = [
        AutodialerCampaignOption(
            id=row.id,
            name=row.name,
            status=str(row.status.value if hasattr(row.status, "value") else row.status),
        )
        for row in camp_res.all()
    ]

    prev_from_date = from_date - timedelta(days=days)
    prev_to_date = from_date - timedelta(days=1)
    range_info = DateRangeInfo(
        from_date=from_date.isoformat(),
        to_date=to_date.isoformat(),
        previous_from=prev_from_date.isoformat(),
        previous_to=prev_to_date.isoformat(),
        days=days,
    )

    # Initialize empty daily trend
    daily_map: Dict[str, Dict[str, Any]] = {}
    curr = from_date
    while curr <= to_date:
        d_str = curr.isoformat()
        daily_map[d_str] = {
            "date": d_str,
            "total_calls": 0,
            "connected": 0,
            "not_connected": 0,
        }
        curr += timedelta(days=1)

    # Initialize 09:00 to 19:00 hourly buckets
    hourly_map: Dict[str, Dict[str, Any]] = {}
    for h in range(9, 20):
        h_str = f"{h:02d}:00"
        hourly_map[h_str] = {
            "hour": h_str,
            "total_calls": 0,
            "connected": 0,
        }

    if is_empty:
        return AutodialerAnalyticsResponse(
            range=range_info,
            cards=AutodialerCards(),
            graphs=AutodialerGraphs(
                daily_trend=[AutodialerDailyTrendPoint(**v, connect_rate_pct=0.0) for v in daily_map.values()],
                dispositions_breakdown=[],
                telecom_drop_reasons=[],
                best_time_to_call=[AutodialerHourlyPoint(**v, connect_rate_pct=0.0) for v in hourly_map.values()],
            ),
            available_campaigns=available_campaigns,
        )

    # Build Call Logs Query: MUST only count calls made through autodialer sessions belonging to autodialer campaigns
    log_query = (
        select(
            DialerCallLog.call_category,
            DialerCallLog.call_sub_reason,
            DialerCallLog.duration_seconds,
            DialerCallLog.disposition,
            DialerCallLog.created_at,
        )
        .join(DialerSession, DialerCallLog.session_id == DialerSession.id)
        .join(Campaign, DialerSession.campaign_id == Campaign.id)
        .where(
            DialerCallLog.created_at >= start_dt,
            DialerCallLog.created_at < end_dt,
            Campaign.campaign_type == CampaignType.AUTODIALER.value,
            Campaign.status != CampaignStatus.DELETED.value,
            Campaign.deleted_at.is_(None),
        )
    )

    if effective_user_ids is not None:
        log_query = log_query.where(DialerCallLog.user_id.in_(effective_user_ids))

    if campaign_id is not None:
        log_query = log_query.where(DialerSession.campaign_id == campaign_id)

    res_logs = await db.execute(log_query)
    logs = res_logs.all()

    # Aggregating Call Metrics
    total_calls = len(logs)
    connected_calls = 0
    total_talk_time_seconds = 0
    positive_dispositions = 0

    disposition_counts: Dict[str, int] = {}
    telecom_counts: Dict[str, int] = {}

    for log in logs:
        cat = str(log.call_category).lower() if log.call_category else ""
        is_conn = cat in ("connected", CallCategory.CONNECTED.value)
        sub_reason = str(log.call_sub_reason).lower() if log.call_sub_reason else ""
        disp = str(log.disposition).lower() if log.disposition else None

        if is_conn:
            connected_calls += 1
            total_talk_time_seconds += int(log.duration_seconds or 0)
        else:
            reason_key = sub_reason if sub_reason else "other"
            telecom_counts[reason_key] = telecom_counts.get(reason_key, 0) + 1

        if disp:
            disposition_counts[disp] = disposition_counts.get(disp, 0) + 1
            if disp in ("interested", "converted", "disp_interested", "disp_converted"):
                positive_dispositions += 1

        # Local time bucket mapping
        if log.created_at:
            l_local = log.created_at.astimezone(tz)
            d_str = l_local.date().isoformat()
            if d_str in daily_map:
                daily_map[d_str]["total_calls"] += 1
                if is_conn:
                    daily_map[d_str]["connected"] += 1
                else:
                    daily_map[d_str]["not_connected"] += 1

            h_str = f"{l_local.hour:02d}:00"
            if h_str in hourly_map:
                hourly_map[h_str]["total_calls"] += 1
                if is_conn:
                    hourly_map[h_str]["connected"] += 1

    connect_rate_pct = round((connected_calls / total_calls * 100), 1) if total_calls > 0 else 0.0
    avg_talk_time_seconds = round(total_talk_time_seconds / connected_calls) if connected_calls > 0 else 0
    conversion_rate_pct = round((positive_dispositions / connected_calls * 100), 1) if connected_calls > 0 else 0.0

    # Query Leads Pipeline stats: MUST only count leads belonging to active/completed autodialer campaigns
    lead_query = (
        select(
            func.count(Lead.id).label("total_leads"),
            func.count(case((Lead.status.in_(["disposed", "call_done"]), 1))).label("completed"),
            func.count(case((Lead.status == "retry_pending", 1))).label("retry_pending"),
        )
        .join(Campaign, Lead.campaign_id == Campaign.id)
        .where(
            Campaign.campaign_type == CampaignType.AUTODIALER.value,
            Campaign.status != CampaignStatus.DELETED.value,
            Campaign.deleted_at.is_(None),
        )
    )
    if campaign_id is not None:
        lead_query = lead_query.where(Lead.campaign_id == campaign_id)
    if effective_user_ids is not None:
        lead_query = lead_query.where(Lead.assigned_user_id.in_(effective_user_ids))

    lead_res = await db.execute(lead_query)
    lead_row = lead_res.one_or_none()
    leads_total = lead_row.total_leads if lead_row else 0
    leads_completed = lead_row.completed if lead_row else 0
    leads_retry_pending = lead_row.retry_pending if lead_row else 0

    # Build Daily Trend Series
    daily_trend = []
    for d_str in sorted(daily_map.keys()):
        item = daily_map[d_str]
        tc = item["total_calls"]
        conn = item["connected"]
        cr = round((conn / tc * 100), 1) if tc > 0 else 0.0
        daily_trend.append(
            AutodialerDailyTrendPoint(
                date=d_str,
                total_calls=tc,
                connected=conn,
                not_connected=item["not_connected"],
                connect_rate_pct=cr,
            )
        )

    # Build Dispositions Breakdown
    DISP_LABELS = {
        "interested": "Interested",
        "converted": "Converted",
        "callback_requested": "Callback Requested",
        "not_interested": "Not Interested",
        "do_not_call": "Do Not Call",
        "other": "Other",
        "disp_interested": "Interested",
        "disp_callback": "Callback Requested",
        "disp_not_interested": "Not Interested",
        "disp_wrong_number": "Wrong Number",
        "disp_dnd": "Do Not Call",
    }
    total_disposed = sum(disposition_counts.values())
    dispositions_breakdown = []
    for d_key, cnt in sorted(disposition_counts.items(), key=lambda x: x[1], reverse=True):
        label = DISP_LABELS.get(d_key, d_key.replace("_", " ").title())
        pct = round((cnt / total_disposed * 100), 1) if total_disposed > 0 else 0.0
        dispositions_breakdown.append(
            AutodialerDispositionBreakdown(
                disposition=d_key,
                label=label,
                count=cnt,
                percentage=pct,
            )
        )

    # Build Telecom Drop Reasons Breakdown
    REASON_LABELS = {
        "switched_off": "Switched Off",
        "busy": "Line Busy",
        "not_answered": "Not Answered",
        "voicemail": "Voicemail",
        "connected_short": "Short Call Drop (<5s)",
        "invalid_number": "Invalid Number",
        "wrong_number": "Wrong Number",
        "number_disconnected": "Disconnected",
        "unknown": "Unknown Telecom Reason",
        "other": "Other Telecom Reason",
    }
    total_telecom = sum(telecom_counts.values())
    telecom_drop_reasons = []
    for r_key, cnt in sorted(telecom_counts.items(), key=lambda x: x[1], reverse=True):
        label = REASON_LABELS.get(r_key, r_key.replace("_", " ").title())
        pct = round((cnt / total_telecom * 100), 1) if total_telecom > 0 else 0.0
        telecom_drop_reasons.append(
            AutodialerTelecomReasonBreakdown(
                reason=r_key,
                label=label,
                count=cnt,
                percentage=pct,
            )
        )

    # Build Best Time To Call (Hourly)
    best_time_to_call = []
    for h_str in sorted(hourly_map.keys()):
        item = hourly_map[h_str]
        tc = item["total_calls"]
        conn = item["connected"]
        cr = round((conn / tc * 100), 1) if tc > 0 else 0.0
        best_time_to_call.append(
            AutodialerHourlyPoint(
                hour=h_str,
                total_calls=tc,
                connected=conn,
                connect_rate_pct=cr,
            )
        )

    cards = AutodialerCards(
        total_calls=total_calls,
        connected_calls=connected_calls,
        unsuccessful_calls=max(0, total_calls - connected_calls),
        connect_rate_pct=connect_rate_pct,
        total_talk_time_seconds=total_talk_time_seconds,
        avg_talk_time_seconds=avg_talk_time_seconds,
        positive_dispositions=positive_dispositions,
        conversion_rate_pct=conversion_rate_pct,
        leads_total=leads_total,
        leads_completed=leads_completed,
        leads_retry_pending=leads_retry_pending,
    )

    graphs = AutodialerGraphs(
        daily_trend=daily_trend,
        dispositions_breakdown=dispositions_breakdown,
        telecom_drop_reasons=telecom_drop_reasons,
        best_time_to_call=best_time_to_call,
    )

    # Fetch agent performance breakdown for tabular view
    agent_rep = await get_dashboard_autodialer_agents(
        db=db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        from_str=from_str,
        to_str=to_str,
        campaign_id=campaign_id,
        user_id=user_id if user_id else None,
        designation_id=designation_id,
        manager_id=manager_id,
        page=1,
        page_size=100,
    )

    return AutodialerAnalyticsResponse(
        range=range_info,
        cards=cards,
        graphs=graphs,
        available_campaigns=available_campaigns,
        agents=agent_rep.items,
    )


# ==========================================
# AGENT AUTODIALING PERFORMANCE REPORT SERVICE
# ==========================================

async def get_dashboard_autodialer_agents(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    from_str: str,
    to_str: str,
    campaign_id: Optional[int] = None,
    user_id: Optional[int] = None,
    search: Optional[str] = None,
    role: Optional[str] = None,
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    page: int = 1,
    page_size: int = 20,
    sort_by: str = "placed_calls",
    sort_order: str = "desc",
) -> AutodialerAgentReportResponse:
    from_date, to_date, days = parse_and_validate_dates(from_str, to_str)
    utc_start, utc_end = get_utc_window(from_date, to_date, org_tz)

    user_conditions = [User.status == TenantUserStatus.ACTIVE]

    # Effective user IDs scope check
    allowed_set = set(allowed_user_ids) if allowed_user_ids is not None else None
    if allowed_set is not None:
        user_conditions.append(User.id.in_(allowed_set))

    if user_id is not None:
        if allowed_set is not None and user_id not in allowed_set:
            raise ForbiddenError(f"User ID {user_id} is outside your permitted access scope", code="PERMISSION_DENIED")
        user_conditions.append(User.id == user_id)

    if designation_id is not None:
        user_conditions.append(User.designation_id == designation_id)

    if manager_id is not None:
        sub_ids = await get_subtree_user_ids(db, manager_id)
        user_conditions.append(User.id.in_(sub_ids))

    if role:
        r_clean = role.strip().lower()
        valid_roles = {
            "employee": UserRole.EMPLOYEE,
            "admin": UserRole.ADMIN,
            "super_admin": UserRole.SUPER_ADMIN,
        }
        if r_clean in valid_roles:
            user_conditions.append(User.role == valid_roles[r_clean])

    if search and search.strip():
        s = f"%{search.strip()}%"
        user_conditions.append(
            or_(
                User.full_name.ilike(s),
                User.email.ilike(s),
                User.phone.ilike(s),
            )
        )

    if campaign_id:
        camp_stmt = select(Campaign).where(Campaign.id == campaign_id)
        camp_res = await db.execute(camp_stmt)
        camp = camp_res.scalar_one_or_none()
        if camp and not camp.assigned_to_all:
            camp_agents_subq = select(CampaignAgent.user_id).where(CampaignAgent.campaign_id == campaign_id)
            lead_agents_subq = select(Lead.assigned_user_id).where(Lead.campaign_id == campaign_id, Lead.assigned_user_id.isnot(None))
            user_conditions.append(or_(User.id.in_(camp_agents_subq), User.id.in_(lead_agents_subq)))

    # Call agg subquery
    call_conds = [
        DialerCallLog.created_at >= utc_start,
        DialerCallLog.created_at < utc_end,
        Campaign.campaign_type == CampaignType.AUTODIALER.value,
        Campaign.status != CampaignStatus.DELETED.value,
        Campaign.deleted_at.is_(None),
    ]
    if campaign_id:
        call_conds.append(DialerSession.campaign_id == campaign_id)

    call_agg = (
        select(
            DialerCallLog.user_id.label("user_id"),
            func.count(DialerCallLog.id).label("placed_calls"),
            func.count(case((DialerCallLog.call_category == CallCategory.CONNECTED.value, DialerCallLog.id))).label("connected_calls"),
            func.coalesce(func.sum(DialerCallLog.duration_seconds), 0).label("total_talk_time_seconds"),
            func.count(case((DialerCallLog.disposition == CallDisposition.CONVERTED.value, DialerCallLog.id))).label("converted_calls"),
            func.count(case((DialerCallLog.disposition == CallDisposition.INTERESTED.value, DialerCallLog.id))).label("interested_calls"),
            func.count(case((DialerCallLog.disposition == CallDisposition.CALLBACK_REQUESTED.value, DialerCallLog.id))).label("callback_calls"),
        )
        .join(DialerSession, DialerSession.id == DialerCallLog.session_id)
        .join(Campaign, Campaign.id == DialerSession.campaign_id)
        .where(and_(*call_conds))
        .group_by(DialerCallLog.user_id)
        .subquery()
    )

    # Lead agg subquery
    lead_agg_stmt = (
        select(
            Lead.assigned_user_id.label("user_id"),
            func.count(Lead.id).label("assigned_leads"),
            func.count(case((Lead.status.in_([LeadStatus.ASSIGNED.value, LeadStatus.DIALING.value]), Lead.id))).label("pending_leads"),
            func.count(case((Lead.status == LeadStatus.RETRY_PENDING.value, Lead.id))).label("retry_leads"),
            func.count(case((Lead.status.in_([LeadStatus.CONNECTED.value, LeadStatus.CALL_DONE.value, LeadStatus.DISPOSED.value]), Lead.id))).label("completed_leads"),
        )
        .join(Campaign, Lead.campaign_id == Campaign.id)
        .where(
            Campaign.campaign_type == CampaignType.AUTODIALER.value,
            Campaign.status != CampaignStatus.DELETED.value,
            Campaign.deleted_at.is_(None),
        )
        .group_by(Lead.assigned_user_id)
    )
    if campaign_id:
        lead_agg_stmt = lead_agg_stmt.where(Lead.campaign_id == campaign_id)
    lead_agg = lead_agg_stmt.subquery()

    # Session agg subquery
    sess_conds = [
        DialerSession.started_at >= utc_start,
        DialerSession.started_at < utc_end,
        Campaign.campaign_type == CampaignType.AUTODIALER.value,
        Campaign.status != CampaignStatus.DELETED.value,
        Campaign.deleted_at.is_(None),
    ]
    if campaign_id:
        sess_conds.append(DialerSession.campaign_id == campaign_id)

    sess_agg = (
        select(
            DialerSession.user_id.label("user_id"),
            func.count(DialerSession.id).label("total_sessions"),
            func.coalesce(func.sum(DialerSession.total_paused_seconds), 0).label("total_paused_seconds"),
            func.max(DialerSession.id).label("latest_session_id"),
        )
        .join(Campaign, Campaign.id == DialerSession.campaign_id)
        .where(and_(*sess_conds))
        .group_by(DialerSession.user_id)
        .subquery()
    )

    # Summary query across all matched agents
    summary_stmt = (
        select(
            func.count(distinct(User.id)).label("total_agents"),
            func.coalesce(func.sum(lead_agg.c.assigned_leads), 0).label("total_assigned_leads"),
            func.coalesce(func.sum(call_agg.c.placed_calls), 0).label("total_placed_calls"),
            func.coalesce(func.sum(call_agg.c.connected_calls), 0).label("total_connected_calls"),
            func.coalesce(func.sum(call_agg.c.total_talk_time_seconds), 0).label("total_talk_time_seconds"),
            func.coalesce(func.sum(call_agg.c.converted_calls), 0).label("total_converted_calls"),
        )
        .select_from(User)
        .outerjoin(lead_agg, User.id == lead_agg.c.user_id)
        .outerjoin(call_agg, User.id == call_agg.c.user_id)
        .where(and_(*user_conditions))
    )
    sum_res = await db.execute(summary_stmt)
    sum_row = sum_res.one()

    tot_agents = int(sum_row.total_agents or 0)
    tot_placed = int(sum_row.total_placed_calls or 0)
    tot_conn = int(sum_row.total_connected_calls or 0)
    tot_conv = int(sum_row.total_converted_calls or 0)
    overall_cr = round((tot_conn / tot_placed * 100), 1) if tot_placed > 0 else 0.0
    overall_conv_r = round((tot_conv / tot_conn * 100), 1) if tot_conn > 0 else 0.0

    summary_data = AutodialerAgentReportSummary(
        total_agents=tot_agents,
        total_assigned_leads=int(sum_row.total_assigned_leads or 0),
        total_placed_calls=tot_placed,
        total_connected_calls=tot_conn,
        total_talk_time_seconds=int(sum_row.total_talk_time_seconds or 0),
        total_converted_calls=tot_conv,
        overall_connect_rate_pct=overall_cr,
        overall_conversion_rate_pct=overall_conv_r,
    )

    total_records = tot_agents
    total_pages = (total_records + page_size - 1) // page_size if total_records > 0 else 0

    ManagerUser = aliased(User)
    LatestSession = aliased(DialerSession)

    items_query = (
        select(
            User.id,
            User.full_name,
            User.email,
            User.phone,
            User.role,
            User.designation_id,
            Designation.title.label("designation_title"),
            User.reports_to_user_id,
            ManagerUser.full_name.label("manager_name"),
            func.coalesce(lead_agg.c.assigned_leads, 0).label("assigned_leads"),
            func.coalesce(lead_agg.c.pending_leads, 0).label("pending_leads"),
            func.coalesce(lead_agg.c.retry_leads, 0).label("retry_leads"),
            func.coalesce(lead_agg.c.completed_leads, 0).label("completed_leads"),
            func.coalesce(call_agg.c.placed_calls, 0).label("placed_calls"),
            func.coalesce(call_agg.c.connected_calls, 0).label("connected_calls"),
            func.coalesce(call_agg.c.total_talk_time_seconds, 0).label("total_talk_time_seconds"),
            func.coalesce(call_agg.c.converted_calls, 0).label("converted_calls"),
            func.coalesce(call_agg.c.interested_calls, 0).label("interested_calls"),
            func.coalesce(call_agg.c.callback_calls, 0).label("callback_calls"),
            func.coalesce(sess_agg.c.total_sessions, 0).label("total_sessions_count"),
            func.coalesce(sess_agg.c.total_paused_seconds, 0).label("total_paused_seconds"),
            LatestSession.status.label("session_status"),
            LatestSession.last_heartbeat_at.label("last_heartbeat_at"),
        )
        .select_from(User)
        .outerjoin(lead_agg, User.id == lead_agg.c.user_id)
        .outerjoin(call_agg, User.id == call_agg.c.user_id)
        .outerjoin(sess_agg, User.id == sess_agg.c.user_id)
        .outerjoin(LatestSession, sess_agg.c.latest_session_id == LatestSession.id)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .outerjoin(ManagerUser, User.reports_to_user_id == ManagerUser.id)
        .where(and_(*user_conditions))
    )

    sort_column_map = {
        "full_name": User.full_name,
        "assigned_leads": func.coalesce(lead_agg.c.assigned_leads, 0),
        "placed_calls": func.coalesce(call_agg.c.placed_calls, 0),
        "connected_calls": func.coalesce(call_agg.c.connected_calls, 0),
        "total_talk_time_seconds": func.coalesce(call_agg.c.total_talk_time_seconds, 0),
        "converted_calls": func.coalesce(call_agg.c.converted_calls, 0),
    }
    sort_expr = sort_column_map.get(sort_by, func.coalesce(call_agg.c.placed_calls, 0))
    if sort_order == "asc":
        items_query = items_query.order_by(sort_expr.asc(), User.id.asc())
    else:
        items_query = items_query.order_by(sort_expr.desc(), User.id.asc())

    items_query = items_query.offset((page - 1) * page_size).limit(page_size)
    items_res = await db.execute(items_query)
    rows = items_res.all()

    items: List[AutodialerAgentPerformanceItem] = []
    for row in rows:
        p_calls = int(row.placed_calls or 0)
        c_calls = int(row.connected_calls or 0)
        talk_secs = int(row.total_talk_time_seconds or 0)
        conv_calls = int(row.converted_calls or 0)
        a_leads = int(row.assigned_leads or 0)
        comp_leads = int(row.completed_leads or 0)

        conn_pct = round((c_calls / p_calls * 100), 1) if p_calls > 0 else 0.0
        avg_talk = round(talk_secs / c_calls) if c_calls > 0 else 0
        conv_pct = round((conv_calls / c_calls * 100), 1) if c_calls > 0 else 0.0
        disp_pct = round((comp_leads / a_leads * 100), 1) if a_leads > 0 else 0.0

        role_val = row.role.value if hasattr(row.role, "value") else str(row.role)
        sess_status = row.session_status.value if hasattr(row.session_status, "value") else (str(row.session_status) if row.session_status else None)

        items.append(
            AutodialerAgentPerformanceItem(
                user_id=row.id,
                full_name=row.full_name,
                email=row.email,
                phone=row.phone,
                role=role_val,
                designation_id=row.designation_id,
                designation_title=row.designation_title,
                reports_to_user_id=row.reports_to_user_id,
                manager_name=row.manager_name,
                assigned_leads=a_leads,
                pending_leads=int(row.pending_leads or 0),
                retry_leads=int(row.retry_leads or 0),
                completed_leads=comp_leads,
                disposed_pct=disp_pct,
                placed_calls=p_calls,
                connected_calls=c_calls,
                connect_rate_pct=conn_pct,
                total_talk_time_seconds=talk_secs,
                avg_talk_time_seconds=avg_talk,
                converted_calls=conv_calls,
                conversion_rate_pct=conv_pct,
                interested_calls=int(row.interested_calls or 0),
                callback_calls=int(row.callback_calls or 0),
                session_status=sess_status,
                last_heartbeat_at=row.last_heartbeat_at,
                total_sessions_count=int(row.total_sessions_count or 0),
                total_paused_seconds=int(row.total_paused_seconds or 0),
            )
        )

    range_info = DateRangeInfo(
        from_date=from_date.isoformat(),
        to_date=to_date.isoformat(),
        days=days,
    )

    return AutodialerAgentReportResponse(
        range=range_info,
        summary=summary_data,
        pagination=AutodialerAgentReportPagination(
            total_records=total_records,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        ),
        items=items,
    )


# ==============================================================================
# DASHBOARD DRILLDOWN SERVICES
# ==============================================================================

def resolve_dashboard_dates(
    from_str: Optional[str],
    to_str: Optional[str],
    preset: Optional[str],
    org_tz: str,
) -> Tuple[date, date, int, datetime, datetime, DateRangeInfo]:
    tz = zoneinfo.ZoneInfo(org_tz)
    now_local = datetime.now(tz)
    today_local = now_local.date()

    has_custom_range = bool(from_str and to_str and (not preset or preset.lower() == "custom"))

    if has_custom_range:
        from_d, to_d, days = parse_and_validate_dates(from_str, to_str)
    elif preset:
        p = preset.lower().strip()
        if p == "today":
            from_d = today_local
            to_d = today_local
        elif p == "yesterday":
            from_d = today_local - timedelta(days=1)
            to_d = from_d
        elif p == "30d":
            from_d = today_local - timedelta(days=29)
            to_d = today_local
        else:  # default 7d
            from_d = today_local - timedelta(days=6)
            to_d = today_local
        days = (to_d - from_d).days + 1
    elif from_str and to_str:
        from_d, to_d, days = parse_and_validate_dates(from_str, to_str)
    else:
        from_d = today_local - timedelta(days=6)
        to_d = today_local
        days = (to_d - from_d).days + 1

    utc_start, utc_end = get_utc_window(from_d, to_d, org_tz)
    prev_from_d = from_d - timedelta(days=days)
    prev_to_d = to_d - timedelta(days=days)

    range_info = DateRangeInfo(
        from_date=from_d.isoformat(),
        to_date=to_d.isoformat(),
        previous_from=prev_from_d.isoformat(),
        previous_to=prev_to_d.isoformat(),
        days=days,
    )
    return from_d, to_d, days, utc_start, utc_end, range_info


async def get_dashboard_call_drilldown(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    category: str = "total",
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    preset: Optional[str] = None,
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    user_id: Optional[int] = None,
    search: Optional[str] = None,
    call_source: Optional[str] = None,
    page: int = 1,
    page_size: int = 25,
) -> DashboardCallDrilldownResponse:
    from_d, to_d, days, utc_start, utc_end, range_info = resolve_dashboard_dates(
        from_str, to_str, preset, org_tz
    )

    effective_ids, is_empty = await resolve_effective_user_ids(
        db, allowed_user_ids, designation_id=designation_id, manager_id=manager_id, user_id=user_id
    )

    if is_empty:
        return DashboardCallDrilldownResponse(
            category=category,
            range=range_info,
            items=[],
            total_count=0,
            page=page,
            page_size=page_size,
            total_pages=0,
            summary=DashboardCallSummaryCounts(),
        )

    base_conditions = [
        CallLog.call_timestamp >= utc_start,
        CallLog.call_timestamp < utc_end,
    ]
    if effective_ids is not None:
        base_conditions.append(CallLog.user_id.in_(effective_ids))

    is_missed = and_(
        func.lower(CallLog.direction) == "incoming",
        func.lower(CallLog.status) == "missed",
    )

    # 1. Summary counts for this filter scope
    sum_stmt = select(
        func.count(CallLog.id).label("total_calls"),
        func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered_calls"),
        func.count(CallLog.id).filter(is_missed).label("missed_calls"),
        func.count(CallLog.id).filter(and_(is_missed, responded_anytime_expr(CallLog))).label("responded_calls"),
        func.coalesce(
            func.sum(CallLog.duration_seconds).filter(
                func.lower(CallLog.status).in_(["completed", "dropped"])
            ),
            0,
        ).label("talk_time_seconds"),
        func.count(distinct(CallLog.user_id)).label("active_agents"),
    ).where(and_(*base_conditions))
    sum_res = await db.execute(sum_stmt)
    sum_row = sum_res.one()

    tot_c = int(sum_row.total_calls or 0)
    ans_c = int(sum_row.answered_calls or 0)
    mis_c = int(sum_row.missed_calls or 0)
    resp_c = int(sum_row.responded_calls or 0)
    unresp_c = max(0, mis_c - resp_c)
    talk_sec = int(sum_row.talk_time_seconds or 0)
    act_ag = int(sum_row.active_agents or 0)

    summary_counts = DashboardCallSummaryCounts(
        total_calls=tot_c,
        answered_calls=ans_c,
        missed_calls=mis_c,
        responded_calls=resp_c,
        unresponded_calls=unresp_c,
        talk_time_seconds=talk_sec,
        active_agents=act_ag,
    )

    # 2. Category filtering
    filter_conditions = list(base_conditions)
    cat_clean = (category or "total").strip().lower()

    if cat_clean == "answered":
        filter_conditions.append(func.lower(CallLog.status) == "completed")
    elif cat_clean in ("missed", "recovery"):
        filter_conditions.append(is_missed)
    elif cat_clean == "responded":
        filter_conditions.append(and_(is_missed, responded_anytime_expr(CallLog)))
    elif cat_clean == "unresponded":
        filter_conditions.append(and_(is_missed, ~responded_anytime_expr(CallLog)))
    elif cat_clean in ("total", "all"):
        pass
    else:
        filter_conditions.append(func.lower(CallLog.status) == cat_clean)

    if call_source and call_source.strip():
        filter_conditions.append(func.lower(CallLog.call_source) == call_source.strip().lower())

    if search and search.strip():
        s = f"%{search.strip()}%"
        u_stmt = select(User.id).where(User.full_name.ilike(s))
        if effective_ids is not None:
            u_stmt = u_stmt.where(User.id.in_(effective_ids))
        matched_uids = (await db.execute(u_stmt)).scalars().all()

        lead_stmt = select(Lead.id, Lead.phone).where(
            or_(
                Lead.first_name.ilike(s),
                Lead.last_name.ilike(s),
                func.concat(Lead.first_name, " ", func.coalesce(Lead.last_name, "")).ilike(s),
            )
        )
        lead_rows = (await db.execute(lead_stmt)).all()
        matched_lead_ids = [r[0] for r in lead_rows if r[0]]
        matched_lead_phones = [r[1] for r in lead_rows if r[1]]

        search_or = [CallLog.phone_number.ilike(s)]
        if matched_uids:
            search_or.append(CallLog.user_id.in_(matched_uids))
        if matched_lead_ids:
            search_or.append(CallLog.lead_id.in_(matched_lead_ids))
        if matched_lead_phones:
            search_or.append(CallLog.phone_number.in_(matched_lead_phones))
        filter_conditions.append(or_(*search_or))

    # 3. Total matching rows
    cnt_stmt = select(func.count(CallLog.id)).where(and_(*filter_conditions))
    total_count = int((await db.execute(cnt_stmt)).scalar() or 0)
    total_pages = (total_count + page_size - 1) // page_size if total_count > 0 else 0

    # 4. Fetch items with pagination
    items_stmt = (
        select(
            CallLog,
            Campaign,
            User,
            Designation,
            responded_anytime_expr(CallLog).label("is_responded"),
        )
        .outerjoin(Campaign, CallLog.campaign_id == Campaign.id)
        .join(User, CallLog.user_id == User.id)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .where(and_(*filter_conditions))
        .order_by(desc(CallLog.call_timestamp), desc(CallLog.id))
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await db.execute(items_stmt)).all()

    # 5. Batch resolve lookups
    page_lead_ids: Set[int] = {r[0].lead_id for r in rows if r[0].lead_id}
    page_missing_phones: Set[str] = {
        r[0].phone_number for r in rows if not r[0].lead_id and r[0].phone_number
    }
    lead_map = await batch_resolve_leads(db, page_lead_ids, page_missing_phones)

    page_all_phones: Set[str] = {r[0].phone_number for r in rows if r[0].phone_number}
    colleague_map = await batch_resolve_colleagues(db, page_all_phones)

    page_sids: Set[str] = {r[0].system_call_id for r in rows if r[0].system_call_id}
    dialer_map = await batch_resolve_dialer_logs(db, page_sids)

    # 6. Assemble DashboardCallItem
    items: List[DashboardCallItem] = []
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
            lead_brief = DrilldownLeadBrief(id=lid, name=lname)

        colleague_brief = None
        if cl.phone_number:
            c_raw = cl.phone_number.strip()
            c_norm = normalize_phone_number(c_raw) or c_raw
            c_digits = re.sub(r"\D", "", c_raw)
            c_item = (
                colleague_map.get(c_raw)
                or colleague_map.get(c_norm)
                or (colleague_map.get(c_digits[-10:]) if len(c_digits) >= 10 else None)
            )
            if c_item:
                colleague_brief = DrilldownColleagueBrief(
                    id=c_item.id,
                    full_name=c_item.full_name,
                    designation_title=c_item.designation_title,
                    phone_type=c_item.phone_type,
                )
        is_internal = colleague_brief is not None

        cmp_brief = DrilldownCampaignBrief(id=cmp.id, name=cmp.name) if cmp else None
        if not cmp_brief and lead_cmp_id and lead_cmp_name:
            cmp_brief = DrilldownCampaignBrief(id=lead_cmp_id, name=lead_cmp_name)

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
        call_is_missed = (cl.direction or "").lower() == "incoming" and (cl.status or "").lower() == "missed"

        duration = 0 if (cl.status or "").lower() == "missed" else (cl.duration_seconds or 0)

        items.append(
            DashboardCallItem(
                id=cl.id,
                system_call_id=cl.system_call_id,
                call_timestamp=cl.call_timestamp,
                employee=DrilldownEmployeeBrief(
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
                duration_seconds=duration,
                outcome=DrilldownOutcomeInfo(**outcome_dict),
                disposition=final_disp,
                notes=final_notes,
                disposition_pending=d_pending,
                not_connected_reason=cl.not_connected_reason,
                call_source=cl.call_source or "manual",
                has_recording=bool(cl.recording_url and cl.recording_url.strip()),
                responded=bool(is_resp) if call_is_missed else None,
            )
        )

    return DashboardCallDrilldownResponse(
        category=cat_clean,
        range=range_info,
        items=items,
        total_count=total_count,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        summary=summary_counts,
    )


async def get_dashboard_agent_drilldown(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    preset: Optional[str] = None,
    manager_id: Optional[int] = None,
    status: Optional[str] = "active",
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 25,
    sort_by: str = "total_calls",
    sort_order: str = "desc",
) -> ActiveAgentsDrilldownResponse:
    from_d, to_d, days, utc_start, utc_end, range_info = resolve_dashboard_dates(
        from_str, to_str, preset, org_tz
    )

    effective_ids, is_empty = await resolve_effective_user_ids(
        db, allowed_user_ids, manager_id=manager_id
    )

    if is_empty:
        return ActiveAgentsDrilldownResponse(
            range=range_info,
            items=[],
            pagination=ActiveAgentsPagination(total_records=0, page=page, page_size=page_size, total_pages=0),
            summary=ActiveAgentsDrilldownSummary(active_agents=0, total_agents=0, activity_rate_pct=0.0),
        )

    missed_cond = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")

    call_agg = (
        select(
            CallLog.user_id.label("user_id"),
            func.count(CallLog.id).label("total_calls"),
            func.count(CallLog.id).filter(func.lower(CallLog.status) == "completed").label("answered_calls"),
            func.count(CallLog.id).filter(missed_cond).label("missed_calls"),
            func.count(CallLog.id).filter(and_(missed_cond, responded_anytime_expr(CallLog))).label("responded_calls"),
            func.count(CallLog.id).filter(func.lower(CallLog.direction) == "incoming").label("incoming_calls"),
            func.count(CallLog.id).filter(func.lower(CallLog.direction) == "outgoing").label("outgoing_calls"),
            func.coalesce(
                func.sum(CallLog.duration_seconds).filter(
                    func.lower(CallLog.status).in_(["completed", "dropped"])
                ),
                0,
            ).label("total_talk_time_seconds"),
            func.max(CallLog.call_timestamp).label("last_call_at"),
        )
        .where(
            CallLog.call_timestamp >= utc_start,
            CallLog.call_timestamp < utc_end,
        )
        .group_by(CallLog.user_id)
        .subquery()
    )

    user_conditions = [User.status == TenantUserStatus.ACTIVE]
    if effective_ids is not None:
        user_conditions.append(User.id.in_(effective_ids))

    if search and search.strip():
        s = f"%{search.strip()}%"
        user_conditions.append(
            or_(
                User.full_name.ilike(s),
                User.email.ilike(s),
                User.phone.ilike(s),
            )
        )

    # 1. Summary of active vs total agents
    summary_stmt = (
        select(
            func.count(distinct(User.id)).label("total_agents"),
            func.count(distinct(case((call_agg.c.total_calls > 0, User.id), else_=None))).label("active_agents"),
            func.coalesce(func.sum(call_agg.c.total_calls), 0).label("total_calls"),
            func.coalesce(func.sum(call_agg.c.answered_calls), 0).label("answered_calls"),
            func.coalesce(func.sum(call_agg.c.missed_calls), 0).label("missed_calls"),
            func.coalesce(func.sum(call_agg.c.total_talk_time_seconds), 0).label("total_talk_time_seconds"),
        )
        .select_from(User)
        .outerjoin(call_agg, User.id == call_agg.c.user_id)
        .where(and_(*user_conditions))
    )
    sum_res = await db.execute(summary_stmt)
    sum_row = sum_res.one()

    tot_agents = int(sum_row.total_agents or 0)
    act_agents = int(sum_row.active_agents or 0)
    act_rate = round((act_agents / tot_agents) * 100, 2) if tot_agents > 0 else 0.0

    drilldown_summary = ActiveAgentsDrilldownSummary(
        active_agents=act_agents,
        total_agents=tot_agents,
        activity_rate_pct=act_rate,
        total_calls=int(sum_row.total_calls or 0),
        answered_calls=int(sum_row.answered_calls or 0),
        missed_calls=int(sum_row.missed_calls or 0),
        talk_time_seconds=int(sum_row.total_talk_time_seconds or 0),
    )

    # 2. Status filter
    status_clean = (status or "active").strip().lower()
    item_conditions = list(user_conditions)
    if status_clean == "active":
        item_conditions.append(call_agg.c.total_calls > 0)

    # 3. Count total records
    cnt_stmt = (
        select(func.count(distinct(User.id)))
        .select_from(User)
        .outerjoin(call_agg, User.id == call_agg.c.user_id)
        .where(and_(*item_conditions))
    )
    total_records = int((await db.execute(cnt_stmt)).scalar() or 0)
    total_pages = (total_records + page_size - 1) // page_size if total_records > 0 else 0

    # 4. Sorting & Paginated Fetch
    ManagerUser = aliased(User)

    order_col = func.coalesce(call_agg.c.total_calls, 0)
    if sort_by == "answered_calls":
        order_col = func.coalesce(call_agg.c.answered_calls, 0)
    elif sort_by == "missed_calls":
        order_col = func.coalesce(call_agg.c.missed_calls, 0)
    elif sort_by == "talk_time_seconds":
        order_col = func.coalesce(call_agg.c.total_talk_time_seconds, 0)
    elif sort_by == "full_name":
        order_col = User.full_name

    order_expr = order_col.asc() if sort_order.lower() == "asc" else order_col.desc()

    items_stmt = (
        select(
            User.id,
            User.full_name,
            User.email,
            User.phone,
            User.role,
            User.status,
            User.designation_id,
            Designation.title.label("designation_title"),
            ManagerUser.full_name.label("manager_name"),
            func.coalesce(call_agg.c.total_calls, 0).label("total_calls"),
            func.coalesce(call_agg.c.answered_calls, 0).label("answered_calls"),
            func.coalesce(call_agg.c.missed_calls, 0).label("missed_calls"),
            func.coalesce(call_agg.c.responded_calls, 0).label("responded_calls"),
            func.coalesce(call_agg.c.incoming_calls, 0).label("incoming_calls"),
            func.coalesce(call_agg.c.outgoing_calls, 0).label("outgoing_calls"),
            func.coalesce(call_agg.c.total_talk_time_seconds, 0).label("total_talk_time_seconds"),
            call_agg.c.last_call_at,
        )
        .select_from(User)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .outerjoin(ManagerUser, User.reports_to_user_id == ManagerUser.id)
        .outerjoin(call_agg, User.id == call_agg.c.user_id)
        .where(and_(*item_conditions))
        .order_by(order_expr, desc(User.id))
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await db.execute(items_stmt)).all()

    items: List[ActiveAgentItem] = []
    for r in rows:
        t_calls = int(r.total_calls or 0)
        a_calls = int(r.answered_calls or 0)
        m_calls = int(r.missed_calls or 0)
        r_calls = int(r.responded_calls or 0)
        u_calls = max(0, m_calls - r_calls)
        tt_sec = int(r.total_talk_time_seconds or 0)
        avg_dur = round(tt_sec / t_calls) if t_calls > 0 else 0
        ans_rate = round((a_calls / t_calls) * 100, 2) if t_calls > 0 else 0.0

        items.append(
            ActiveAgentItem(
                id=r.id,
                full_name=r.full_name,
                email=r.email,
                phone=r.phone,
                role=r.role.value if hasattr(r.role, "value") else str(r.role),
                status=r.status.value if hasattr(r.status, "value") else str(r.status),
                designation_id=r.designation_id,
                designation_title=r.designation_title,
                manager_name=r.manager_name,
                is_active=(t_calls > 0),
                total_calls=t_calls,
                answered_calls=a_calls,
                missed_calls=m_calls,
                responded_calls=r_calls,
                unresponded_calls=u_calls,
                incoming_calls=int(r.incoming_calls or 0),
                outgoing_calls=int(r.outgoing_calls or 0),
                talk_time_seconds=tt_sec,
                avg_duration_seconds=avg_dur,
                answer_rate_pct=ans_rate,
                last_call_at=r.last_call_at,
            )
        )

    return ActiveAgentsDrilldownResponse(
        range=range_info,
        items=items,
        pagination=ActiveAgentsPagination(
            total_records=total_records,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        ),
        summary=drilldown_summary,
    )


# ==============================================================================
# AUTODIALER DRILLDOWN SERVICES
# ==============================================================================

async def get_autodialer_calls_drilldown(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    category: str = "all",
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    preset: Optional[str] = None,
    campaign_id: Optional[int] = None,
    user_id: Optional[int] = None,
    designation_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 25,
) -> AutodialerCallDrilldownResponse:
    from_d, to_d, days, utc_start, utc_end, range_info = resolve_dashboard_dates(
        from_str, to_str, preset, org_tz
    )

    effective_ids, is_empty = await resolve_effective_user_ids(
        db, allowed_user_ids, designation_id=designation_id, manager_id=manager_id, user_id=user_id
    )

    if is_empty:
        return AutodialerCallDrilldownResponse(
            category=category,
            range=range_info,
            items=[],
            total_count=0,
            page=page,
            page_size=page_size,
            total_pages=0,
            summary=AutodialerCallDrilldownSummary(),
        )

    # Base conditions strictly matching autodialer campaigns
    base_conditions = [
        DialerCallLog.created_at >= utc_start,
        DialerCallLog.created_at < utc_end,
        Campaign.campaign_type == CampaignType.AUTODIALER.value,
        Campaign.status != CampaignStatus.DELETED.value,
        Campaign.deleted_at.is_(None),
    ]
    if effective_ids is not None:
        base_conditions.append(DialerCallLog.user_id.in_(effective_ids))
    if campaign_id is not None:
        base_conditions.append(DialerSession.campaign_id == campaign_id)

    # 1. Summary Query for all dialer calls in this scope
    is_conn = func.lower(DialerCallLog.call_category) == "connected"
    is_cb = or_(
        func.lower(DialerCallLog.disposition) == "callback_requested",
        DialerCallLog.callback_requested_at.is_not(None),
    )

    sum_stmt = (
        select(
            func.count(DialerCallLog.id).label("total_call_attempts"),
            func.count(DialerCallLog.id).filter(is_conn).label("connected_calls"),
            func.count(DialerCallLog.id).filter(is_cb).label("callbacks_scheduled"),
        )
        .join(DialerSession, DialerCallLog.session_id == DialerSession.id)
        .join(Campaign, DialerSession.campaign_id == Campaign.id)
        .where(and_(*base_conditions))
    )
    sum_res = await db.execute(sum_stmt)
    sum_row = sum_res.one()

    tot_attempts = int(sum_row.total_call_attempts or 0)
    conn_calls = int(sum_row.connected_calls or 0)
    unsucc_calls = max(0, tot_attempts - conn_calls)
    cb_sched = int(sum_row.callbacks_scheduled or 0)
    conn_rate = round((conn_calls / tot_attempts * 100), 1) if tot_attempts > 0 else 0.0

    summary_counts = AutodialerCallDrilldownSummary(
        total_call_attempts=tot_attempts,
        connected_calls=conn_calls,
        unsuccessful_calls=unsucc_calls,
        callbacks_scheduled=cb_sched,
        connect_rate_pct=conn_rate,
    )

    # 2. Category filtering
    filter_conditions = list(base_conditions)
    cat_clean = (category or "all").strip().lower()

    if cat_clean == "connected":
        filter_conditions.append(is_conn)
    elif cat_clean in ("unsuccessful", "not_connected"):
        filter_conditions.append(not_(is_conn))
    elif cat_clean in ("callbacks", "callback"):
        filter_conditions.append(is_cb)
    elif cat_clean in ("all", "total"):
        pass
    else:
        filter_conditions.append(func.lower(DialerCallLog.disposition) == cat_clean)

    if search and search.strip():
        s = f"%{search.strip()}%"
        filter_conditions.append(
            or_(
                Lead.first_name.ilike(s),
                Lead.last_name.ilike(s),
                Lead.phone.ilike(s),
                User.full_name.ilike(s),
                Campaign.name.ilike(s),
            )
        )

    # 3. Total matching records
    cnt_stmt = (
        select(func.count(DialerCallLog.id))
        .join(DialerSession, DialerCallLog.session_id == DialerSession.id)
        .join(Campaign, DialerSession.campaign_id == Campaign.id)
        .outerjoin(Lead, DialerCallLog.lead_id == Lead.id)
        .outerjoin(User, DialerCallLog.user_id == User.id)
        .where(and_(*filter_conditions))
    )
    total_count = int((await db.execute(cnt_stmt)).scalar() or 0)
    total_pages = (total_count + page_size - 1) // page_size if total_count > 0 else 0

    # 4. Fetch items with pagination
    items_stmt = (
        select(
            DialerCallLog,
            Campaign.id.label("camp_id"),
            Campaign.name.label("camp_name"),
            User.id.label("u_id"),
            User.full_name.label("u_name"),
            Designation.title.label("dsg_title"),
            Lead.id.label("l_id"),
            func.concat(Lead.first_name, " ", func.coalesce(Lead.last_name, "")).label("l_name"),
            Lead.phone.label("l_phone"),
        )
        .join(DialerSession, DialerCallLog.session_id == DialerSession.id)
        .join(Campaign, DialerSession.campaign_id == Campaign.id)
        .join(User, DialerCallLog.user_id == User.id)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .outerjoin(Lead, DialerCallLog.lead_id == Lead.id)
        .where(and_(*filter_conditions))
        .order_by(desc(DialerCallLog.created_at), desc(DialerCallLog.id))
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await db.execute(items_stmt)).all()

    items: List[AutodialerCallItem] = []
    for cl, c_id, c_name, u_id, u_name, d_title, l_id, l_name, l_phone in rows:
        items.append(
            AutodialerCallItem(
                id=cl.id,
                system_call_id=cl.system_call_id,
                call_timestamp=cl.created_at,
                campaign_id=c_id,
                campaign_name=c_name,
                user_id=u_id,
                user_name=u_name,
                designation_title=d_title,
                lead_id=l_id,
                lead_name=l_name.strip() if l_name else None,
                lead_phone=l_phone or cl.customer_number or "",
                call_category=cl.call_category or "not_connected",
                call_sub_reason=cl.call_sub_reason,
                disposition=cl.disposition,
                notes=cl.notes,
                duration_seconds=int(cl.duration_seconds or 0),
                callback_requested_at=cl.callback_requested_at,
            )
        )

    return AutodialerCallDrilldownResponse(
        category=cat_clean,
        range=range_info,
        items=items,
        total_count=total_count,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        summary=summary_counts,
    )


async def get_autodialer_warriors_drilldown(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    preset: Optional[str] = None,
    campaign_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    status: Optional[str] = "active",  # "active" | "all"
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 25,
    sort_by: str = "total_attempts",
    sort_order: str = "desc",
) -> AutodialerWarriorDrilldownResponse:
    from_d, to_d, days, utc_start, utc_end, range_info = resolve_dashboard_dates(
        from_str, to_str, preset, org_tz
    )

    effective_ids, is_empty = await resolve_effective_user_ids(
        db, allowed_user_ids, manager_id=manager_id
    )

    if is_empty:
        return AutodialerWarriorDrilldownResponse(
            range=range_info,
            items=[],
            pagination=ActiveAgentsPagination(total_records=0, page=page, page_size=page_size, total_pages=0),
            summary=AutodialerWarriorDrilldownSummary(),
        )

    # Call aggregation per user from DialerCallLog
    call_conditions = [
        DialerCallLog.created_at >= utc_start,
        DialerCallLog.created_at < utc_end,
        Campaign.campaign_type == CampaignType.AUTODIALER.value,
        Campaign.status != CampaignStatus.DELETED.value,
        Campaign.deleted_at.is_(None),
    ]
    if campaign_id is not None:
        call_conditions.append(DialerSession.campaign_id == campaign_id)

    call_agg = (
        select(
            DialerCallLog.user_id.label("user_id"),
            func.count(DialerCallLog.id).label("total_attempts"),
            func.count(DialerCallLog.id).filter(func.lower(DialerCallLog.call_category) == "connected").label("connected_calls"),
            func.coalesce(
                func.sum(DialerCallLog.duration_seconds).filter(func.lower(DialerCallLog.call_category) == "connected"),
                0,
            ).label("total_dialing_time_seconds"),
            func.max(DialerCallLog.created_at).label("last_call_at"),
        )
        .join(DialerSession, DialerCallLog.session_id == DialerSession.id)
        .join(Campaign, DialerSession.campaign_id == Campaign.id)
        .where(and_(*call_conditions))
        .group_by(DialerCallLog.user_id)
        .subquery()
    )

    # Session aggregation per user from DialerSession
    session_conditions = [
        DialerSession.created_at >= utc_start,
        DialerSession.created_at < utc_end,
        Campaign.campaign_type == CampaignType.AUTODIALER.value,
        Campaign.status != CampaignStatus.DELETED.value,
        Campaign.deleted_at.is_(None),
    ]
    if campaign_id is not None:
        session_conditions.append(DialerSession.campaign_id == campaign_id)

    session_agg = (
        select(
            DialerSession.user_id.label("user_id"),
            func.count(DialerSession.id).label("total_sessions"),
            func.coalesce(func.sum(DialerSession.total_paused_seconds), 0).label("total_paused_seconds"),
            func.max(DialerSession.created_at).label("last_session_at"),
        )
        .join(Campaign, DialerSession.campaign_id == Campaign.id)
        .where(and_(*session_conditions))
        .group_by(DialerSession.user_id)
        .subquery()
    )

    # User base query
    user_conditions = [User.status == TenantUserStatus.ACTIVE]
    if effective_ids is not None:
        user_conditions.append(User.id.in_(effective_ids))

    if search and search.strip():
        s = f"%{search.strip()}%"
        user_conditions.append(
            or_(
                User.full_name.ilike(s),
                User.email.ilike(s),
                User.phone.ilike(s),
            )
        )

    # Summary calculation across all users in scope
    summary_stmt = (
        select(
            func.count(distinct(User.id)).label("total_warriors"),
            func.count(distinct(case((or_(call_agg.c.total_attempts > 0, session_agg.c.total_sessions > 0), User.id), else_=None))).label("active_warriors"),
            func.coalesce(func.sum(call_agg.c.total_attempts), 0).label("total_call_attempts"),
            func.coalesce(func.sum(call_agg.c.connected_calls), 0).label("connected_calls"),
            func.coalesce(func.sum(session_agg.c.total_paused_seconds), 0).label("total_paused_seconds"),
        )
        .select_from(User)
        .outerjoin(call_agg, User.id == call_agg.c.user_id)
        .outerjoin(session_agg, User.id == session_agg.c.user_id)
        .where(and_(*user_conditions))
    )
    sum_res = await db.execute(summary_stmt)
    sum_row = sum_res.one()

    tot_w = int(sum_row.total_warriors or 0)
    act_w = int(sum_row.active_warriors or 0)
    act_rate = round((act_w / tot_w * 100), 1) if tot_w > 0 else 0.0
    tot_att = int(sum_row.total_call_attempts or 0)
    conn_c = int(sum_row.connected_calls or 0)
    unsucc_c = max(0, tot_att - conn_c)
    tot_paused_sec = int(sum_row.total_paused_seconds or 0)

    p_hrs = tot_paused_sec // 3600
    p_mins = (tot_paused_sec % 3600) // 60
    paused_fmt = f"{p_hrs}h {p_mins}m" if p_hrs > 0 else f"{p_mins}m"

    warrior_summary = AutodialerWarriorDrilldownSummary(
        active_warriors=act_w,
        total_warriors=tot_w,
        activity_rate_pct=act_rate,
        total_call_attempts=tot_att,
        connected_calls=conn_c,
        unsuccessful_calls=unsucc_c,
        total_paused_time_formatted=paused_fmt,
    )

    # Filter items by status
    status_clean = (status or "active").strip().lower()
    item_conditions = list(user_conditions)
    if status_clean == "active":
        item_conditions.append(or_(call_agg.c.total_attempts > 0, session_agg.c.total_sessions > 0))

    # Count matching items
    cnt_stmt = (
        select(func.count(distinct(User.id)))
        .select_from(User)
        .outerjoin(call_agg, User.id == call_agg.c.user_id)
        .outerjoin(session_agg, User.id == session_agg.c.user_id)
        .where(and_(*item_conditions))
    )
    total_records = int((await db.execute(cnt_stmt)).scalar() or 0)
    total_pages = (total_records + page_size - 1) // page_size if total_records > 0 else 0

    # Sorting
    order_col = func.coalesce(call_agg.c.total_attempts, 0)
    if sort_by == "connected_calls":
        order_col = func.coalesce(call_agg.c.connected_calls, 0)
    elif sort_by == "dialing_time":
        order_col = func.coalesce(call_agg.c.total_dialing_time_seconds, 0)
    elif sort_by == "paused_time":
        order_col = func.coalesce(session_agg.c.total_paused_seconds, 0)
    elif sort_by == "full_name":
        order_col = User.full_name

    order_expr = order_col.asc() if sort_order.lower() == "asc" else order_col.desc()

    items_stmt = (
        select(
            User.id,
            User.full_name,
            User.email,
            User.phone,
            User.role,
            Designation.title.label("designation_title"),
            func.coalesce(call_agg.c.total_attempts, 0).label("total_attempts"),
            func.coalesce(call_agg.c.connected_calls, 0).label("connected_calls"),
            func.coalesce(call_agg.c.total_dialing_time_seconds, 0).label("total_dialing_time_seconds"),
            call_agg.c.last_call_at,
            func.coalesce(session_agg.c.total_sessions, 0).label("total_sessions"),
            func.coalesce(session_agg.c.total_paused_seconds, 0).label("total_paused_seconds"),
            session_agg.c.last_session_at,
        )
        .select_from(User)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .outerjoin(call_agg, User.id == call_agg.c.user_id)
        .outerjoin(session_agg, User.id == session_agg.c.user_id)
        .where(and_(*item_conditions))
        .order_by(order_expr, desc(User.id))
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await db.execute(items_stmt)).all()

    items: List[AutodialerWarriorDrilldownItem] = []
    for r in rows:
        att = int(r.total_attempts or 0)
        conn = int(r.connected_calls or 0)
        unsucc = max(0, att - conn)
        cr = round((conn / att * 100), 1) if att > 0 else 0.0

        dial_sec = int(r.total_dialing_time_seconds or 0)
        d_hrs = dial_sec // 3600
        d_mins = (dial_sec % 3600) // 60
        dial_fmt = f"{d_hrs}h {d_mins}m" if d_hrs > 0 else f"{d_mins}m"

        pause_sec = int(r.total_paused_seconds or 0)
        p_h = pause_sec // 3600
        p_m = (pause_sec % 3600) // 60
        pause_fmt = f"{p_h}h {p_m}m" if p_h > 0 else f"{p_m}m"

        last_act = r.last_call_at or r.last_session_at
        is_user_active = (att > 0 or int(r.total_sessions or 0) > 0)

        items.append(
            AutodialerWarriorDrilldownItem(
                user_id=r.id,
                full_name=r.full_name,
                email=r.email,
                phone=r.phone,
                designation=r.designation_title,
                role=r.role.value if hasattr(r.role, "value") else str(r.role),
                is_active=is_user_active,
                total_sessions=int(r.total_sessions or 0),
                total_attempts=att,
                connected_calls=conn,
                unsuccessful_calls=unsucc,
                connect_rate_pct=cr,
                total_dialing_time_seconds=dial_sec,
                total_dialing_time_formatted=dial_fmt,
                total_paused_time_seconds=pause_sec,
                total_paused_time_formatted=pause_fmt,
                last_activity_at=last_act,
            )
        )

    return AutodialerWarriorDrilldownResponse(
        range=range_info,
        items=items,
        pagination=ActiveAgentsPagination(
            total_records=total_records,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        ),
        summary=warrior_summary,
    )


async def get_autodialer_leads_drilldown(
    db: AsyncSession,
    org_tz: str,
    allowed_user_ids: Optional[List[int]],
    category: str = "pending",  # "pending" | "converted"
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    preset: Optional[str] = None,
    campaign_id: Optional[int] = None,
    manager_id: Optional[int] = None,
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 25,
    sort_by: str = "pending_leads",
    sort_order: str = "desc",
) -> AutodialerLeadsDrilldownResponse:
    from_d, to_d, days, utc_start, utc_end, range_info = resolve_dashboard_dates(
        from_str, to_str, preset, org_tz
    )

    effective_ids, is_empty = await resolve_effective_user_ids(
        db, allowed_user_ids, manager_id=manager_id
    )

    if is_empty:
        return AutodialerLeadsDrilldownResponse(
            category=category,
            range=range_info,
            items=[],
            pagination=ActiveAgentsPagination(total_records=0, page=page, page_size=page_size, total_pages=0),
            summary=AutodialerLeadsDrilldownSummary(),
        )

    # Lead conditions: ONLY autodialer campaigns
    lead_conditions = [
        Campaign.campaign_type == CampaignType.AUTODIALER.value,
        Campaign.status != CampaignStatus.DELETED.value,
        Campaign.deleted_at.is_(None),
    ]
    if campaign_id is not None:
        lead_conditions.append(Lead.campaign_id == campaign_id)

    # Group leads by assigned user
    is_pend = Lead.status.in_([LeadStatus.ASSIGNED.value, LeadStatus.DIALING.value, "pending"])
    is_retry = Lead.status == LeadStatus.RETRY_PENDING.value
    is_conv = Lead.status.in_([LeadStatus.DISPOSED.value, "converted", "sale_won", "interested"])

    lead_agg = (
        select(
            Lead.assigned_user_id.label("user_id"),
            func.count(Lead.id).label("total_assigned_leads"),
            func.count(Lead.id).filter(is_pend).label("pending_leads"),
            func.count(Lead.id).filter(is_retry).label("retry_pending_leads"),
            func.count(Lead.id).filter(is_conv).label("converted_leads"),
            func.max(Lead.last_called_at).label("last_dialed_at"),
        )
        .join(Campaign, Lead.campaign_id == Campaign.id)
        .where(and_(*lead_conditions))
        .group_by(Lead.assigned_user_id)
        .subquery()
    )

    user_conditions = [User.status == TenantUserStatus.ACTIVE]
    if effective_ids is not None:
        user_conditions.append(User.id.in_(effective_ids))

    if search and search.strip():
        s = f"%{search.strip()}%"
        user_conditions.append(
            or_(
                User.full_name.ilike(s),
                User.email.ilike(s),
                User.phone.ilike(s),
            )
        )

    # Summary
    summary_stmt = (
        select(
            func.count(distinct(User.id)).label("total_agents"),
            func.coalesce(func.sum(lead_agg.c.total_assigned_leads), 0).label("total_assigned_leads"),
            func.coalesce(func.sum(lead_agg.c.pending_leads), 0).label("pending_leads"),
            func.coalesce(func.sum(lead_agg.c.retry_pending_leads), 0).label("retry_pending_leads"),
            func.coalesce(func.sum(lead_agg.c.converted_leads), 0).label("converted_leads"),
        )
        .select_from(User)
        .outerjoin(lead_agg, User.id == lead_agg.c.user_id)
        .where(and_(*user_conditions))
    )
    sum_res = await db.execute(summary_stmt)
    sum_row = sum_res.one()

    tot_agents = int(sum_row.total_agents or 0)
    tot_assigned = int(sum_row.total_assigned_leads or 0)
    p_leads = int(sum_row.pending_leads or 0) + int(sum_row.retry_pending_leads or 0)
    c_leads = int(sum_row.converted_leads or 0)
    conv_rate = round((c_leads / tot_assigned * 100), 1) if tot_assigned > 0 else 0.0

    leads_summary = AutodialerLeadsDrilldownSummary(
        total_leads_in_pipeline=tot_assigned,
        total_leads_pending=p_leads,
        total_leads_converted=c_leads,
        overall_conversion_rate_pct=conv_rate,
        total_agents=tot_agents,
    )

    # Count total users
    cnt_stmt = (
        select(func.count(distinct(User.id)))
        .select_from(User)
        .where(and_(*user_conditions))
    )
    total_records = int((await db.execute(cnt_stmt)).scalar() or 0)
    total_pages = (total_records + page_size - 1) // page_size if total_records > 0 else 0

    # Sorting
    cat_clean = (category or "pending").strip().lower()
    if cat_clean == "converted":
        order_col = func.coalesce(lead_agg.c.converted_leads, 0)
    else:
        order_col = func.coalesce(lead_agg.c.pending_leads, 0) + func.coalesce(lead_agg.c.retry_pending_leads, 0)

    order_expr = order_col.asc() if sort_order.lower() == "asc" else order_col.desc()

    items_stmt = (
        select(
            User.id,
            User.full_name,
            User.email,
            User.phone,
            User.role,
            Designation.title.label("designation_title"),
            func.coalesce(lead_agg.c.total_assigned_leads, 0).label("total_assigned_leads"),
            func.coalesce(lead_agg.c.pending_leads, 0).label("pending_leads"),
            func.coalesce(lead_agg.c.retry_pending_leads, 0).label("retry_pending_leads"),
            func.coalesce(lead_agg.c.converted_leads, 0).label("converted_leads"),
            lead_agg.c.last_dialed_at,
        )
        .select_from(User)
        .outerjoin(Designation, User.designation_id == Designation.id)
        .outerjoin(lead_agg, User.id == lead_agg.c.user_id)
        .where(and_(*user_conditions))
        .order_by(order_expr, desc(User.id))
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await db.execute(items_stmt)).all()

    items: List[AutodialerUserLeadPipelineItem] = []
    for r in rows:
        tot_ass = int(r.total_assigned_leads or 0)
        pend = int(r.pending_leads or 0)
        retry = int(r.retry_pending_leads or 0)
        conv = int(r.converted_leads or 0)
        u_conv_rate = round((conv / tot_ass * 100), 1) if tot_ass > 0 else 0.0

        items.append(
            AutodialerUserLeadPipelineItem(
                user_id=r.id,
                full_name=r.full_name,
                email=r.email,
                phone=r.phone,
                designation=r.designation_title,
                role=r.role.value if hasattr(r.role, "value") else str(r.role),
                total_assigned_leads=tot_ass,
                pending_leads=pend,
                retry_pending_leads=retry,
                converted_leads=conv,
                conversion_rate_pct=u_conv_rate,
                last_dialed_at=r.last_dialed_at,
            )
        )

    return AutodialerLeadsDrilldownResponse(
        category=cat_clean,
        range=range_info,
        items=items,
        pagination=ActiveAgentsPagination(
            total_records=total_records,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        ),
        summary=leads_summary,
    )





