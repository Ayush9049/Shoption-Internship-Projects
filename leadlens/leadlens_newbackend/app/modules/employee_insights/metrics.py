from datetime import datetime, date, time as dtime, timedelta, timezone
from typing import Dict, Any, List, Optional, Set, Tuple, Union
from app.core.datetime_utils import APP_TZ
from app.shared.exceptions import BadRequestError


def compute_avg_talk_seconds(talk_time_seconds: int, total_calls: int) -> int:
    """
    Computes average talk time in seconds.
    Reuses the dashboard summary calculation: round(talk_time_seconds / total_calls).
    Returns 0 if total_calls is 0.
    """
    if total_calls <= 0:
        return 0
    return round(talk_time_seconds / total_calls)


def compute_rate_pct(count: int, total: int) -> float:
    """
    Calculates rate percentage rounded to 1 decimal place.
    Returns 0.0 when total is 0.
    """
    if total <= 0:
        return 0.0
    return round((count / total) * 100.0, 1)


def compute_delta_pct(current: Union[int, float], previous: Union[int, float]) -> Optional[float]:
    """
    Calculates percentage change between current and previous period:
    (current - previous) / previous * 100.
    Returns null (None) when previous is 0.
    """
    if previous == 0:
        return None
    return round(((current - previous) / previous) * 100.0, 1)


def determine_call_tracking_status(
    user_status: str,
    plan_id: Optional[int],
    plans_with_call_sync: Set[int],
) -> Tuple[bool, Optional[str]]:
    """
    Determines call tracking status and reason:
    - enabled: user status active AND plan_id in the set of plan ids whose features include call_sync.
    - reason: null | "user_inactive" | "no_plan" | "plan_lacks_call_sync".
    """
    status_lower = (user_status or "").lower().strip()
    if status_lower != "active":
        return False, "user_inactive"
    if not plan_id:
        return False, "no_plan"
    if plan_id not in plans_with_call_sync:
        return False, "plan_lacks_call_sync"
    return True, None


def resolve_employee_range(
    preset: str = "30d",
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
) -> Tuple[datetime, datetime, datetime, datetime, Dict[str, Any]]:
    """
    Resolves range presets for Employee Insights.
    Allowed presets: today, yesterday, 7d, 30d, custom (default 30d).
    Preset "all" returns 400 VALIDATION_ERROR on these routes.
    Custom range cannot exceed 366 days.
    Returns:
    (start_utc, end_utc, prev_start_utc, prev_end_utc, range_dict)
    where range_dict = {
        "preset": preset,
        "from": from_d.isoformat(),
        "to": to_d.isoformat(),
        "days": days,
        "previous_from": prev_from_d.isoformat(),
        "previous_to": prev_to_d.isoformat(),
        "timezone": "Asia/Kolkata"
    }
    """
    preset_clean = (preset or "30d").lower().strip()
    if preset_clean == "all":
        raise BadRequestError(
            "Preset 'all' is not supported on employee insight routes. Please specify a bounded range.",
            code="VALIDATION_ERROR",
        )

    tz = APP_TZ
    now_local = datetime.now(tz)
    today_local = now_local.date()

    if preset_clean == "today":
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
            raise BadRequestError(
                "Both 'from' and 'to' query parameters are required for custom range",
                code="VALIDATION_ERROR",
            )
        try:
            from_d = date.fromisoformat(from_str.strip())
            to_d = date.fromisoformat(to_str.strip())
        except (ValueError, TypeError):
            raise BadRequestError(
                "Invalid date format for 'from' or 'to'. Expected YYYY-MM-DD",
                code="VALIDATION_ERROR",
            )
        if to_d < from_d:
            raise BadRequestError(
                "'to' date must be greater than or equal to 'from' date",
                code="VALIDATION_ERROR",
            )
        if (to_d - from_d).days > 366:
            raise BadRequestError(
                "Date range cannot exceed 366 days",
                code="VALIDATION_ERROR",
            )
    else:
        raise BadRequestError(
            f"Invalid range preset: '{preset}'. Allowed: today, yesterday, 7d, 30d, custom",
            code="VALIDATION_ERROR",
        )

    days = (to_d - from_d).days + 1

    # Previous period is the exact same number of days immediately before 'from'
    prev_to_d = from_d - timedelta(days=1)
    prev_from_d = prev_to_d - timedelta(days=days - 1)

    # Current UTC window [start_utc, end_utc)
    start_local = datetime.combine(from_d, dtime.min, tzinfo=tz)
    end_local = datetime.combine(to_d + timedelta(days=1), dtime.min, tzinfo=tz)
    start_utc = start_local.astimezone(timezone.utc)
    end_utc = end_local.astimezone(timezone.utc)

    # Previous UTC window [prev_start_utc, prev_end_utc)
    prev_start_local = datetime.combine(prev_from_d, dtime.min, tzinfo=tz)
    prev_end_local = datetime.combine(prev_to_d + timedelta(days=1), dtime.min, tzinfo=tz)
    prev_start_utc = prev_start_local.astimezone(timezone.utc)
    prev_end_utc = prev_end_local.astimezone(timezone.utc)

    range_dict = {
        "preset": preset_clean,
        "from": from_d.isoformat(),
        "to": to_d.isoformat(),
        "days": days,
        "previous_from": prev_from_d.isoformat(),
        "previous_to": prev_to_d.isoformat(),
        "timezone": "Asia/Kolkata",
    }

    return start_utc, end_utc, prev_start_utc, prev_end_utc, range_dict


def build_day_buckets(from_d: date, to_d: date) -> List[date]:
    """Generates continuous sequence of all dates between from_d and to_d inclusive."""
    days = (to_d - from_d).days + 1
    return [from_d + timedelta(days=i) for i in range(days)]


def build_week_buckets(from_d: date, to_d: date) -> List[date]:
    """
    Generates sequence of week start dates (Mondays) covering from_d through to_d.
    Each week bucket starts on Monday.
    """
    # Start at the Monday of from_d's week
    first_monday = from_d - timedelta(days=from_d.weekday())
    buckets = []
    curr = first_monday
    while curr <= to_d:
        buckets.append(curr)
        curr += timedelta(days=7)
    return buckets


def format_contact_name(first_name: Optional[str], last_name: Optional[str]) -> Optional[str]:
    """Formats full name from first_name and optional last_name, or None if both are empty."""
    fn = (first_name or "").strip()
    ln = (last_name or "").strip()
    if not fn and not ln:
        return None
    if ln:
        return f"{fn} {ln}".strip() or None
    return fn or None
