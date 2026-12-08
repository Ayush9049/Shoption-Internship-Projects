from datetime import date, datetime, time as dtime, timedelta, timezone
from typing import Optional, Dict, Any, Tuple, Union
from app.core.datetime_utils import APP_TZ
from app.modules.call_sync.tracking_service import resolve_range
from app.modules.autodialer.models import CallDisposition
from app.shared.exceptions import BadRequestError

DISPOSITION_LABELS: Dict[str, str] = {
    CallDisposition.INTERESTED.value: "Interested",
    CallDisposition.NOT_INTERESTED.value: "Not Interested",
    CallDisposition.CONVERTED.value: "Converted",
    CallDisposition.CALLBACK_REQUESTED.value: "Callback Requested",
    CallDisposition.DO_NOT_CALL.value: "Do Not Call",
    CallDisposition.OTHER.value: "Other",
}

RESULT_LABELS: Dict[str, str] = {
    "completed": "Connected",
    "dropped": "Dropped",
    "missed": "Missed",
    "no_answer": "No Answer",
    "failed": "Failed",
}


def derive_outcome(
    status: Optional[str],
    disposition: Optional[str] = None,
    not_connected_reason: Optional[str] = None,
) -> Dict[str, str]:
    """
    derive_outcome(status, disposition, not_connected_reason) -> {key, label, group}:
    - if a disposition exists, use it (group 'disposition'; keys and labels from CallDisposition enum).
    - Otherwise use the result (group 'result'):
      completed -> Connected, dropped -> Dropped, missed -> Missed, no_answer -> No Answer, failed -> Failed.
    - not_connected_reason is added separately in the API response, never inside the label.
    """
    disp_clean = (disposition or "").strip().lower()
    if disp_clean:
        label = DISPOSITION_LABELS.get(disp_clean, disp_clean.replace("_", " ").title())
        return {
            "key": disp_clean,
            "label": label,
            "group": "disposition",
        }

    st_clean = (status or "").strip().lower()
    if st_clean in RESULT_LABELS:
        return {
            "key": st_clean,
            "label": RESULT_LABELS[st_clean],
            "group": "result",
        }

    key = st_clean or "unknown"
    label = RESULT_LABELS.get(key, key.replace("_", " ").title())
    return {
        "key": key,
        "label": label,
        "group": "result",
    }


def compute_delta_pct(current: Union[int, float], previous: Union[int, float]) -> Optional[float]:
    """Computes delta percentage: (current - previous) / previous * 100, null when previous is 0."""
    if not previous:
        return None
    return round(((current - previous) / previous) * 100.0, 1)


def resolve_calling_range(
    preset: str = "7d",
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
    max_days: int = 92,
) -> Tuple[datetime, datetime, datetime, datetime, Dict[str, Any]]:
    """
    Resolves range presets into:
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
    The previous period is the same number of days immediately before 'from'.
    Custom range is at most max_days (92 days).
    Preset 'all' returns 400 VALIDATION_ERROR.
    """
    preset_clean = (preset or "7d").lower().strip()
    if preset_clean == "all":
        raise BadRequestError(
            "Preset 'all' is not supported on call log routes. Please specify a bounded range.",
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
        if (to_d - from_d).days > max_days:
            raise BadRequestError(
                f"Date range cannot exceed {max_days} days",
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

    # Current UTC window [start_local, end_local)
    start_local = datetime.combine(from_d, dtime.min, tzinfo=tz)
    end_local = datetime.combine(to_d + timedelta(days=1), dtime.min, tzinfo=tz)
    start_utc = start_local.astimezone(timezone.utc)
    end_utc = end_local.astimezone(timezone.utc)

    # Previous UTC window [prev_start_local, prev_end_local)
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
