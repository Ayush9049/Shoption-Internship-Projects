from dataclasses import dataclass, field
from typing import Optional, Dict, Any, List, Tuple
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.tenant_users.models import User
from app.modules.autodialer.models import Campaign
from app.modules.autodialer.repository import AutodialerRepository
from app.modules.master_settings.service import MasterSettingsService

EARLY_START_MINUTES: int = 10


@dataclass
class ResolvedDialerConfig:
    call_gap_seconds: int
    session_duration_minutes: int  # Deprecated: sessions now expire at window end
    auto_advance: bool
    max_retries: int
    retry_gap_minutes: int
    max_pauses_per_day: int
    pause_reasons: List[str]
    stop_reasons: List[str]
    calling_hours_start: str
    calling_hours_end: str
    auto_dial_delay_seconds: int = 5
    wrap_up_timeout_seconds: int = 30
    allow_manual_skip: bool = True
    heartbeat_interval_seconds: int = 20
    not_placed_backoff_seconds: int = 30
    call_outcome_rules: Dict[str, Any] = field(default_factory=dict)
    early_start_minutes: int = 10
    timezone: str = "Asia/Kolkata"
    config_sources: Dict[str, str] = field(default_factory=dict)

    def to_snapshot(self) -> Dict[str, Any]:
        return {
            "call_gap_seconds": self.call_gap_seconds,
            "session_duration_minutes": self.session_duration_minutes,
            "auto_advance": self.auto_advance,
            "auto_advance_enabled": self.auto_advance,
            "max_retries": self.max_retries,
            "retry_gap_minutes": self.retry_gap_minutes,
            "max_pauses_per_day": self.max_pauses_per_day,
            "pause_reasons": self.pause_reasons,
            "stop_reasons": self.stop_reasons,
            "calling_hours_start": self.calling_hours_start,
            "calling_hours_end": self.calling_hours_end,
            "calling_window_start": self.calling_hours_start,
            "calling_window_end": self.calling_hours_end,
            "auto_dial_delay_seconds": self.auto_dial_delay_seconds,
            "wrap_up_timeout_seconds": self.wrap_up_timeout_seconds,
            "allow_manual_skip": self.allow_manual_skip,
            "heartbeat_interval_seconds": self.heartbeat_interval_seconds,
            "not_placed_backoff_seconds": self.not_placed_backoff_seconds,
            "call_outcome_rules": self.call_outcome_rules,
            "early_start_minutes": self.early_start_minutes,
            "timezone": self.timezone,
            "config_sources": self.config_sources,
        }



