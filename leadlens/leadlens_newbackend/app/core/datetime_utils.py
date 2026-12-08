from datetime import datetime, timezone, timedelta
from zoneinfo import ZoneInfo
from typing import Annotated, Optional
from pydantic import PlainSerializer

# One single application timezone source: Indian Standard Time (IST) UTC+05:30
APP_TZ = ZoneInfo("Asia/Kolkata")
IST = APP_TZ


def now_ist() -> datetime:
    """Returns the current datetime in Indian Standard Time (IST)."""
    return datetime.now(APP_TZ)


def to_ist(dt: Optional[datetime]) -> Optional[datetime]:
    """
    Converts a datetime to Indian Standard Time (Asia/Kolkata).
    - Naive values are assumed to be IST (attaches APP_TZ without shifting instant).
    - Timezone-aware values are converted to APP_TZ using astimezone(), preserving the instant.
    """
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=APP_TZ)
    return dt.astimezone(APP_TZ)


def make_ist_aware(dt: Optional[datetime]) -> Optional[datetime]:
    """Ensures datetime is timezone-aware in IST (alias to to_ist)."""
    return to_ist(dt)


def org_now(timezone_name: str = "Asia/Kolkata") -> datetime:
    """
    Returns the current datetime in organization timezone.
    # TODO: org_settings.timezone ignored for now, all product displays use APP_TZ (Asia/Kolkata).
    """
    return datetime.now(APP_TZ)


def make_org_aware(dt: Optional[datetime], timezone_name: str = "Asia/Kolkata") -> Optional[datetime]:
    """
    Ensures datetime is timezone-aware in the organization's timezone.
    # TODO: org_settings.timezone ignored for now, all product displays use APP_TZ (Asia/Kolkata).
    """
    return to_ist(dt)


# Serializer for Pydantic response models: always serializes datetimes as ISO 8601 in IST with +05:30 offset
ISTDateTime = Annotated[
    datetime,
    PlainSerializer(lambda d: to_ist(d).isoformat() if d is not None else None, return_type=str)
]


