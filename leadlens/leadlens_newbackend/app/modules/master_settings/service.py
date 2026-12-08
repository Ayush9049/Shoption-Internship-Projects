import time
import logging
from typing import Optional, List, Dict, Any, Tuple
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.master_settings.models import (
    MasterSettingDefinition,
    MasterSettingValue,
    SettingDataType,
    SettingScopeType,
)
from app.modules.master_settings.repository import MasterSettingsRepository
from app.modules.hierarchy.models import Designation
from app.modules.tenant_users.models import User
from app.modules.autodialer.repository import AutodialerRepository
from app.modules.payment_flow.service import list_plans
from app.shared.exceptions import NotFoundError, ValidationError, BadRequestError
from app.core.datetime_utils import now_ist

logger = logging.getLogger("leadlens.master_settings")

# 60-second in-memory cache for subscription plans from Master DB: (timestamp, list_of_plans)
_MASTER_PLANS_CACHE: Tuple[float, List[Dict[str, Any]]] = (0.0, [])


async def get_plans_cached(master_db: AsyncSession) -> List[Dict[str, Any]]:
    """Retrieves all platform subscription plans with 60s in-memory caching."""
    global _MASTER_PLANS_CACHE
    now = time.time()
    last_time, cached = _MASTER_PLANS_CACHE
    if now - last_time < 60.0 and cached:
        return cached
    plans = await list_plans(master_db)
    _MASTER_PLANS_CACHE = (now, plans)
    return plans


def plan_has_feature(plan_features: List[str], required_feature: str) -> bool:
    """Checks whether plan includes a specific feature, supporting common aliases."""
    normalized_req = required_feature.lower().strip()
    norm_features = {f.lower().strip() for f in plan_features}
    if normalized_req in ("auto_dialer", "autodialing", "autodialer_feature"):
        return bool(norm_features.intersection({"auto_dialer", "autodialing"}))
    return normalized_req in norm_features


def get_required_feature_for_setting(definition: MasterSettingDefinition) -> Optional[str]:
    """Determines the subscription plan feature key required to configure a setting."""
    if definition.key == "autodialing" or definition.category == "autodialer":
        return "auto_dialer"
    known_features = {
        "call_sync",
        "call_recording",
        "sentiment_analysis",
        "ai_sales_insights",
        "auto_dialer",
    }
    if definition.category in known_features:
        return definition.category
    return None


def validate_user_plan_for_settings(
    user: User,
    settings_dict: Dict[str, Any],
    def_map: Dict[str, MasterSettingDefinition],
    plan_map: Dict[int, Dict[str, Any]],
) -> Optional[str]:
    """
    Validates if target user's subscription plan entitles them to the settings being updated.
    Returns error reason string if invalid, or None if valid.
    """
    required_features = set()
    for key in settings_dict.keys():
        if key in def_map:
            feat = get_required_feature_for_setting(def_map[key])
            if feat:
                required_features.add((key, feat))

    if not required_features:
        return None

    if not user.plan_id:
        keys_str = ", ".join(f"'{k}'" for k, _ in required_features)
        return (
            f"User '{user.full_name}' (ID: {user.id}) has no subscription plan assigned. "
            f"Configuring {keys_str} requires an active plan with the corresponding feature."
        )

    if user.plan_id not in plan_map:
        return (
            f"User '{user.full_name}' (ID: {user.id}) has an invalid plan reference (Plan ID {user.plan_id} not found)."
        )

    plan = plan_map[user.plan_id]
    plan_features = plan.get("features", [])

    for key, req_feat in required_features:
        if not plan_has_feature(plan_features, req_feat):
            return (
                f"User '{user.full_name}' (ID: {user.id}) is on plan '{plan['name']}' which does NOT include "
                f"the required '{req_feat}' feature needed to configure '{key}'."
            )

    return None


