import re
from typing import Any, Optional

PHONE_CLEAN_REGEX = re.compile(r"[^\d+]")
VALID_PHONE_REGEX = re.compile(r"^\+\d{10,15}$")
VALID_INDIA_PHONE_REGEX = re.compile(r"^\+91[6-9]\d{9}$")


def normalize_phone(raw_phone: Any) -> str:
    """
    Normalizes phone numbers to standard searchable format (+E.164).
    Converts floats with integer values to int first.
    """
    if raw_phone is None:
        return ""
    if isinstance(raw_phone, float):
        if raw_phone.is_integer():
            raw_phone = int(raw_phone)
        else:
            raw_phone = str(raw_phone)
    val_str = str(raw_phone).strip()
    if not val_str:
        return ""
    cleaned = PHONE_CLEAN_REGEX.sub("", val_str)
    if len(cleaned) == 10 and cleaned.isdigit():
        return f"+91{cleaned}"
    elif len(cleaned) == 11 and cleaned.startswith("0"):
        return f"+91{cleaned[1:]}"
    elif len(cleaned) == 12 and cleaned.startswith("91") and not cleaned.startswith("+"):
        return f"+{cleaned}"
    elif not cleaned.startswith("+") and len(cleaned) > 5:
        return f"+{cleaned}"
    return cleaned


def normalize_phone_number(raw_phone: Any) -> Optional[str]:
    """
    Standard phone normalization helper for autodialer and call_sync.
    Returns normalized +E.164 format, or None if invalid/empty.
    """
    res = normalize_phone(raw_phone)
    return res if res else None


def validate_phone(phone_norm: str) -> bool:
    """Validates phone standard: must match ^\\+\\d{10,15}$ and +91 must match ^\\+91[6-9]\\d{9}$."""
    if not VALID_PHONE_REGEX.match(phone_norm):
        return False
    if phone_norm.startswith("+91") and not VALID_INDIA_PHONE_REGEX.match(phone_norm):
        return False
    return True

