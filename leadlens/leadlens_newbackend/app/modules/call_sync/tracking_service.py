import re
import base64
import csv
import io
import time
from datetime import datetime, timezone, date, time as dtime, timedelta
from zoneinfo import ZoneInfo
from collections import defaultdict
from typing import Dict, Any, List, Optional, Tuple, AsyncGenerator
import asyncio

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_, func, case, literal, exists, desc
from sqlalchemy.orm import aliased
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.sql.expression import FunctionElement

from app.core.datetime_utils import now_ist, make_org_aware, org_now, to_ist, APP_TZ
from app.modules.call_sync.models import CallLog, AuditLog
from app.modules.autodialer.models import OrgSetting
from app.shared.exceptions import BadRequestError, RateLimitError
from app.modules.call_sync.tracking_schemas import (
    TrackingSummaryResponse,
    TrackingRangeInfo,
    TrackingTotals,
    TrackingCounts,
    TrackingWeeklyTrend,
    TrackingWeeklyDay,
    TrackingSyncInfo,
    TrackingCallLogsResponse,
    TrackingCallLogItem,
)


# ==============================================================================
# SQL COMPILER EXTENSIONS (Multi-Tenant Bridge Model: SQLite & Postgres support)
# ==============================================================================

class AddHours(FunctionElement):
    inherit_cache = True


@compiles(AddHours, "sqlite")
def compile_add_hours_sqlite(element, compiler, **kw):
    clauses = list(element.clauses)
    col = compiler.process(clauses[0], **kw)
    hours = clauses[1].value if hasattr(clauses[1], "value") else 24
    return f"datetime({col}, '+{hours} hours')"


@compiles(AddHours, "postgresql")
def compile_add_hours_pg(element, compiler, **kw):
    clauses = list(element.clauses)
    col = compiler.process(clauses[0], **kw)
    hours = clauses[1].value if hasattr(clauses[1], "value") else 24
    return f"({col} + INTERVAL '{hours} hours')"


class LocalDate(FunctionElement):
    inherit_cache = True


@compiles(LocalDate, "sqlite")
def compile_local_date_sqlite(element, compiler, **kw):
    clauses = list(element.clauses)
    col = compiler.process(clauses[0], **kw)
    offset = clauses[1].value if len(clauses) > 1 and hasattr(clauses[1], "value") else "+05:30"
    return f"date({col}, '{offset}')"


@compiles(LocalDate, "postgresql")
def compile_local_date_pg(element, compiler, **kw):
    clauses = list(element.clauses)
    col = compiler.process(clauses[0], **kw)
    tz_name = clauses[2].value if len(clauses) > 2 and hasattr(clauses[2], "value") else "Asia/Kolkata"
    return f"DATE({col} AT TIME ZONE '{tz_name}')"


# ==============================================================================
# RATE LIMITER (In-Memory per user, max 5 exports per minute)
# ==============================================================================