async def resolve_dialer_config(
    db: AsyncSession,
    user: User,
    campaign: Optional[Campaign] = None,
) -> ResolvedDialerConfig:
    """
    Builds the effective autodialer configuration for a user and campaign.
    Precedence:
    - call_gap_seconds: user > campaign.call_gap_seconds > designation > org global > definition default.
    - session_duration_minutes, auto_advance, max_retries, retry_gap_minutes,
      max_pauses_per_day (0 = unlimited), pause_reasons, stop_reasons: engine normal order.
    - calling hours: campaign value else org default.
    - early_start_minutes: constant EARLY_START_MINUTES = 10.
    - timezone: org timezone.
    Returns typed ResolvedDialerConfig with config_sources tracking ("user"|"campaign"|"group"|"global"|"system_default").
    """
    effective_data = await MasterSettingsService.get_effective_user_settings(db, user.id)
    settings = effective_data.get("settings", {})
    master_cfg = await AutodialerRepository.get_or_create_master_settings(db)

    config_sources: Dict[str, str] = {}

    # 1. call_gap_seconds (key max_call_gap_seconds):
    # Precedence: user > campaign.call_gap_seconds > designation (group) > org global > definition default
    gap_setting = settings.get("max_call_gap_seconds", {})
    gap_source = gap_setting.get("source", "system_default")
    gap_val = gap_setting.get("value", 30)

    if gap_source == "user":
        call_gap_seconds = int(gap_val)
        config_sources["call_gap_seconds"] = "user"
    elif campaign is not None and campaign.call_gap_seconds is not None:
        call_gap_seconds = int(campaign.call_gap_seconds)
        config_sources["call_gap_seconds"] = "campaign"
    elif gap_source == "group":
        call_gap_seconds = int(gap_val)
        config_sources["call_gap_seconds"] = "group"
    elif gap_source == "global":
        call_gap_seconds = int(gap_val)
        config_sources["call_gap_seconds"] = "global"
    else:
        call_gap_seconds = int(gap_val if gap_val is not None else 30)
        config_sources["call_gap_seconds"] = "system_default"

    # 2. Engine normal order settings (user > group > global > system_default)
    def _extract_setting(key: str, fallback: Any) -> Tuple[Any, str]:
        s = settings.get(key, {})
        val = s.get("value")
        src = s.get("source", "system_default")
        return (val if val is not None else fallback), src

    session_duration_minutes, config_sources["session_duration_minutes"] = _extract_setting(
        "session_duration_minutes", master_cfg.session_duration_minutes or 120
    )
    session_duration_minutes = int(session_duration_minutes)

    auto_advance, config_sources["auto_advance"] = _extract_setting(
        "auto_advance", master_cfg.auto_advance_enabled if master_cfg.auto_advance_enabled is not None else True
    )
    auto_advance = bool(auto_advance)

    max_retries, config_sources["max_retries"] = _extract_setting(
        "max_retries", master_cfg.max_retries or 3
    )
    max_retries = int(max_retries)

    retry_gap_minutes, config_sources["retry_gap_minutes"] = _extract_setting(
        "retry_gap_minutes", master_cfg.retry_gap_minutes or 60
    )
    retry_gap_minutes = int(retry_gap_minutes)

    max_pauses_per_day, config_sources["max_pauses_per_day"] = _extract_setting(
        "max_pauses_per_day", 0
    )
    max_pauses_per_day = int(max_pauses_per_day)

    default_pause_reasons = [
        "Lunch Break",
        "Tea Break",
        "Meeting",
        "Phone or Network Problem",
        "Personal",
        "Other",
    ]
    try:
        active_db_reasons = await AutodialerRepository.get_active_pause_reason_names(db)
        if active_db_reasons:
            pause_reasons = active_db_reasons
            config_sources["pause_reasons"] = "crm_pause_reasons"
        else:
            pause_reasons, config_sources["pause_reasons"] = _extract_setting(
                "pause_reasons", default_pause_reasons
            )
            if not isinstance(pause_reasons, list):
                pause_reasons = default_pause_reasons
    except Exception:
        pause_reasons, config_sources["pause_reasons"] = _extract_setting(
            "pause_reasons", default_pause_reasons
        )
        if not isinstance(pause_reasons, list):
            pause_reasons = default_pause_reasons

    default_stop_reasons = [
        "End of Shift",
        "Phone or Network Problem",
        "Meeting",
        "Personal",
        "Other",
    ]
    stop_reasons, config_sources["stop_reasons"] = _extract_setting(
        "stop_reasons", default_stop_reasons
    )
    if not isinstance(stop_reasons, list):
        stop_reasons = default_stop_reasons

    # 3. Calling hours: campaign value else org default
    if campaign is not None and campaign.calling_hours_start:
        calling_hours_start = campaign.calling_hours_start
        config_sources["calling_hours_start"] = "campaign"
    else:
        calling_hours_start = master_cfg.calling_hours_start or "10:00"
        config_sources["calling_hours_start"] = "global"

    if campaign is not None and campaign.calling_hours_end:
        calling_hours_end = campaign.calling_hours_end
        config_sources["calling_hours_end"] = "campaign"
    else:
        calling_hours_end = master_cfg.calling_hours_end or "19:00"
        config_sources["calling_hours_end"] = "global"

    # 3b. Auto-dial delay, wrap-up timeout, and manual skip
    if campaign is not None and getattr(campaign, "auto_dial_delay_seconds", None) is not None:
        auto_dial_delay_seconds = int(campaign.auto_dial_delay_seconds)
        config_sources["auto_dial_delay_seconds"] = "campaign"
    else:
        auto_dial_delay_seconds, config_sources["auto_dial_delay_seconds"] = _extract_setting(
            "auto_dial_delay_seconds", getattr(master_cfg, "auto_dial_delay_seconds", 5) or 5
        )
        auto_dial_delay_seconds = int(auto_dial_delay_seconds)

    if campaign is not None and getattr(campaign, "wrap_up_timeout_seconds", None) is not None:
        wrap_up_timeout_seconds = int(campaign.wrap_up_timeout_seconds)
        config_sources["wrap_up_timeout_seconds"] = "campaign"
    else:
        wrap_up_timeout_seconds, config_sources["wrap_up_timeout_seconds"] = _extract_setting(
            "wrap_up_timeout_seconds", getattr(master_cfg, "wrap_up_timeout_seconds", 30) or 30
        )
        wrap_up_timeout_seconds = int(wrap_up_timeout_seconds)

    if campaign is not None and getattr(campaign, "allow_manual_skip", None) is not None:
        allow_manual_skip = bool(campaign.allow_manual_skip)
        config_sources["allow_manual_skip"] = "campaign"
    else:
        allow_manual_skip, config_sources["allow_manual_skip"] = _extract_setting(
            "allow_manual_skip", getattr(master_cfg, "allow_manual_skip", True) if getattr(master_cfg, "allow_manual_skip", None) is not None else True
        )
        allow_manual_skip = bool(allow_manual_skip)

    # 4. Heartbeat interval (default 20, min 10, max 60)
    heartbeat_interval_seconds, config_sources["heartbeat_interval_seconds"] = _extract_setting(
        "heartbeat_interval_seconds", 20
    )
    heartbeat_interval_seconds = int(heartbeat_interval_seconds)

    # 5. Not placed backoff (default 30)
    not_placed_backoff_seconds, config_sources["not_placed_backoff_seconds"] = _extract_setting(
        "not_placed_backoff_seconds", 30
    )
    not_placed_backoff_seconds = int(not_placed_backoff_seconds)

    # 6. Call outcome heuristic rules
    default_rules = {
        "default": {
            "not_answered_min_ring_seconds": 25,
            "busy_max_ring_seconds": 4,
            "switched_off_min_ring_seconds": 5,
            "switched_off_max_ring_seconds": 24,
        },
        "operators": {},
    }
    call_outcome_rules, config_sources["call_outcome_rules"] = _extract_setting(
        "call_outcome_rules", default_rules
    )
    if not isinstance(call_outcome_rules, dict):
        call_outcome_rules = default_rules

    # 7. early_start_minutes (constant EARLY_START_MINUTES = 10)
    config_sources["early_start_minutes"] = "system_default"

    # 8. timezone (org timezone)
    timezone_str = master_cfg.timezone or "Asia/Kolkata"
    config_sources["timezone"] = "global"

    return ResolvedDialerConfig(
        call_gap_seconds=call_gap_seconds,
        session_duration_minutes=session_duration_minutes,
        auto_advance=auto_advance,
        max_retries=max_retries,
        retry_gap_minutes=retry_gap_minutes,
        max_pauses_per_day=max_pauses_per_day,
        pause_reasons=pause_reasons,
        stop_reasons=stop_reasons,
        calling_hours_start=calling_hours_start,
        calling_hours_end=calling_hours_end,
        auto_dial_delay_seconds=auto_dial_delay_seconds,
        wrap_up_timeout_seconds=wrap_up_timeout_seconds,
        allow_manual_skip=allow_manual_skip,
        heartbeat_interval_seconds=heartbeat_interval_seconds,
        not_placed_backoff_seconds=not_placed_backoff_seconds,
        call_outcome_rules=call_outcome_rules,
        early_start_minutes=EARLY_START_MINUTES,
        timezone=timezone_str,
        config_sources=config_sources,
    )

