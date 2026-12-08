from datetime import datetime
from typing import Optional, List, Dict, Any, Tuple
from sqlalchemy import select, delete, func, and_, desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.modules.master_settings.models import (
    MasterSettingDefinition,
    MasterSettingValue,
    MasterSettingAuditLog,
    SettingDataType,
    SettingScopeType,
)
from app.modules.tenant_users.models import User
from app.core.datetime_utils import now_ist

DEFAULT_SETTING_DEFINITIONS = [
    {
        "key": "autodialing",
        "label": "Enable Autodialing",
        "category": "autodialer",
        "data_type": SettingDataType.BOOLEAN,
        "default_value": True,
        "validation_rules": {},
        "description": "Allows the user or group to initiate outbound autodialing calling campaigns.",
    },
    {
        "key": "max_call_gap_seconds",
        "label": "Max Call Gap (Seconds)",
        "category": "autodialer",
        "data_type": SettingDataType.INTEGER,
        "default_value": 30,
        "validation_rules": {"min": 0, "max": 3600},
        "description": "Maximum permissible buffer time between consecutive calls in an autodialer session.",
    },
    {
        "key": "max_retries",
        "label": "Max Retries Count",
        "category": "autodialer",
        "data_type": SettingDataType.INTEGER,
        "default_value": 3,
        "validation_rules": {"min": 0, "max": 20},
        "description": "Maximum attempts for unanswered or busy calls before auto-disposing the lead.",
    },
    {
        "key": "auto_advance",
        "label": "Auto Advance Leads",
        "category": "autodialer",
        "data_type": SettingDataType.BOOLEAN,
        "default_value": True,
        "validation_rules": {},
        "description": "Automatically queues and dials the next lead upon disposition submission.",
    },
    {
        "key": "session_duration_minutes",
        "label": "Max Session Duration (Minutes)",
        "category": "autodialer",
        "data_type": SettingDataType.INTEGER,
        "default_value": 120,
        "validation_rules": {"min": 10, "max": 1440},
        "description": "Maximum duration an agent dialing session may remain active before required refresh.",
    },
    {
        "key": "retry_gap_minutes",
        "label": "Retry Gap (Minutes)",
        "category": "autodialer",
        "data_type": SettingDataType.INTEGER,
        "default_value": 60,
        "validation_rules": {"min": 1, "max": 1440},
        "description": "Minimum wait duration before an unanswered lead becomes available for retry.",
    },
    {
        "key": "max_pauses_per_day",
        "label": "Max Pauses Per Day",
        "category": "autodialer",
        "data_type": SettingDataType.INTEGER,
        "default_value": 0,
        "validation_rules": {"min": 0, "max": 100},
        "description": "Maximum pause actions allowed per agent per calendar day (0 = unlimited).",
    },
    {
        "key": "pause_reasons",
        "label": "Allowed Pause Reasons",
        "category": "autodialer",
        "data_type": SettingDataType.JSON,
        "default_value": [
            "Lunch Break",
            "Tea Break",
            "Meeting",
            "Phone or Network Problem",
            "Personal",
            "Other",
        ],
        "validation_rules": {},
        "description": "Allowed reasons for pausing an active calling session.",
    },
    {
        "key": "stop_reasons",
        "label": "Allowed Stop Reasons",
        "category": "autodialer",
        "data_type": SettingDataType.JSON,
        "default_value": [
            "End of Shift",
            "Phone or Network Problem",
            "Meeting",
            "Personal",
            "Other",
        ],
        "validation_rules": {},
        "description": "Allowed reasons for stopping an active calling session.",
    },
    {
        "key": "heartbeat_interval_seconds",
        "label": "Extension Heartbeat Interval (Seconds)",
        "category": "autodialer",
        "data_type": SettingDataType.INTEGER,
        "default_value": 20,
        "validation_rules": {"min": 10, "max": 60},
        "description": "Expected frequency of heartbeats from the LeadLens Extension dialing engine.",
    },
    {
        "key": "not_placed_backoff_seconds",
        "label": "Not Placed Backoff (Seconds)",
        "category": "autodialer",
        "data_type": SettingDataType.INTEGER,
        "default_value": 30,
        "validation_rules": {"min": 5, "max": 300},
        "description": "Cooldown delay before requesting next lead when a call could not be placed.",
    },
    {
        "key": "call_outcome_rules",
        "label": "Telecom Outcome Classification Rules",
        "category": "autodialer",
        "data_type": SettingDataType.JSON,
        "default_value": {
            "default": {
                "not_answered_min_ring_seconds": 25,
                "busy_max_ring_seconds": 4,
                "switched_off_min_ring_seconds": 5,
                "switched_off_max_ring_seconds": 24,
            },
            "operators": {},
        },
        "validation_rules": {},
        "description": "Rules for heuristic telecom outcome classification based on ring seconds and operator.",
    },
    {
        "key": "allow_user_created_tags",
        "label": "Allow User Created Tags",
        "category": "leads",
        "data_type": SettingDataType.BOOLEAN,
        "default_value": True,
        "validation_rules": {},
        "description": "Allows agents and non-admin users to create new tags on the fly.",
    },
]