class ExportRateLimiter:
    def __init__(self, max_requests: int = 5, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._history: Dict[int, List[float]] = defaultdict(list)

    def is_allowed(self, user_id: int) -> bool:
        now = time.time()
        window_start = now - self.window_seconds
        recent = [t for t in self._history[user_id] if t > window_start]
        if len(recent) >= self.max_requests:
            self._history[user_id] = recent
            return False
        recent.append(now)
        self._history[user_id] = recent
        return True

    def reset(self, user_id: Optional[int] = None):
        if user_id:
            self._history.pop(user_id, None)
        else:
            self._history.clear()


export_rate_limiter = ExportRateLimiter()


# ==============================================================================
# HELPERS
# ==============================================================================

async def get_org_timezone(db: AsyncSession) -> str:
    """
    Returns organization timezone.
    # TODO: org_settings.timezone ignored for now, all product displays use APP_TZ (Asia/Kolkata).
    """
    return "Asia/Kolkata"


async def get_org_recovery_window_hours(db: AsyncSession) -> int:
    """Returns recovery window hours from org_settings, defaulting to 24."""
    stmt = select(OrgSetting.value).where(OrgSetting.key == "recovery_window_hours")
    res = await db.execute(stmt)
    val = res.scalar_one_or_none()
    if val:
        try:
            return int(val.strip())
        except (ValueError, TypeError):
            pass
    return 24


def resolve_range(
    preset: str = "all",
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    tz_name: str = "Asia/Kolkata",
    max_days: int = 366,
) -> Tuple[Optional[datetime], Optional[datetime], Optional[str], Optional[str]]:
    """
    Resolves range presets into UTC datetime half-open windows [start_utc, end_utc)
    and local dates (from_date, to_date).
    # TODO: org_settings.timezone ignored for now, all product displays use APP_TZ (Asia/Kolkata).
    """
    tz = APP_TZ
    now_local = datetime.now(tz)
    today_local = now_local.date()

    preset_clean = (preset or "all").lower().strip()

    if preset_clean == "all":
        # All: no lower bound.
        return None, None, None, today_local.isoformat()

    elif preset_clean == "today":
        from_d = today_local
        to_d = today_local
    elif preset_clean == "yesterday":
        from_d = today_local - timedelta(days=1)
        to_d = from_d
    elif preset_clean == "7d":
        from_d = today_local - timedelta(days=6)
        to_d = today_local
    elif preset_clean == "30d":
        from_d = today_local - timedelta(days=29)
        to_d = today_local
    elif preset_clean == "custom":
        if not from_str or not to_str:
            raise BadRequestError("Both 'from' and 'to' parameters are required for custom range", code="VALIDATION_ERROR")
        try:
            from_d = date.fromisoformat(from_str.strip())
            to_d = date.fromisoformat(to_str.strip())
        except (ValueError, TypeError):
            raise BadRequestError("Invalid date format for 'from' or 'to'. Expected YYYY-MM-DD", code="VALIDATION_ERROR")
        if to_d < from_d:
            raise BadRequestError("'to' date must be greater than or equal to 'from' date", code="VALIDATION_ERROR")
        if (to_d - from_d).days > max_days:
            raise BadRequestError(f"Date range cannot exceed {max_days} days", code="VALIDATION_ERROR")
    else:
        raise BadRequestError(f"Invalid range preset: '{preset}'. Allowed: all, today, yesterday, 7d, 30d, custom", code="VALIDATION_ERROR")

    # Half-open window in local timezone: [from_d 00:00:00, (to_d + 1 day) 00:00:00)
    start_local = datetime.combine(from_d, dtime.min, tzinfo=tz)
    end_local = datetime.combine(to_d + timedelta(days=1), dtime.min, tzinfo=tz)
    start_utc = start_local.astimezone(timezone.utc)
    end_utc = end_local.astimezone(timezone.utc)
    return start_utc, end_utc, from_d.isoformat(), to_d.isoformat()


def current_week(tz_name: str = "Asia/Kolkata", week_start: str = "sun") -> Tuple[date, date, List[date]]:
    """
    Returns Sunday-to-Saturday dates (or Monday-to-Sunday if week_start='mon') containing today.
    # TODO: org_settings.timezone ignored for now, all product displays use APP_TZ (Asia/Kolkata).
    """
    tz = APP_TZ
    today_local = datetime.now(tz).date()
    ws = (week_start or "sun").lower().strip()
    if ws == "mon":
        days_since_start = today_local.weekday()  # Monday = 0
    else:
        days_since_start = (today_local.weekday() + 1) % 7  # Sunday = 6 -> 0

    start_d = today_local - timedelta(days=days_since_start)
    end_d = start_d + timedelta(days=6)
    days = [start_d + timedelta(days=i) for i in range(7)]
    return start_d, end_d, days


def responded_expr(call_alias, recovery_window_hours: int):
    """
    Shared SQL expression (EXISTS) checking if a missed incoming call has been responded.
    Responded when ANY user in the tenant has a later call on the same phone_number
    within the recovery window that is outgoing (any status) OR incoming completed.
    """
    RespondentCall = aliased(CallLog, name="respondent_call")
    sub = (
        select(1)
        .select_from(RespondentCall)
        .where(
            RespondentCall.phone_number == call_alias.phone_number,
            RespondentCall.call_timestamp > call_alias.call_timestamp,
            RespondentCall.call_timestamp <= AddHours(call_alias.call_timestamp, literal(recovery_window_hours)),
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


def responded_anytime_expr(call_alias):
    """
    Shared SQL expression (EXISTS) checking if a missed incoming call has been responded to.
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


def neutralize_cell(val: Any, is_phone: bool = False) -> str:
    """
    Neutralizes formula injection in CSV/Excel for cells starting with '=', '-', '+', '@'.
    Phone numbers starting with '+' are exempt in CSV and formatted as text in Excel.
    """
    if val is None:
        return ""
    s = str(val)
    if is_phone:
        return s
    if s and s[0] in ("=", "-", "+", "@"):
        return "'" + s
    return s


# ==============================================================================
# SERVICE METHODS
# ==============================================================================

class TrackingService:

    @staticmethod
    async def get_tracking_summary(
        db: AsyncSession,
        user_id: int,
        preset: str = "all",
        from_str: Optional[str] = None,
        to_str: Optional[str] = None,
        week_start: str = "sun",
    ) -> TrackingSummaryResponse:
        """
        Calculates agent personal tracking summary with conditional aggregation:
        1 query for totals, 1 for counts, 1 for weekly trend, 1 for sync.
        """
        tz_name = await get_org_timezone(db)
        recovery_window_hours = await get_org_recovery_window_hours(db)
        preset_clean = (preset or "all").lower()
        start_utc, end_utc, from_date, to_date = resolve_range(preset_clean, from_str, to_str, tz_name)

        try:
            tz = ZoneInfo(tz_name or "Asia/Kolkata")
        except Exception:
            tz = ZoneInfo("Asia/Kolkata")
        now_local = datetime.now(tz)
        offset_str = now_local.strftime("%z")
        if offset_str and len(offset_str) == 5:
            offset_formatted = f"{offset_str[:3]}:{offset_str[3:]}"
        else:
            offset_formatted = "+05:30"

        # 1. Totals Query (conditional aggregation)
        stmt_totals = (
            select(
                func.count(CallLog.id).label("total_logs"),
                func.count(case((func.lower(CallLog.direction) == "incoming", 1))).label("incoming"),
                func.count(case((func.lower(CallLog.direction) == "outgoing", 1))).label("outgoing"),
                func.count(case((func.lower(CallLog.status) == "completed", 1))).label("answered"),
                func.count(case((and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed"), 1))).label("missed"),
                func.count(case((and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "completed"), 1))).label("incoming_answered"),
                func.count(case((and_(func.lower(CallLog.direction) == "outgoing", func.lower(CallLog.status) == "completed"), 1))).label("outgoing_answered"),
                func.coalesce(func.sum(case((func.lower(CallLog.status).in_(["completed", "dropped"]), CallLog.duration_seconds), else_=0)), 0).label("talk_time_seconds"),
            )
            .where(CallLog.user_id == user_id)
        )
        if start_utc is not None:
            stmt_totals = stmt_totals.where(CallLog.call_timestamp >= start_utc)
        if end_utc is not None:
            stmt_totals = stmt_totals.where(CallLog.call_timestamp < end_utc)

        res_totals = await db.execute(stmt_totals)
        t_row = res_totals.one()

        # 2. Counts Query (conditional aggregation)
        is_missed = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        has_resp = responded_expr(CallLog, recovery_window_hours)
        stmt_counts = (
            select(
                func.count(CallLog.id).label("all_count"),
                func.count(case((is_missed, 1))).label("missed_count"),
                func.count(case((and_(is_missed, has_resp), 1))).label("responded_count"),
                func.count(case((and_(is_missed, ~has_resp), 1))).label("unresponded_count"),
            )
            .where(CallLog.user_id == user_id)
        )
        if start_utc is not None:
            stmt_counts = stmt_counts.where(CallLog.call_timestamp >= start_utc)
        if end_utc is not None:
            stmt_counts = stmt_counts.where(CallLog.call_timestamp < end_utc)

        res_counts = await db.execute(stmt_counts)
        c_row = res_counts.one()

        resp_cnt = int(c_row.responded_count or 0)
        unresp_cnt = int(c_row.unresponded_count or 0)

        totals = TrackingTotals(
            total_logs=t_row.total_logs or 0,
            incoming=t_row.incoming or 0,
            outgoing=t_row.outgoing or 0,
            answered=t_row.answered or 0,
            missed=t_row.missed or 0,
            incoming_answered=t_row.incoming_answered or 0,
            outgoing_answered=t_row.outgoing_answered or 0,
            talk_time_seconds=int(t_row.talk_time_seconds or 0),
            responded_calls=resp_cnt,
            unresponded_calls=unresp_cnt,
        )

        counts = TrackingCounts(
            all=c_row.all_count or 0,
            missed=c_row.missed_count or 0,
            responded=resp_cnt,
            unresponded=unresp_cnt,
        )

        # 3. Weekly Trend Query (always current week, grouped by local date in SQL)
        w_start_d, w_end_d, w_days = current_week(tz_name, week_start)
        w_start_local = datetime.combine(w_start_d, dtime.min, tzinfo=tz)
        w_end_local = datetime.combine(w_end_d + timedelta(days=1), dtime.min, tzinfo=tz)
        w_start_utc = w_start_local.astimezone(timezone.utc)
        w_end_utc = w_end_local.astimezone(timezone.utc)

        stmt_trend = (
            select(
                LocalDate(CallLog.call_timestamp, literal(offset_formatted), literal(tz_name)).label("day_str"),
                func.count(CallLog.id).label("calls"),
                func.coalesce(func.sum(case((func.lower(CallLog.status).in_(["completed", "dropped"]), CallLog.duration_seconds), else_=0)), 0).label("talk_time_seconds"),
            )
            .where(
                CallLog.user_id == user_id,
                CallLog.call_timestamp >= w_start_utc,
                CallLog.call_timestamp < w_end_utc,
            )
            .group_by("day_str")
        )
        res_trend = await db.execute(stmt_trend)
        trend_map = {row.day_str: (row.calls, int(row.talk_time_seconds)) for row in res_trend.all()}

        weekly_days: List[TrackingWeeklyDay] = []
        for d in w_days:
            d_str = d.isoformat()
            calls, tts = trend_map.get(d_str, (0, 0))
            weekly_days.append(
                TrackingWeeklyDay(
                    date=d_str,
                    weekday=d.strftime("%a").lower(),  # "sun".."sat"
                    calls=calls,
                    talk_time_seconds=tts,
                )
            )

        weekly_trend = TrackingWeeklyTrend(
            week_start=w_start_d.isoformat(),
            week_end=w_end_d.isoformat(),
            days=weekly_days,
        )

        # 4. Sync Query (across ALL user rows, not constrained by range)
        stmt_sync = (
            select(
                func.max(CallLog.synced_at).label("last_synced_at"),
                func.max(CallLog.call_timestamp).label("last_call_at"),
            )
            .where(CallLog.user_id == user_id)
        )
        res_sync = await db.execute(stmt_sync)
        s_row = res_sync.one()

        sync_info = TrackingSyncInfo(
            last_synced_at=s_row.last_synced_at,
            last_call_at=s_row.last_call_at,
        )

        server_time = now_ist()

        return TrackingSummaryResponse(
            range=TrackingRangeInfo(
                preset=preset_clean,
                from_=from_date,
                to=to_date,
                timezone=tz_name,
            ),
            totals=totals,
            counts=counts,
            weekly_trend=weekly_trend,
            sync=sync_info,
            server_time=server_time,
        )

    @staticmethod
    async def get_tracking_call_logs(
        db: AsyncSession,
        user_id: int,
        preset: str = "all",
        from_str: Optional[str] = None,
        to_str: Optional[str] = None,
        filter_type: str = "all",
        direction: Optional[str] = None,
        cursor: Optional[str] = None,
        page_size: int = 20,
    ) -> TrackingCallLogsResponse:
        """
        Retrieves paginated call logs for the user with keyset pagination (ordered by call_timestamp DESC, id DESC).
        Row counts strictly agree with summary counts for the same range.
        """
        tz_name = await get_org_timezone(db)
        recovery_window_hours = await get_org_recovery_window_hours(db)
        start_utc, end_utc, _, _ = resolve_range(preset, from_str, to_str, tz_name)

        has_resp = responded_expr(CallLog, recovery_window_hours)
        is_missed = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")

        # responded is true/false for missed incoming calls and null for all other calls
        responded_col = case(
            (is_missed, has_resp),
            else_=None,
        ).label("responded")

        stmt = select(CallLog, responded_col).where(CallLog.user_id == user_id)

        # Range filter
        if start_utc is not None:
            stmt = stmt.where(CallLog.call_timestamp >= start_utc)
        if end_utc is not None:
            stmt = stmt.where(CallLog.call_timestamp < end_utc)

        # Direction filter
        if direction:
            dir_clean = direction.lower().strip()
            stmt = stmt.where(func.lower(CallLog.direction) == dir_clean)

        # Status / Missed / Unresponded filter
        flt = (filter_type or "all").lower().strip()
        if flt == "missed":
            stmt = stmt.where(is_missed)
        elif flt == "unresponded":
            stmt = stmt.where(and_(is_missed, ~has_resp))
        elif flt == "responded":
            stmt = stmt.where(and_(is_missed, has_resp))
        elif flt != "all":
            raise BadRequestError(f"Invalid filter: '{filter_type}'. Allowed: all, missed, responded, unresponded", code="VALIDATION_ERROR")

        # Keyset Cursor: opaque base64 of "{to_ist(call_timestamp).isoformat()}|{id}"
        if cursor:
            try:
                decoded = base64.b64decode(cursor.strip()).decode("utf-8")
                ts_str, id_str = decoded.split("|", 1)
                cursor_ts = to_ist(datetime.fromisoformat(ts_str))
                cursor_id = int(id_str)
            except Exception:
                raise BadRequestError("Invalid cursor format", code="VALIDATION_ERROR")

            stmt = stmt.where(
                or_(
                    CallLog.call_timestamp < cursor_ts,
                    and_(CallLog.call_timestamp == cursor_ts, CallLog.id < cursor_id),
                )
            )

        # Order by call_timestamp DESC, id DESC
        stmt = stmt.order_by(desc(CallLog.call_timestamp), desc(CallLog.id)).limit(page_size + 1)
        result = await db.execute(stmt)
        rows = result.all()

        has_next = len(rows) > page_size
        items_rows = rows[:page_size]

        next_cursor = None
        if has_next and items_rows:
            last_log, _ = items_rows[-1]
            last_ts_iso = to_ist(last_log.call_timestamp).isoformat()
            raw_cur = f"{last_ts_iso}|{last_log.id}"
            next_cursor = base64.b64encode(raw_cur.encode("utf-8")).decode("utf-8")

        from app.modules.calling_analytics.service import (
            batch_resolve_colleagues,
            batch_resolve_leads,
        )
        from app.shared.phone import normalize_phone_number

        all_phones = {log.phone_number for log, _ in items_rows if log.phone_number}
        lead_ids = {log.lead_id for log, _ in items_rows if log.lead_id}
        colleague_map = await batch_resolve_colleagues(db, all_phones)
        lead_map = await batch_resolve_leads(db, lead_ids, all_phones)

        items: List[TrackingCallLogItem] = []
        for log, resp_val in items_rows:
            c_raw = (log.phone_number or '').strip()
            c_norm = normalize_phone_number(c_raw) or c_raw
            c_digits = re.sub(r'\D', '', c_raw)
            c_d10 = c_digits[-10:] if len(c_digits) >= 10 else None

            colleague_brief = (
                colleague_map.get(c_raw)
                or colleague_map.get(c_norm)
                or (colleague_map.get(c_d10) if c_d10 else None)
            )
            lead_info = None
            if log.lead_id and f'id_{log.lead_id}' in lead_map:
                lead_info = lead_map[f'id_{log.lead_id}']
            elif c_raw:
                lead_info = (
                    lead_map.get(c_raw)
                    or lead_map.get(c_norm)
                    or (lead_map.get(c_d10) if c_d10 else None)
                )

            lead_name = None
            campaign_name = None
            if lead_info:
                _, lead_name, _, campaign_name = lead_info

            if colleague_brief:
                contact_type = 'colleague'
                colleague_name = colleague_brief.full_name
                colleague_designation = colleague_brief.designation_title
                phone_type = getattr(colleague_brief, 'phone_type', 'company') or 'company'
            elif lead_name or campaign_name or log.campaign_id is not None or log.lead_id is not None:
                contact_type = 'lead'
                colleague_name = None
                colleague_designation = None
                phone_type = None
            else:
                contact_type = 'unknown'
                colleague_name = None
                colleague_designation = None
                phone_type = None

            items.append(
                TrackingCallLogItem(
                    id=log.id,
                    system_call_id=log.system_call_id,
                    phone_number=log.phone_number,
                    direction=log.direction,
                    status=log.status,
                    duration_seconds=log.duration_seconds,
                    call_timestamp=log.call_timestamp,
                    call_time_source=getattr(log, "call_time_source", "client_naive") or "client_naive",
                    call_source=log.call_source or "manual",
                    not_connected_reason=log.not_connected_reason,
                    has_recording=bool(log.recording_url and log.recording_url.strip()),
                    recording_url=log.recording_url,
                    responded=resp_val,
                    contact_type=contact_type,
                    colleague_name=colleague_name,
                    colleague_designation=colleague_designation,
                    phone_type=phone_type,
                    lead_name=lead_name,
                    campaign_name=campaign_name,
                )
            )

        return TrackingCallLogsResponse(items=items, next_cursor=next_cursor)

    @staticmethod
    async def export_call_logs(
        db: AsyncSession,
        user_id: int,
        user_name: str,
        export_format: str,
        preset: str = "all",
        from_str: Optional[str] = None,
        to_str: Optional[str] = None,
        filter_type: str = "all",
    ) -> Tuple[Any, Dict[str, str]]:
        """
        Exports call logs for the user in CSV, XLSX, or PDF with rate limiting,
        caps, truncation headers, formula injection neutralization, and audit logging.
        """
        # 1. Rate Limiting (5 exports per minute per user)
        if not export_rate_limiter.is_allowed(user_id):
            raise RateLimitError("Export rate limit exceeded. Max 5 exports per minute.", code="RATE_LIMITED")

        fmt = (export_format or "csv").lower().strip()
        if fmt not in ("csv", "xlsx", "pdf"):
            raise BadRequestError(f"Invalid export format '{export_format}'. Allowed: csv, xlsx, pdf", code="VALIDATION_ERROR")

        flt = (filter_type or "all").lower().strip()
        if flt not in ("all", "missed", "responded", "unresponded"):
            raise BadRequestError(f"Invalid filter '{filter_type}'. Allowed: all, missed, responded, unresponded", code="VALIDATION_ERROR")

        tz_name = await get_org_timezone(db)
        recovery_window_hours = await get_org_recovery_window_hours(db)
        start_utc, end_utc, from_date, to_date = resolve_range(preset, from_str, to_str, tz_name)

        has_resp = responded_expr(CallLog, recovery_window_hours)
        is_missed = and_(func.lower(CallLog.direction) == "incoming", func.lower(CallLog.status) == "missed")
        responded_col = case((is_missed, has_resp), else_=None).label("responded")

        # Base conditions
        conditions = [CallLog.user_id == user_id]
        if start_utc is not None:
            conditions.append(CallLog.call_timestamp >= start_utc)
        if end_utc is not None:
            conditions.append(CallLog.call_timestamp < end_utc)
        if flt == "missed":
            conditions.append(is_missed)
        elif flt == "responded":
            conditions.append(and_(is_missed, has_resp))
        elif flt == "unresponded":
            conditions.append(and_(is_missed, ~has_resp))

        # Total matching count for caps and truncation headers
        count_stmt = select(func.count(CallLog.id)).where(and_(*conditions))
        res_count = await db.execute(count_stmt)
        total_matching = res_count.scalar() or 0

        # Caps
        caps = {
            "csv": 200_000,
            "xlsx": 50_000,
            "pdf": 2_000,
        }
        cap = caps[fmt]
        is_truncated = total_matching > cap

        # Filename: LeadLens_{user_id}_{range}_{yyyymmdd}.{ext}
        now_local = org_now(tz_name)
        yyyymmdd = now_local.strftime("%Y%m%d")
        filename = f"LeadLens_{user_id}_{preset}_{yyyymmdd}.{fmt}"

        headers: Dict[str, str] = {
            "Content-Disposition": f'attachment; filename="{filename}"',
        }
        if is_truncated:
            headers["X-Export-Truncated"] = "true"
            headers["X-Export-Total"] = str(total_matching)

        # Record AuditLog
        audit_entry = AuditLog(
            user_id=user_id,
            action="export_call_logs",
            details={
                "format": fmt,
                "filter": flt,
                "range": preset,
                "row_count": min(total_matching, cap),
                "total_matching": total_matching,
                "truncated": is_truncated,
            },
            created_at=now_ist(),
        )
        db.add(audit_entry)
        await db.commit()

        # Build data query
        query = (
            select(CallLog, responded_col)
            .where(and_(*conditions))
            .order_by(desc(CallLog.call_timestamp), desc(CallLog.id))
            .limit(cap)
        )

        # ---------------- CSV EXPORT ----------------
        if fmt == "csv":
            headers["Content-Type"] = "text/csv; charset=utf-8"

            async def csv_generator() -> AsyncGenerator[bytes, None]:
                # UTF-8 BOM
                yield b"\xef\xbb\xbf"

                output = io.StringIO()
                writer = csv.writer(output)
                # Header row with 'Times in IST'
                writer.writerow([
                    "Date (Times in IST)",
                    "Time (Times in IST)",
                    "Number",
                    "Direction",
                    "Status",
                    "Duration (hh:mm:ss)",
                    "Duration (seconds)",
                    "Source",
                    "Not connected reason",
                    "Responded",
                    "Has recording",
                ])
                yield output.getvalue().encode("utf-8")
                output.seek(0)
                output.truncate(0)

                stream_res = await db.stream(query)
                chunk_size = 500
                count_chunk = 0

                async for log, resp in stream_res:
                    dt_local = to_ist(log.call_timestamp)
                    sec = log.duration_seconds or 0
                    dur_str = f"{sec // 3600:02d}:{(sec % 3600) // 60:02d}:{sec % 60:02d}"

                    resp_str = ""
                    if resp is True:
                        resp_str = "Yes"
                    elif resp is False:
                        resp_str = "No"

                    has_rec = "Yes" if bool(log.recording_url and log.recording_url.strip()) else "No"

                    writer.writerow([
                        dt_local.strftime("%Y-%m-%d"),
                        dt_local.strftime("%H:%M:%S"),
                        neutralize_cell(log.phone_number, is_phone=True),
                        neutralize_cell(log.direction),
                        neutralize_cell(log.status),
                        dur_str,
                        sec,
                        neutralize_cell(log.call_source or "manual"),
                        neutralize_cell(log.not_connected_reason or ""),
                        resp_str,
                        has_rec,
                    ])
                    count_chunk += 1
                    if count_chunk >= chunk_size:
                        yield output.getvalue().encode("utf-8")
                        output.seek(0)
                        output.truncate(0)
                        count_chunk = 0

                if output.tell() > 0:
                    yield output.getvalue().encode("utf-8")

            return csv_generator(), headers

        # ---------------- XLSX EXPORT ----------------
        elif fmt == "xlsx":
            headers["Content-Type"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

            res = await db.execute(query)
            rows = res.all()

            # Pre-compute totals for Summary sheet
            totals_data = {
                "Preset": preset,
                "From": from_date or "N/A",
                "To": to_date or "N/A",
                "Timezone": tz_name,
                "Total Logs": total_matching,
                "Exported Rows": len(rows),
                "Export Truncated": "Yes" if is_truncated else "No",
            }

            def build_xlsx_sync() -> bytes:
                import openpyxl
                wb = openpyxl.Workbook(write_only=True)

                # Sheet 1: Summary
                ws_sum = wb.create_sheet(title="Summary")
                ws_sum.append(["LeadLens Tracking Export Summary - Times in IST", ""])
                ws_sum.append(["", ""])
                for k, v in totals_data.items():
                    ws_sum.append([k, v])

                # Sheet 2: Call logs
                ws_logs = wb.create_sheet(title="Call logs")
                ws_logs.append([
                    "Date (Times in IST)",
                    "Time (Times in IST)",
                    "Number",
                    "Direction",
                    "Status",
                    "Duration (hh:mm:ss)",
                    "Duration (seconds)",
                    "Source",
                    "Not connected reason",
                    "Responded",
                    "Has recording",
                ])

                for log, resp in rows:
                    dt_local = to_ist(log.call_timestamp)
                    sec = log.duration_seconds or 0
                    dur_str = f"{sec // 3600:02d}:{(sec % 3600) // 60:02d}:{sec % 60:02d}"

                    resp_str = ""
                    if resp is True:
                        resp_str = "Yes"
                    elif resp is False:
                        resp_str = "No"

                    has_rec = "Yes" if bool(log.recording_url and log.recording_url.strip()) else "No"

                    # OpenPyXL write-only row
                    ws_logs.append([
                        dt_local.strftime("%Y-%m-%d"),
                        dt_local.strftime("%H:%M:%S"),
                        str(log.phone_number),  # Written as string/text
                        neutralize_cell(log.direction),
                        neutralize_cell(log.status),
                        dur_str,
                        sec,
                        neutralize_cell(log.call_source or "manual"),
                        neutralize_cell(log.not_connected_reason or ""),
                        resp_str,
                        has_rec,
                    ])

                out = io.BytesIO()
                wb.save(out)
                return out.getvalue()

            xlsx_bytes = await asyncio.to_thread(build_xlsx_sync)
            return xlsx_bytes, headers

        # ---------------- PDF EXPORT ----------------
        else:  # pdf
            headers["Content-Type"] = "application/pdf"

            res = await db.execute(query)
            rows = res.all()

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
                    fontSize=16,
                    leading=20,
                    textColor=colors.HexColor("#1E3A8A"),
                )
                sub_style = ParagraphStyle(
                    "PdfSub",
                    parent=styles["Normal"],
                    fontSize=9,
                    leading=13,
                    textColor=colors.HexColor("#374151"),
                )
                note_style = ParagraphStyle(
                    "PdfNote",
                    parent=styles["Normal"],
                    fontSize=9,
                    leading=13,
                    textColor=colors.HexColor("#B91C1C"),
                    fontName="Helvetica-Bold",
                )

                elements = [
                    Paragraph("<b>LeadLens Call Tracking Report - Times in IST</b>", title_style),
                    Spacer(1, 6),
                    Paragraph(
                        f"<b>Agent:</b> {user_name} &nbsp;|&nbsp; <b>Range:</b> {preset} ({from_date or 'All'} to {to_date or 'Today'}) &nbsp;|&nbsp; <b>Timezone:</b> Asia/Kolkata (Times in IST) &nbsp;|&nbsp; <b>Total Matching:</b> {total_matching}",
                        sub_style,
                    ),
                    Spacer(1, 8),
                ]

                if is_truncated:
                    elements.append(
                        Paragraph(
                            f"Showing the newest 2,000 of {total_matching}. Use CSV for everything.",
                            note_style,
                        )
                    )
                    elements.append(Spacer(1, 8))

                table_data = [[
                    "Date (Times in IST)",
                    "Time (Times in IST)",
                    "Number",
                    "Direction",
                    "Status",
                    "Duration",
                    "Source",
                    "Reason",
                    "Responded",
                    "Rec",
                ]]

                for log, resp in rows[:2000]:
                    dt_local = to_ist(log.call_timestamp)
                    sec = log.duration_seconds or 0
                    dur_str = f"{sec // 3600:02d}:{(sec % 3600) // 60:02d}:{sec % 60:02d}"
                    resp_str = "Yes" if resp is True else ("No" if resp is False else "")
                    has_rec = "Yes" if bool(log.recording_url and log.recording_url.strip()) else "No"

                    table_data.append([
                        dt_local.strftime("%Y-%m-%d"),
                        dt_local.strftime("%H:%M:%S"),
                        str(log.phone_number),
                        str(log.direction),
                        str(log.status),
                        dur_str,
                        str(log.call_source or "manual")[:8],
                        str(log.not_connected_reason or "")[:10],
                        resp_str,
                        has_rec,
                    ])

                t = Table(table_data, repeatRows=1)
                t.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F3F4F6")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#111827")),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                    ("TOPPADDING", (0, 0), (-1, -1), 3),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F9FAFB")]),
                ]))
                elements.append(t)
                doc.build(elements)
                return buf.getvalue()

            pdf_bytes = await asyncio.to_thread(build_pdf_sync)
            return pdf_bytes, headers