class MasterSettingsService:
    """
    Business Logic Layer for Master Settings Management.
    Enforces validation, precedence resolution, synchronization, and auditing.
    """

    @staticmethod
    async def get_definitions(db: AsyncSession) -> List[MasterSettingDefinition]:
        """Fetch all active definitions, auto-seeding defaults if catalog is empty or has missing keys."""
        from app.modules.master_settings.repository import DEFAULT_SETTING_DEFINITIONS
        defs = await MasterSettingsRepository.get_active_definitions(db)
        if len(defs) < len(DEFAULT_SETTING_DEFINITIONS):
            await MasterSettingsRepository.seed_default_definitions(db)
            defs = await MasterSettingsRepository.get_active_definitions(db)
        return defs

    @staticmethod
    def validate_value(definition: MasterSettingDefinition, val: Any) -> Any:
        """Validates that a setting value matches its definition's data type and constraints."""
        dt = definition.data_type

        if dt == SettingDataType.BOOLEAN:
            if not isinstance(val, bool):
                raise ValidationError(f"Setting '{definition.key}' requires a boolean value (true/false).")
            return val

        elif dt == SettingDataType.INTEGER:
            if isinstance(val, bool) or not isinstance(val, int):
                raise ValidationError(f"Setting '{definition.key}' requires an integer value.")
            rules = definition.validation_rules or {}
            if "min" in rules and val < rules["min"]:
                raise ValidationError(f"Setting '{definition.key}' must be at least {rules['min']}.")
            if "max" in rules and val > rules["max"]:
                raise ValidationError(f"Setting '{definition.key}' cannot exceed {rules['max']}.")
            return val

        elif dt == SettingDataType.STRING:
            if not isinstance(val, str):
                raise ValidationError(f"Setting '{definition.key}' requires a string value.")
            rules = definition.validation_rules or {}
            if "options" in rules and val not in rules["options"]:
                raise ValidationError(
                    f"Setting '{definition.key}' value '{val}' is not in allowed options: {rules['options']}."
                )
            return val

        elif dt == SettingDataType.JSON:
            if not isinstance(val, (dict, list)):
                raise ValidationError(f"Setting '{definition.key}' requires a valid JSON object or list.")
            return val

        return val

    # ==========================================
    # 1. GLOBAL SETTINGS
    # ==========================================

    @staticmethod
    async def get_global_settings(db: AsyncSession) -> Dict[str, Any]:
        """Returns map of current global settings, falling back to system defaults."""
        definitions = await MasterSettingsService.get_definitions(db)
        def_map = {d.key: d for d in definitions}
        global_records = await MasterSettingsRepository.get_settings_by_scope(
            db, scope_type=SettingScopeType.GLOBAL, scope_id=None
        )
        val_map = {r.setting_key: r.value for r in global_records}

        result = {}
        for key, definition in def_map.items():
            result[key] = val_map.get(key, definition.default_value)
        return result

    @staticmethod
    async def update_global_settings(
        db: AsyncSession, settings_dict: Dict[str, Any], updated_by_id: int
    ) -> Dict[str, Any]:
        """Update global settings, log audit trail, and synchronize with autodialer master settings."""
        definitions = await MasterSettingsService.get_definitions(db)
        def_map = {d.key: d for d in definitions}

        updated = {}
        autodialer_sync_updates = {}

        for key, val in settings_dict.items():
            if key not in def_map:
                raise BadRequestError(f"Unknown setting key: '{key}'.")
            valid_val = MasterSettingsService.validate_value(def_map[key], val)

            record, prev_val = await MasterSettingsRepository.upsert_setting_value(
                db=db,
                setting_key=key,
                scope_type=SettingScopeType.GLOBAL,
                scope_id=None,
                value=valid_val,
                updated_by=updated_by_id,
            )
            updated[key] = valid_val

            await MasterSettingsRepository.log_audit_event(
                db=db,
                setting_key=key,
                scope_type="global",
                scope_id=None,
                previous_value=prev_val,
                new_value=valid_val,
                changed_by=updated_by_id,
            )

            # Map to AutodialerMasterSettings fields if applicable
            if key == "max_call_gap_seconds":
                autodialer_sync_updates["call_gap_seconds"] = valid_val
            elif key == "max_retries":
                autodialer_sync_updates["max_retries"] = valid_val
            elif key == "auto_advance":
                autodialer_sync_updates["auto_advance_enabled"] = valid_val
            elif key == "session_duration_minutes":
                autodialer_sync_updates["session_duration_minutes"] = valid_val

        # Backward compatibility sync
        if autodialer_sync_updates:
            try:
                await AutodialerRepository.update_master_settings(db, autodialer_sync_updates)
            except Exception as e:
                logger.warning(f"Failed to sync AutodialerMasterSettings: {e}")

        return await MasterSettingsService.get_global_settings(db)

    # ==========================================
    # 2. GROUP / DESIGNATION SETTINGS
    # ==========================================

    @staticmethod
    async def get_group_settings(db: AsyncSession, designation_id: int) -> Dict[str, Any]:
        """Get settings configured for this designation with global inheritance."""
        desig = await db.get(Designation, designation_id)
        if not desig:
            raise NotFoundError(f"Designation ID {designation_id} not found.")

        definitions = await MasterSettingsService.get_definitions(db)
        global_settings = await MasterSettingsService.get_global_settings(db)
        group_records = await MasterSettingsRepository.get_settings_by_scope(
            db, scope_type=SettingScopeType.GROUP, scope_id=designation_id
        )
        group_map = {r.setting_key: r.value for r in group_records}

        return {
            "designation_id": desig.id,
            "designation_title": desig.title,
            "settings": group_map,
            "inherited_from_global": global_settings,
        }

    @staticmethod
    async def update_group_settings(
        db: AsyncSession,
        designation_id: int,
        settings_dict: Dict[str, Any],
        updated_by_id: int,
        master_db: Optional[AsyncSession] = None,
    ) -> Dict[str, Any]:
        """Update settings for a designation / group with plan feature validation."""
        desig = await db.get(Designation, designation_id)
        if not desig:
            raise NotFoundError(f"Designation ID {designation_id} not found.")

        definitions = await MasterSettingsService.get_definitions(db)
        def_map = {d.key: d for d in definitions}

        # Validate values
        validated_settings = {}
        for key, val in settings_dict.items():
            if key not in def_map:
                raise BadRequestError(f"Unknown setting key: '{key}'.")
            validated_settings[key] = MasterSettingsService.validate_value(def_map[key], val)

        # Plan feature validation across users in this designation
        if master_db is not None:
            target_users = await MasterSettingsRepository.get_active_users_by_designation(db, designation_id)
            if target_users:
                plans = await get_plans_cached(master_db)
                plan_map = {p["id"]: p for p in plans}
                ineligible = []
                for u in target_users:
                    err = validate_user_plan_for_settings(u, validated_settings, def_map, plan_map)
                    if err:
                        p_name = plan_map[u.plan_id]["name"] if u.plan_id in plan_map else "No Plan"
                        ineligible.append(f"{u.full_name} (ID: {u.id}, Plan: {p_name})")
                if ineligible:
                    raise BadRequestError(
                        f"Cannot update group settings for designation '{desig.title}': {len(ineligible)} user(s) "
                        f"in this group lack the required subscription features: {'; '.join(ineligible)}. "
                        f"Please upgrade their plans before applying these settings."
                    )

        for key, valid_val in validated_settings.items():
            record, prev_val = await MasterSettingsRepository.upsert_setting_value(
                db=db,
                setting_key=key,
                scope_type=SettingScopeType.GROUP,
                scope_id=designation_id,
                value=valid_val,
                updated_by=updated_by_id,
            )
            await MasterSettingsRepository.log_audit_event(
                db=db,
                setting_key=key,
                scope_type="group",
                scope_id=designation_id,
                previous_value=prev_val,
                new_value=valid_val,
                changed_by=updated_by_id,
            )

        return await MasterSettingsService.get_group_settings(db, designation_id)

    # ==========================================
    # 3. EFFECTIVE USER SETTINGS & PRECEDENCE ENGINE
    # ==========================================

    @staticmethod
    async def get_effective_user_settings(db: AsyncSession, user_id: int) -> Dict[str, Any]:
        """
        Resolves effective settings for user applying:
        User Override > Designation Override > Global Setting > System Default.
        """
        user = await MasterSettingsRepository.get_user_with_designation(db, user_id)
        if not user:
            raise NotFoundError(f"User ID {user_id} not found.")

        definitions = await MasterSettingsService.get_definitions(db)
        global_settings = await MasterSettingsService.get_global_settings(db)

        # Fetch group settings if user has designation
        group_settings: Dict[str, Any] = {}
        if user.designation_id:
            g_recs = await MasterSettingsRepository.get_settings_by_scope(
                db, scope_type=SettingScopeType.GROUP, scope_id=user.designation_id
            )
            group_settings = {r.setting_key: r.value for r in g_recs}

        # Fetch user overrides
        u_recs = await MasterSettingsRepository.get_settings_by_scope(
            db, scope_type=SettingScopeType.USER, scope_id=user.id
        )
        user_overrides = {r.setting_key: r.value for r in u_recs}

        resolved: Dict[str, Any] = {}
        for d in definitions:
            key = d.key
            default_val = d.default_value
            global_val = global_settings.get(key, default_val)
            group_val = group_settings.get(key)
            user_val = user_overrides.get(key)

            # Determine precedence
            if user_val is not None:
                final_val = user_val
                source = "user"
                is_overridden = True
                inherited = group_val if group_val is not None else global_val
            elif group_val is not None:
                final_val = group_val
                source = "group"
                is_overridden = True
                inherited = global_val
            elif key in global_settings:
                final_val = global_val
                source = "global"
                is_overridden = False
                inherited = default_val
            else:
                final_val = default_val
                source = "system_default"
                is_overridden = False
                inherited = None

            resolved[key] = {
                "key": key,
                "label": d.label,
                "category": d.category,
                "data_type": d.data_type,
                "value": final_val,
                "source": source,
                "is_overridden": is_overridden,
                "inherited_value": inherited,
                "description": d.description,
            }

        return {
            "user_id": user.id,
            "user_name": user.full_name,
            "designation_id": user.designation_id,
            "designation_title": user.designation.title if user.designation else None,
            "settings": resolved,
        }

    @staticmethod
    async def get_eligible_users(
        tenant_db: AsyncSession,
        master_db: AsyncSession,
        feature: Optional[str] = None,
        search: Optional[str] = None,
        designation_id: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        """
        Retrieves users eligible for master settings based on their assigned subscription plans.
        Uses GET Plan API / cached plan catalog to inspect features.
        If feature is specified and non-empty (and not 'all'), filters only plan-eligible users.
        Otherwise, returns all active users in the tenant organization.
        """
        plans = await get_plans_cached(master_db)
        plan_map = {p["id"]: p for p in plans}

        # Query active users
        users = await MasterSettingsRepository.get_active_users_with_designation(
            db=tenant_db, search=search, designation_id=designation_id
        )

        # Filter strictly to users with eligible plan_id only if a specific feature filter is requested
        if feature and feature.strip() and feature.strip().lower() not in ("all", "none", "*"):
            eligible_plan_ids = {
                p["id"] for p in plans
                if plan_has_feature(p.get("features", []), feature.strip())
            }
            eligible_users = [u for u in users if u.plan_id and u.plan_id in eligible_plan_ids]
        else:
            eligible_users = users

        if not eligible_users:
            return []

        # Batch query autodialing setting values to populate is_autodialing_enabled efficiently
        user_ids = [u.id for u in eligible_users]
        desig_ids = {u.designation_id for u in eligible_users if u.designation_id}

        stmt = select(MasterSettingValue).where(
            MasterSettingValue.setting_key == "autodialing"
        )
        res = await tenant_db.execute(stmt)
        records = list(res.scalars().all())

        global_autodialing = True
        group_autodialing: Dict[int, bool] = {}
        user_autodialing: Dict[int, bool] = {}

        for r in records:
            if r.scope_type == SettingScopeType.GLOBAL:
                global_autodialing = bool(r.value)
            elif r.scope_type == SettingScopeType.GROUP and r.scope_id in desig_ids:
                group_autodialing[r.scope_id] = bool(r.value)
            elif r.scope_type == SettingScopeType.USER and r.scope_id in user_ids:
                user_autodialing[r.scope_id] = bool(r.value)

        result = []
        for u in eligible_users:
            plan = plan_map.get(u.plan_id) if u.plan_id else None
            plan_name = plan["name"] if plan else "No Plan"
            plan_features = plan.get("features", []) if plan else []

            if u.id in user_autodialing:
                is_enabled = user_autodialing[u.id]
            elif u.designation_id and u.designation_id in group_autodialing:
                is_enabled = group_autodialing[u.designation_id]
            else:
                is_enabled = global_autodialing

            result.append({
                "id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "phone": u.phone,
                "role": u.role.value if hasattr(u.role, "value") else str(u.role),
                "status": u.status.value if hasattr(u.status, "value") else str(u.status),
                "designation_id": u.designation_id,
                "designation_title": u.designation.title if u.designation else None,
                "plan_id": u.plan_id,
                "plan_name": plan_name,
                "features": plan_features,
                "is_autodialing_enabled": is_enabled,
            })
        return result

    # ==========================================
    # 4. INDIVIDUAL & BULK USER OVERRIDES
    # ==========================================

    @staticmethod
    async def update_user_settings(
        db: AsyncSession,
        user_id: int,
        settings_dict: Dict[str, Any],
        updated_by_id: int,
        master_db: Optional[AsyncSession] = None,
    ) -> Dict[str, Any]:
        """Apply individual settings overrides to a single user with plan feature validation."""
        user = await db.get(User, user_id)
        if not user:
            raise NotFoundError(f"User ID {user_id} not found.")

        definitions = await MasterSettingsService.get_definitions(db)
        def_map = {d.key: d for d in definitions}

        validated_settings = {}
        for key, val in settings_dict.items():
            if key not in def_map:
                raise BadRequestError(f"Unknown setting key: '{key}'.")
            validated_settings[key] = MasterSettingsService.validate_value(def_map[key], val)

        # Plan feature validation
        if master_db is not None:
            plans = await get_plans_cached(master_db)
            plan_map = {p["id"]: p for p in plans}
            plan_err = validate_user_plan_for_settings(user, validated_settings, def_map, plan_map)
            if plan_err:
                raise BadRequestError(plan_err)

        for key, valid_val in validated_settings.items():
            record, prev_val = await MasterSettingsRepository.upsert_setting_value(
                db=db,
                setting_key=key,
                scope_type=SettingScopeType.USER,
                scope_id=user_id,
                value=valid_val,
                updated_by=updated_by_id,
            )

            await MasterSettingsRepository.log_audit_event(
                db=db,
                setting_key=key,
                scope_type="user",
                scope_id=user_id,
                target_user_id=user_id,
                previous_value=prev_val,
                new_value=valid_val,
                changed_by=updated_by_id,
            )

            # Backward compatibility sync: autodialing flag
            if key == "autodialing":
                try:
                    await AutodialerRepository.upsert_user_permissions(
                        db=db,
                        user_id=user_id,
                        updates={"can_start": bool(valid_val)},
                        updated_by_id=updated_by_id,
                    )
                except Exception as e:
                    logger.warning(f"Failed to sync AutodialerUserPermission for user {user_id}: {e}")

        return await MasterSettingsService.get_effective_user_settings(db, user_id)

    @staticmethod
    async def apply_bulk_user_settings(
        db: AsyncSession,
        user_ids: List[int],
        settings_dict: Dict[str, Any],
        updated_by_id: int,
        master_db: Optional[AsyncSession] = None,
        atomic: bool = True,
    ) -> Dict[str, Any]:
        """Apply individual overrides to multiple users with plan feature validation."""
        users = await MasterSettingsRepository.get_users_by_ids(db, user_ids)
        found_ids = {u.id for u in users}
        missing_ids = set(user_ids) - found_ids
        if missing_ids:
            raise NotFoundError(f"User IDs not found: {list(missing_ids)}")

        definitions = await MasterSettingsService.get_definitions(db)
        def_map = {d.key: d for d in definitions}

        # Validate all settings first
        validated_settings = {}
        for key, val in settings_dict.items():
            if key not in def_map:
                raise BadRequestError(f"Unknown setting key: '{key}'.")
            validated_settings[key] = MasterSettingsService.validate_value(def_map[key], val)

        eligible_users: List[User] = []
        rejected_users: List[Dict[str, Any]] = []

        if master_db is not None:
            plans = await get_plans_cached(master_db)
            plan_map = {p["id"]: p for p in plans}
            for u in users:
                err = validate_user_plan_for_settings(u, validated_settings, def_map, plan_map)
                if err:
                    p_name = plan_map[u.plan_id]["name"] if (u.plan_id and u.plan_id in plan_map) else None
                    rejected_users.append({
                        "user_id": u.id,
                        "user_name": u.full_name,
                        "plan_id": u.plan_id,
                        "plan_name": p_name,
                        "reason": err,
                    })
                else:
                    eligible_users.append(u)
        else:
            eligible_users = users

        # In atomic mode, if any user is rejected, abort the whole batch
        if atomic and rejected_users:
            reasons = "; ".join(f"{r['user_name']} (ID {r['user_id']}): {r['reason']}" for r in rejected_users)
            raise BadRequestError(
                f"Bulk update rejected: {len(rejected_users)} user(s) lack required subscription plan features: {reasons}"
            )

        applied_ids = [u.id for u in eligible_users]
        for uid in applied_ids:
            for key, valid_val in validated_settings.items():
                record, prev_val = await MasterSettingsRepository.upsert_setting_value(
                    db=db,
                    setting_key=key,
                    scope_type=SettingScopeType.USER,
                    scope_id=uid,
                    value=valid_val,
                    updated_by=updated_by_id,
                )
                await MasterSettingsRepository.log_audit_event(
                    db=db,
                    setting_key=key,
                    scope_type="user",
                    scope_id=uid,
                    target_user_id=uid,
                    previous_value=prev_val,
                    new_value=valid_val,
                    changed_by=updated_by_id,
                )
                if key == "autodialing":
                    try:
                        await AutodialerRepository.upsert_user_permissions(
                            db=db,
                            user_id=uid,
                            updates={"can_start": bool(valid_val)},
                            updated_by_id=updated_by_id,
                        )
                    except Exception as e:
                        logger.warning(f"Failed to sync AutodialerUserPermission for user {uid}: {e}")

        return {
            "applied_user_count": len(applied_ids),
            "user_ids": applied_ids,
            "settings_applied": validated_settings if applied_ids else {},
            "rejected_users": rejected_users if rejected_users else None,
            "timestamp": now_ist(),
        }

    # ==========================================
    # 5. RESET TO DEFAULT
    # ==========================================

    @staticmethod
    async def reset_overrides(
        db: AsyncSession,
        scope_type: SettingScopeType,
        scope_id: Optional[int],
        keys: Optional[List[str]],
        updated_by_id: int,
    ) -> Dict[str, Any]:
        """
        Deletes overrides for specified keys (or all overrides if keys is None),
        reverting values to parent inheritance.
        """
        if scope_type == SettingScopeType.GLOBAL:
            raise BadRequestError("Global settings cannot be deleted. Update them instead.")

        deleted_keys = await MasterSettingsRepository.delete_setting_values(
            db=db, scope_type=scope_type, scope_id=scope_id, keys=keys
        )

        for k in deleted_keys:
            await MasterSettingsRepository.log_audit_event(
                db=db,
                setting_key=k,
                scope_type=str(scope_type.value),
                scope_id=scope_id,
                target_user_id=scope_id if scope_type == SettingScopeType.USER else None,
                previous_value="[OVERRIDE_ACTIVE]",
                new_value="[RESET_TO_DEFAULT]",
                changed_by=updated_by_id,
            )

        return {
            "scope_type": scope_type,
            "scope_id": scope_id,
            "keys_reset": deleted_keys,
            "message": f"Successfully reset {len(deleted_keys)} override(s) to inherited defaults.",
        }

    # ==========================================
    # 6. AUDIT LOGS
    # ==========================================

    @staticmethod
    async def get_audit_logs(
        db: AsyncSession,
        page: int = 1,
        page_size: int = 20,
        setting_key: Optional[str] = None,
        scope_type: Optional[str] = None,
        user_id: Optional[int] = None,
        actor_id: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Fetch paginated audit log entries."""
        logs, total_count = await MasterSettingsRepository.get_audit_logs(
            db=db,
            page=page,
            page_size=page_size,
            setting_key=setting_key,
            scope_type=scope_type,
            user_id=user_id,
            actor_id=actor_id,
        )

        items = [
            {
                "id": log.id,
                "setting_key": log.setting_key,
                "scope_type": log.scope_type,
                "scope_id": log.scope_id,
                "target_user_id": log.target_user_id,
                "previous_value": log.previous_value,
                "new_value": log.new_value,
                "changed_by": log.changed_by,
                "changed_by_name": actor_name,
                "created_at": log.created_at,
            }
            for log, actor_name in logs
        ]

        return {
            "total_count": total_count,
            "page": page,
            "page_size": page_size,
            "items": items,
        }