class MasterSettingsRepository:
    """
    Data Access Layer for Master Settings Management.
    Ensures safe querying, atomic upserts, and change auditing.
    """

    @staticmethod
    async def seed_default_definitions(db: AsyncSession) -> None:
        """Seed default master setting definitions if missing."""
        for item in DEFAULT_SETTING_DEFINITIONS:
            stmt = select(MasterSettingDefinition).where(MasterSettingDefinition.key == item["key"])
            res = await db.execute(stmt)
            existing = res.scalar_one_or_none()
            if not existing:
                definition = MasterSettingDefinition(
                    key=item["key"],
                    label=item["label"],
                    category=item["category"],
                    data_type=item["data_type"],
                    default_value=item["default_value"],
                    validation_rules=item["validation_rules"],
                    description=item["description"],
                    is_active=True,
                )
                db.add(definition)
        await db.flush()

    @staticmethod
    async def get_active_definitions(db: AsyncSession) -> List[MasterSettingDefinition]:
        """Fetch all active setting definitions."""
        stmt = (
            select(MasterSettingDefinition)
            .where(MasterSettingDefinition.is_active == True)
            .order_by(MasterSettingDefinition.category, MasterSettingDefinition.key)
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def get_definition_by_key(
        db: AsyncSession, key: str
    ) -> Optional[MasterSettingDefinition]:
        """Get single setting definition by key."""
        stmt = select(MasterSettingDefinition).where(MasterSettingDefinition.key == key)
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def get_settings_by_scope(
        db: AsyncSession, scope_type: SettingScopeType, scope_id: Optional[int] = None
    ) -> List[MasterSettingValue]:
        """Retrieve all values configured at a given scope."""
        stmt = select(MasterSettingValue).where(
            MasterSettingValue.scope_type == scope_type,
            MasterSettingValue.scope_id == scope_id,
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def get_setting_value(
        db: AsyncSession, setting_key: str, scope_type: SettingScopeType, scope_id: Optional[int] = None
    ) -> Optional[MasterSettingValue]:
        """Retrieve a specific setting value at a specific scope."""
        stmt = select(MasterSettingValue).where(
            MasterSettingValue.setting_key == setting_key,
            MasterSettingValue.scope_type == scope_type,
            MasterSettingValue.scope_id == scope_id,
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def upsert_setting_value(
        db: AsyncSession,
        setting_key: str,
        scope_type: SettingScopeType,
        scope_id: Optional[int],
        value: Any,
        updated_by: Optional[int],
    ) -> Tuple[MasterSettingValue, Optional[Any]]:
        """
        Upserts a setting value.
        Returns tuple of (current_record, previous_value).
        """
        existing = await MasterSettingsRepository.get_setting_value(
            db, setting_key, scope_type, scope_id
        )
        prev_val = existing.value if existing else None

        if existing:
            existing.value = value
            existing.updated_by = updated_by
            existing.updated_at = now_ist()
            await db.flush()
            return existing, prev_val
        else:
            record = MasterSettingValue(
                setting_key=setting_key,
                scope_type=scope_type,
                scope_id=scope_id,
                value=value,
                updated_by=updated_by,
                updated_at=now_ist(),
            )
            db.add(record)
            await db.flush()
            return record, None

    @staticmethod
    async def delete_setting_values(
        db: AsyncSession,
        scope_type: SettingScopeType,
        scope_id: Optional[int],
        keys: Optional[List[str]] = None,
    ) -> List[str]:
        """
        Deletes setting values for a scope.
        Returns list of deleted keys.
        """
        conditions = [
            MasterSettingValue.scope_type == scope_type,
            MasterSettingValue.scope_id == scope_id,
        ]
        if keys:
            conditions.append(MasterSettingValue.setting_key.in_(keys))

        select_stmt = select(MasterSettingValue.setting_key).where(and_(*conditions))
        res = await db.execute(select_stmt)
        keys_to_delete = list(res.scalars().all())

        if keys_to_delete:
            del_stmt = delete(MasterSettingValue).where(and_(*conditions))
            await db.execute(del_stmt)
            await db.flush()

        return keys_to_delete

    @staticmethod
    async def log_audit_event(
        db: AsyncSession,
        setting_key: str,
        scope_type: str,
        scope_id: Optional[int],
        previous_value: Optional[Any],
        new_value: Any,
        changed_by: Optional[int],
        target_user_id: Optional[int] = None,
    ) -> MasterSettingAuditLog:
        """Create an immutable audit log record."""
        log = MasterSettingAuditLog(
            setting_key=setting_key,
            scope_type=str(scope_type),
            scope_id=scope_id,
            target_user_id=target_user_id,
            previous_value=previous_value,
            new_value=new_value,
            changed_by=changed_by,
            created_at=now_ist(),
        )
        db.add(log)
        await db.flush()
        return log

    @staticmethod
    async def get_user_with_designation(
        db: AsyncSession, user_id: int
    ) -> Optional[User]:
        """Fetch user with eager-loaded designation."""
        stmt = (
            select(User)
            .options(selectinload(User.designation))
            .where(User.id == user_id)
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def get_users_by_ids(
        db: AsyncSession, user_ids: List[int]
    ) -> List[User]:
        """Fetch multiple users by IDs."""
        stmt = select(User).where(User.id.in_(user_ids))
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def get_active_users_with_designation(
        db: AsyncSession,
        search: Optional[str] = None,
        designation_id: Optional[int] = None,
    ) -> List[User]:
        """Fetch all active users with their designation eagerly loaded."""
        from app.modules.tenant_users.models import TenantUserStatus
        from app.modules.hierarchy.models import Designation
        stmt = (
            select(User)
            .options(selectinload(User.designation))
            .where(User.status == TenantUserStatus.ACTIVE)
        )
        if designation_id:
            stmt = stmt.where(User.designation_id == designation_id)
        if search:
            search_pattern = f"%{search.strip()}%"
            stmt = stmt.outerjoin(Designation, User.designation_id == Designation.id).where(
                (User.full_name.ilike(search_pattern))
                | (User.email.ilike(search_pattern))
                | (Designation.title.ilike(search_pattern))
            )
        stmt = stmt.order_by(User.full_name.asc())
        res = await db.execute(stmt)
        return list(res.unique().scalars().all())

    @staticmethod
    async def get_active_users_by_designation(
        db: AsyncSession, designation_id: int
    ) -> List[User]:
        """Fetch all active users assigned to a designation."""
        from app.modules.tenant_users.models import TenantUserStatus
        stmt = select(User).where(
            User.designation_id == designation_id,
            User.status == TenantUserStatus.ACTIVE,
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def get_audit_logs(
        db: AsyncSession,
        page: int = 1,
        page_size: int = 20,
        setting_key: Optional[str] = None,
        scope_type: Optional[str] = None,
        user_id: Optional[int] = None,
        actor_id: Optional[int] = None,
    ) -> Tuple[List[Tuple[MasterSettingAuditLog, Optional[str]]], int]:
        """
        Returns paginated audit logs joined with the name of the user who made the change.
        """
        conditions = []
        if setting_key:
            conditions.append(MasterSettingAuditLog.setting_key == setting_key)
        if scope_type:
            conditions.append(MasterSettingAuditLog.scope_type == scope_type)
        if user_id:
            conditions.append(
                (MasterSettingAuditLog.target_user_id == user_id)
                | (
                    (MasterSettingAuditLog.scope_type == "user")
                    & (MasterSettingAuditLog.scope_id == user_id)
                )
            )
        if actor_id:
            conditions.append(MasterSettingAuditLog.changed_by == actor_id)

        count_stmt = select(func.count(MasterSettingAuditLog.id))
        if conditions:
            count_stmt = count_stmt.where(and_(*conditions))
        total_count = (await db.execute(count_stmt)).scalar() or 0

        stmt = (
            select(MasterSettingAuditLog, User.full_name)
            .outerjoin(User, User.id == MasterSettingAuditLog.changed_by)
            .order_by(desc(MasterSettingAuditLog.created_at))
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        if conditions:
            stmt = stmt.where(and_(*conditions))

        res = await db.execute(stmt)
        rows = res.all()
        return [(r[0], r[1]) for r in rows], total_count
