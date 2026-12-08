import re
import logging
from typing import Optional, List, Dict, Any, Tuple
from datetime import datetime
from sqlalchemy import select, update, delete, func, text, and_, or_, desc
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.autodialer.models import (
    LeadStage,
    Lead,
    StageTriggerEvent,
    StageBehavior,
    LeadStatus,
    LeadStageHistory,
    LeadTag,
    LeadTagLink,
    LeadRemark,
    DialerCallLog,
)
from app.modules.tenant_users.models import User
from app.modules.crm_stages.schemas import LeadStageCreate, LeadStageResponse
from app.shared.exceptions import NotFoundError, BadRequestError, ConflictError
from app.core.datetime_utils import now_ist

logger = logging.getLogger("leadlens.crm_stages")


class LeadStageRepository:

    @staticmethod
    def _slugify(name: str) -> str:
        slug = re.sub(r"[^a-zA-Z0-9]+", "_", name.strip().lower()).strip("_")
        return slug or "stage"

    @classmethod
    async def get_all_stages(
        cls, db: AsyncSession, with_lead_counts: bool = True, active_only: bool = False
    ) -> List[Dict[str, Any]]:
        """Fetch configured stages ordered by sort_order ASC, order_index ASC, id ASC."""
        stmt = select(LeadStage)
        if active_only:
            stmt = stmt.where(LeadStage.is_active == True)
        stmt = stmt.order_by(LeadStage.sort_order.asc(), LeadStage.order_index.asc(), LeadStage.id.asc())
        res = await db.execute(stmt)
        stages = res.scalars().all()

        counts_map: Dict[int, int] = {}
        if with_lead_counts and stages:
            count_stmt = (
                select(Lead.stage_id, func.count(Lead.id))
                .where(Lead.stage_id.isnot(None))
                .group_by(Lead.stage_id)
            )
            count_res = await db.execute(count_stmt)
            for stage_id, cnt in count_res.all():
                if stage_id:
                    counts_map[stage_id] = cnt

        result = []
        for s in stages:
            s_dict = {
                "id": s.id,
                "name": s.name,
                "slug": s.slug,
                "color_hex": s.color_hex,
                "color": s.color_hex,
                "order_index": s.order_index,
                "sort_order": getattr(s, "sort_order", s.order_index),
                "behavior": getattr(s, "behavior", "none") or "none",
                "requires_remark": getattr(s, "requires_remark", False) or False,
                "is_active": getattr(s, "is_active", True) if getattr(s, "is_active", None) is not None else True,
                "is_default": s.is_default,
                "trigger_event": s.trigger_event,
                "is_system": s.is_system,
                "created_by": getattr(s, "created_by", None),
                "lead_count": counts_map.get(s.id, 0),
                "created_at": s.created_at,
                "updated_at": s.updated_at,
            }
            result.append(s_dict)
        return result

    @classmethod
    async def get_active_stages(cls, db: AsyncSession) -> List[LeadStage]:
        stmt = (
            select(LeadStage)
            .where(LeadStage.is_active == True)
            .order_by(LeadStage.sort_order.asc(), LeadStage.order_index.asc(), LeadStage.id.asc())
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @classmethod
    async def get_stage_by_id(cls, db: AsyncSession, stage_id: int) -> Optional[LeadStage]:
        stmt = select(LeadStage).where(LeadStage.id == stage_id)
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @classmethod
    async def get_stage_by_slug(cls, db: AsyncSession, slug: str) -> Optional[LeadStage]:
        stmt = select(LeadStage).where(LeadStage.slug == slug)
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @classmethod
    async def get_stage_by_trigger(
        cls, db: AsyncSession, trigger_event: StageTriggerEvent
    ) -> Optional[LeadStage]:
        """Lookup stage mapped to a specific system trigger event."""
        if trigger_event == StageTriggerEvent.NONE:
            return None
        stmt = (
            select(LeadStage)
            .where(LeadStage.trigger_event == trigger_event.value, LeadStage.is_active == True)
            .limit(1)
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @classmethod
    async def get_default_stage(cls, db: AsyncSession) -> Optional[LeadStage]:
        """Resolve the default landing stage for newly ingested leads."""
        # 1. Check explicit is_default
        stmt = select(LeadStage).where(LeadStage.is_default == True, LeadStage.is_active == True).order_by(LeadStage.sort_order.asc()).limit(1)
        res = await db.execute(stmt)
        stage = res.scalar_one_or_none()
        if stage:
            return stage

        # 2. Check stage mapped to LEAD_UPLOADED
        stage = await cls.get_stage_by_trigger(db, StageTriggerEvent.LEAD_UPLOADED)
        if stage:
            return stage

        # 3. Fallback to first available active stage
        stmt = select(LeadStage).where(LeadStage.is_active == True).order_by(LeadStage.sort_order.asc(), LeadStage.id.asc()).limit(1)
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @classmethod
    async def create_stage(
        cls, db: AsyncSession, payload: LeadStageCreate, user_id: Optional[int] = None
    ) -> LeadStage:
        """Create a new custom stage with uniqueness checks and default flag management."""
        base_slug = cls._slugify(payload.name)
        slug = base_slug
        counter = 2
        while True:
            existing = await cls.get_stage_by_slug(db, slug)
            if not existing:
                break
            slug = f"{base_slug}_{counter}"
            counter += 1

        # If trigger is not NONE, verify no other stage already claims this trigger
        if payload.trigger_event != StageTriggerEvent.NONE:
            existing_trigger = await cls.get_stage_by_trigger(db, payload.trigger_event)
            if existing_trigger:
                raise ConflictError(
                    f"Trigger '{payload.trigger_event.value}' is already mapped to stage '{existing_trigger.name}'. "
                    f"Each automated trigger can only be mapped to one stage at a time."
                )

        # If is_default is True, unset is_default on all existing stages
        if payload.is_default:
            await db.execute(update(LeadStage).values(is_default=False))

        # Auto sort_order / order_index if 0
        order_val = payload.sort_order or payload.order_index
        if order_val == 0:
            max_order_stmt = select(func.coalesce(func.max(LeadStage.sort_order), func.max(LeadStage.order_index), 0))
            max_val = (await db.execute(max_order_stmt)).scalar() or 0
            order_val = max_val + 1

        stage = LeadStage(
            name=payload.name,
            slug=slug,
            color_hex=payload.color_hex or payload.color or "#3B82F6",
            order_index=order_val,
            sort_order=order_val,
            behavior=payload.behavior.value if hasattr(payload.behavior, "value") else str(payload.behavior),
            requires_remark=payload.requires_remark,
            is_active=payload.is_active,
            is_default=payload.is_default,
            trigger_event=payload.trigger_event.value if hasattr(payload.trigger_event, "value") else str(payload.trigger_event),
            is_system=False,
            created_by=user_id,
        )
        db.add(stage)
        await db.flush()
        return stage

    @classmethod
    async def update_stage(
        cls, db: AsyncSession, stage: LeadStage, updates: Dict[str, Any]
    ) -> LeadStage:
        """Update an existing stage."""
        if "name" in updates and updates["name"]:
            stage.name = updates["name"].strip()

        col = updates.get("color_hex") or updates.get("color")
        if col:
            stage.color_hex = col

        order_val = updates.get("sort_order") if updates.get("sort_order") is not None else updates.get("order_index")
        if order_val is not None:
            stage.sort_order = order_val
            stage.order_index = order_val

        if "behavior" in updates and updates["behavior"] is not None:
            bh = updates["behavior"]
            stage.behavior = bh.value if hasattr(bh, "value") else str(bh)

        if "requires_remark" in updates and updates["requires_remark"] is not None:
            stage.requires_remark = bool(updates["requires_remark"])

        if "is_active" in updates and updates["is_active"] is not None:
            stage.is_active = bool(updates["is_active"])

        if "trigger_event" in updates and updates["trigger_event"] is not None:
            new_trig = updates["trigger_event"]
            val = new_trig.value if isinstance(new_trig, StageTriggerEvent) else str(new_trig)
            if val != StageTriggerEvent.NONE.value and val != stage.trigger_event:
                # Check conflict
                existing_trigger = await db.scalar(
                    select(LeadStage).where(
                        LeadStage.trigger_event == val,
                        LeadStage.id != stage.id,
                    ).limit(1)
                )
                if existing_trigger:
                    raise ConflictError(
                        f"Trigger '{val}' is already mapped to stage '{existing_trigger.name}'."
                    )
            stage.trigger_event = val

        if "is_default" in updates and updates["is_default"] is not None:
            if updates["is_default"]:
                await db.execute(update(LeadStage).where(LeadStage.id != stage.id).values(is_default=False))
                stage.is_default = True
            else:
                stage.is_default = False

        await db.flush()
        return stage

    @classmethod
    async def delete_stage(
        cls, db: AsyncSession, stage: LeadStage, fallback_stage_id: Optional[int] = None
    ) -> bool:
        """Delete stage and safely reassign all leads to fallback or default stage."""
        if stage.is_system:
            raise BadRequestError(f"System stage '{stage.name}' cannot be deleted.")

        # Resolve destination stage for existing leads
        dest_stage_id = fallback_stage_id
        if not dest_stage_id:
            default_stage = await cls.get_default_stage(db)
            if default_stage and default_stage.id != stage.id:
                dest_stage_id = default_stage.id

        if dest_stage_id and dest_stage_id != stage.id:
            await db.execute(
                update(Lead).where(Lead.stage_id == stage.id).values(stage_id=dest_stage_id)
            )
        else:
            await db.execute(
                update(Lead).where(Lead.stage_id == stage.id).values(stage_id=None)
            )

        await db.delete(stage)
        await db.flush()
        return True

    @classmethod
    async def reorder_stages(cls, db: AsyncSession, items: List[Dict[str, int]]) -> List[Dict[str, Any]]:
        """Update sort_order on specified stages and return all stages with counts."""
        for item in items:
            stage_id = item["id"]
            sort_order = item["sort_order"]
            stage = await cls.get_stage_by_id(db, stage_id)
            if stage:
                stage.sort_order = sort_order
                stage.order_index = sort_order
        await db.flush()
        return await cls.get_all_stages(db, with_lead_counts=True)

    @classmethod
    async def load_standard_set(cls, db: AsyncSession, user_id: Optional[int] = None) -> List[LeadStage]:
        """Loads or updates the organization with the full standard set of lead stages."""
        standard_stages = [
            ("New / Ingested", "new_ingested", "#3B82F6", 1, True, StageTriggerEvent.LEAD_UPLOADED.value, "none", False),
            ("In Progress", "in_progress", "#8B5CF6", 2, False, StageTriggerEvent.CALL_DIALING.value, "none", False),
            ("Follow Up", "follow_up", "#F59E0B", 3, False, StageTriggerEvent.DISP_CALLBACK.value, "followup", True),
            ("Interested / Qualified", "interested_qualified", "#059669", 4, False, StageTriggerEvent.DISP_INTERESTED.value, "none", False),
            ("Converted / Won", "converted_won", "#10B981", 5, False, StageTriggerEvent.NONE.value, "stop_dialing", False),
            ("Lost / Dropped", "lost_dropped", "#64748B", 6, False, StageTriggerEvent.NONE.value, "stop_dialing", True),
            ("Do Not Call", "do_not_call", "#EF4444", 7, False, StageTriggerEvent.DISP_DND.value, "do_not_call", False),
        ]
        created = []
        for name, slug, color, order, is_def, trigger, behavior, req_rem in standard_stages:
            st = await cls.get_stage_by_slug(db, slug)
            if not st:
                st = LeadStage(
                    name=name,
                    slug=slug,
                    color_hex=color,
                    order_index=order,
                    sort_order=order,
                    behavior=behavior,
                    requires_remark=req_rem,
                    is_active=True,
                    is_default=is_def,
                    trigger_event=trigger,
                    is_system=False,
                    created_by=user_id,
                )
                db.add(st)
                created.append(st)
            else:
                st.sort_order = order
                st.behavior = behavior
                st.requires_remark = req_rem
                st.is_active = True
        await db.flush()
        return created

    @classmethod
    async def seed_default_stages(cls, db: AsyncSession) -> None:
        """Seed initial standard stages for a tenant if none exist."""
        count_stmt = select(func.count(LeadStage.id))
        count = (await db.execute(count_stmt)).scalar() or 0
        if count > 0:
            return

        defaults = [
            ("Assigned", "assigned", "#3B82F6", 1, True, StageTriggerEvent.LEAD_UPLOADED.value, True, "none", False),
            ("Dialing", "dialing", "#8B5CF6", 2, False, StageTriggerEvent.CALL_DIALING.value, True, "none", False),
            ("Busy - Retry", "busy_retry", "#F59E0B", 3, False, StageTriggerEvent.CALL_BUSY.value, False, "followup", False),
            ("Call Done", "call_done", "#10B981", 4, False, StageTriggerEvent.CALL_CONNECTED.value, True, "none", False),
            ("Unreachable", "unreachable", "#EF4444", 5, False, StageTriggerEvent.CALL_UNREACHABLE.value, False, "none", False),
            ("Interested", "interested", "#059669", 6, False, StageTriggerEvent.DISP_INTERESTED.value, False, "none", False),
        ]

        for name, slug, color, order, is_def, trigger, is_sys, behavior, req_rem in defaults:
            st = LeadStage(
                name=name,
                slug=slug,
                color_hex=color,
                order_index=order,
                sort_order=order,
                behavior=behavior,
                requires_remark=req_rem,
                is_active=True,
                is_default=is_def,
                trigger_event=trigger,
                is_system=is_sys,
            )
            db.add(st)
        await db.flush()
        logger.info("Default Lead Stages catalog seeded successfully.")

    # ==========================================
    # TAG DATA ACCESS METHODS
    # ==========================================

    @classmethod
    async def get_all_tags(cls, db: AsyncSession, include_archived: bool = False) -> List[Dict[str, Any]]:
        stmt = select(LeadTag)
        if not include_archived:
            stmt = stmt.where(LeadTag.is_archived == False)
        stmt = stmt.order_by(LeadTag.name.asc())
        res = await db.execute(stmt)
        tags = res.scalars().all()

        counts_map: Dict[int, int] = {}
        if tags:
            count_stmt = (
                select(LeadTagLink.tag_id, func.count(LeadTagLink.id))
                .group_by(LeadTagLink.tag_id)
            )
            count_res = await db.execute(count_stmt)
            for t_id, cnt in count_res.all():
                counts_map[t_id] = cnt

        result = []
        for t in tags:
            result.append({
                "id": t.id,
                "name": t.name,
                "color": t.color,
                "is_archived": t.is_archived,
                "created_by": t.created_by,
                "created_at": t.created_at,
                "lead_count": counts_map.get(t.id, 0),
            })
        return result

    @classmethod
    async def get_tag_by_name(cls, db: AsyncSession, name: str) -> Optional[LeadTag]:
        stmt = select(LeadTag).where(func.lower(LeadTag.name) == name.strip().lower())
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @classmethod
    async def get_tag_by_id(cls, db: AsyncSession, tag_id: int) -> Optional[LeadTag]:
        stmt = select(LeadTag).where(LeadTag.id == tag_id)
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @classmethod
    async def create_tag(
        cls, db: AsyncSession, name: str, color: str = "#64748B", user_id: Optional[int] = None
    ) -> LeadTag:
        clean = name.strip()
        existing = await cls.get_tag_by_name(db, clean)
        if existing:
            return existing
        tag = LeadTag(
            name=clean,
            color=color,
            created_by=user_id,
            is_archived=False,
        )
        db.add(tag)
        await db.flush()
        return tag

    @classmethod
    async def attach_tags_to_lead(
        cls, db: AsyncSession, lead_id: int, tag_ids: List[int], user_id: Optional[int] = None
    ) -> None:
        for tid in tag_ids:
            # check link exists
            exists = await db.scalar(
                select(LeadTagLink.id).where(
                    LeadTagLink.lead_id == lead_id, LeadTagLink.tag_id == tid
                )
            )
            if not exists:
                db.add(LeadTagLink(lead_id=lead_id, tag_id=tid, added_by=user_id))
        await db.flush()

    @classmethod
    async def detach_tag_from_lead(cls, db: AsyncSession, lead_id: int, tag_id: int) -> bool:
        stmt = delete(LeadTagLink).where(
            LeadTagLink.lead_id == lead_id, LeadTagLink.tag_id == tag_id
        )
        res = await db.execute(stmt)
        await db.flush()
        return res.rowcount > 0

    @classmethod
    async def get_lead_tags(cls, db: AsyncSession, lead_id: int) -> List[LeadTag]:
        stmt = (
            select(LeadTag)
            .join(LeadTagLink, LeadTagLink.tag_id == LeadTag.id)
            .where(LeadTagLink.lead_id == lead_id)
            .order_by(LeadTag.name.asc())
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @classmethod
    async def merge_tags(cls, db: AsyncSession, source_tag_id: int, target_tag_id: int) -> None:
        if source_tag_id == target_tag_id:
            return
        source_links = (
            await db.scalars(select(LeadTagLink).where(LeadTagLink.tag_id == source_tag_id))
        ).all()
        for link in source_links:
            # check if target link already exists
            existing = await db.scalar(
                select(LeadTagLink.id).where(
                    LeadTagLink.lead_id == link.lead_id, LeadTagLink.tag_id == target_tag_id
                )
            )
            if not existing:
                link.tag_id = target_tag_id
            else:
                await db.delete(link)
        # Delete source tag
        source_tag = await cls.get_tag_by_id(db, source_tag_id)
        if source_tag:
            await db.delete(source_tag)
        await db.flush()

    @classmethod
    async def archive_tag(cls, db: AsyncSession, tag_id: int, is_archived: bool = True) -> LeadTag:
        tag = await cls.get_tag_by_id(db, tag_id)
        if not tag:
            raise NotFoundError(f"Tag {tag_id} not found")
        tag.is_archived = is_archived
        await db.flush()
        return tag

    # ==========================================
    # REMARK DATA ACCESS METHODS
    # ==========================================

    @classmethod
    async def add_remark(
        cls, db: AsyncSession, lead_id: int, remark: str, user_id: Optional[int] = None
    ) -> LeadRemark:
        rm = LeadRemark(lead_id=lead_id, user_id=user_id, remark=remark.strip())
        db.add(rm)
        await db.flush()
        return rm

    @classmethod
    async def get_remarks_for_lead(
        cls, db: AsyncSession, lead_id: int, limit: int = 100
    ) -> List[Tuple[LeadRemark, Optional[str]]]:
        stmt = (
            select(LeadRemark, User.full_name)
            .outerjoin(User, LeadRemark.user_id == User.id)
            .where(LeadRemark.lead_id == lead_id)
            .order_by(LeadRemark.created_at.desc())
            .limit(limit)
        )
        res = await db.execute(stmt)
        return list(res.all())

    @classmethod
    async def count_remarks_for_lead(cls, db: AsyncSession, lead_id: int) -> int:
        stmt = select(func.count(LeadRemark.id)).where(LeadRemark.lead_id == lead_id)
        return (await db.scalar(stmt)) or 0

    # ==========================================
    # STAGE HISTORY & TIMELINE DATA ACCESS
    # ==========================================

    @classmethod
    async def record_stage_history(
        cls,
        db: AsyncSession,
        lead_id: int,
        from_stage_id: Optional[int],
        to_stage_id: Optional[int],
        changed_by: Optional[int],
        remark: Optional[str] = None,
        callback_at: Optional[datetime] = None,
    ) -> LeadStageHistory:
        hist = LeadStageHistory(
            lead_id=lead_id,
            from_stage_id=from_stage_id,
            to_stage_id=to_stage_id,
            changed_by=changed_by,
            remark=remark.strip() if remark else None,
            callback_at=callback_at,
        )
        db.add(hist)
        await db.flush()
        return hist

    @classmethod
    async def get_stage_history_for_lead(
        cls, db: AsyncSession, lead_id: int
    ) -> List[Dict[str, Any]]:
        from sqlalchemy.orm import aliased
        FromStage = aliased(LeadStage)
        ToStage = aliased(LeadStage)
        stmt = (
            select(
                LeadStageHistory,
                FromStage.name.label("from_name"),
                ToStage.name.label("to_name"),
                User.full_name.label("user_name"),
            )
            .outerjoin(FromStage, LeadStageHistory.from_stage_id == FromStage.id)
            .outerjoin(ToStage, LeadStageHistory.to_stage_id == ToStage.id)
            .outerjoin(User, LeadStageHistory.changed_by == User.id)
            .where(LeadStageHistory.lead_id == lead_id)
            .order_by(LeadStageHistory.changed_at.desc())
        )
        res = await db.execute(stmt)
        results = []
        for h, from_name, to_name, u_name in res.all():
            results.append({
                "id": h.id,
                "from_stage_id": h.from_stage_id,
                "from_stage_name": from_name,
                "to_stage_id": h.to_stage_id,
                "to_stage_name": to_name,
                "changed_by": h.changed_by,
                "changed_by_name": u_name,
                "changed_at": h.changed_at,
                "remark": h.remark,
                "callback_at": h.callback_at,
            })
        return results

    @classmethod
    async def get_lead_timeline(cls, db: AsyncSession, lead_id: int) -> List[Dict[str, Any]]:
        """Aggregates stage transitions, call attempts, and remarks into a chronological timeline."""
        timeline: List[Dict[str, Any]] = []

        # 1. Stage history
        history = await cls.get_stage_history_for_lead(db, lead_id)
        for h in history:
            timeline.append({
                "id": f"stage_{h['id']}",
                "event_type": "stage_change",
                "timestamp": h["changed_at"],
                "actor_id": h["changed_by"],
                "actor_name": h["changed_by_name"],
                "details": {
                    "from_stage_id": h["from_stage_id"],
                    "from_stage_name": h["from_stage_name"],
                    "to_stage_id": h["to_stage_id"],
                    "to_stage_name": h["to_stage_name"],
                    "remark": h["remark"],
                    "callback_at": h["callback_at"],
                },
            })

        # 2. Call logs
        call_stmt = (
            select(DialerCallLog, User.full_name)
            .outerjoin(User, DialerCallLog.user_id == User.id)
            .where(DialerCallLog.lead_id == lead_id)
            .order_by(DialerCallLog.created_at.desc())
        )
        call_res = await db.execute(call_stmt)
        for call, u_name in call_res.all():
            timeline.append({
                "id": f"call_{call.id}",
                "event_type": "call",
                "timestamp": call.created_at,
                "actor_id": call.user_id,
                "actor_name": u_name,
                "details": {
                    "call_category": call.call_category,
                    "call_sub_reason": call.call_sub_reason,
                    "duration_seconds": call.duration_seconds,
                    "disposition": call.disposition,
                    "notes": call.notes,
                },
            })

        # 3. Remarks
        remarks = await cls.get_remarks_for_lead(db, lead_id)
        for rm, u_name in remarks:
            timeline.append({
                "id": f"remark_{rm.id}",
                "event_type": "remark",
                "timestamp": rm.created_at,
                "actor_id": rm.user_id,
                "actor_name": u_name,
                "details": {
                    "remark": rm.remark,
                },
            })

        # Sort combined timeline descending
        timeline.sort(key=lambda x: x["timestamp"], reverse=True)
        return timeline

    # ==========================================
    # RUNTIME SCHEMA ENSURE & SEED
    # ==========================================

    @classmethod
    async def ensure_schema_and_seed(cls, db: AsyncSession) -> None:
        """
        Idempotent schema migration & seeding for tenant DBs.
        Ensures all tables and columns exist and seeds default stages.
        """
        bind = db.bind
        dialect_name = bind.dialect.name if bind else "sqlite"

        if dialect_name == "sqlite":
            await db.execute(text("""
                CREATE TABLE IF NOT EXISTS crm_lead_stages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name VARCHAR(100) NOT NULL,
                    slug VARCHAR(100) NOT NULL UNIQUE,
                    color_hex VARCHAR(7) NOT NULL DEFAULT '#3B82F6',
                    order_index INTEGER NOT NULL DEFAULT 0,
                    sort_order INTEGER NOT NULL DEFAULT 0,
                    behavior VARCHAR(50) NOT NULL DEFAULT 'none',
                    requires_remark BOOLEAN NOT NULL DEFAULT 0,
                    is_active BOOLEAN NOT NULL DEFAULT 1,
                    is_default BOOLEAN NOT NULL DEFAULT 0,
                    trigger_event VARCHAR(50) NOT NULL DEFAULT 'NONE',
                    is_system BOOLEAN NOT NULL DEFAULT 0,
                    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
            """))

            # Check columns on crm_lead_stages
            res = await db.execute(text("PRAGMA table_info(crm_lead_stages);"))
            stage_cols = {row[1] for row in res.fetchall()}
            if "sort_order" not in stage_cols:
                await db.execute(text("ALTER TABLE crm_lead_stages ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;"))
            if "behavior" not in stage_cols:
                await db.execute(text("ALTER TABLE crm_lead_stages ADD COLUMN behavior VARCHAR(50) NOT NULL DEFAULT 'none';"))
            if "requires_remark" not in stage_cols:
                await db.execute(text("ALTER TABLE crm_lead_stages ADD COLUMN requires_remark BOOLEAN NOT NULL DEFAULT 0;"))
            if "is_active" not in stage_cols:
                await db.execute(text("ALTER TABLE crm_lead_stages ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT 1;"))
            if "created_by" not in stage_cols:
                await db.execute(text("ALTER TABLE crm_lead_stages ADD COLUMN created_by INTEGER REFERENCES users(id) ON DELETE SET NULL;"))

            # Check columns on crm_leads
            res = await db.execute(text("PRAGMA table_info(crm_leads);"))
            lead_cols = {row[1] for row in res.fetchall()}
            if "stage_id" not in lead_cols:
                await db.execute(text("ALTER TABLE crm_leads ADD COLUMN stage_id INTEGER REFERENCES crm_lead_stages(id) ON DELETE SET NULL;"))
            if "dialer_blocked" not in lead_cols:
                await db.execute(text("ALTER TABLE crm_leads ADD COLUMN dialer_blocked BOOLEAN NOT NULL DEFAULT 0;"))
            if "stage_changed_at" not in lead_cols:
                await db.execute(text("ALTER TABLE crm_leads ADD COLUMN stage_changed_at TIMESTAMP;"))
            if "stage_changed_by" not in lead_cols:
                await db.execute(text("ALTER TABLE crm_leads ADD COLUMN stage_changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL;"))

            # Create related tables
            await db.execute(text("""
                CREATE TABLE IF NOT EXISTS crm_lead_stage_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    lead_id INTEGER NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
                    from_stage_id INTEGER REFERENCES crm_lead_stages(id) ON DELETE SET NULL,
                    to_stage_id INTEGER REFERENCES crm_lead_stages(id) ON DELETE SET NULL,
                    changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    remark TEXT,
                    callback_at TIMESTAMP
                );
            """))

            await db.execute(text("""
                CREATE TABLE IF NOT EXISTS crm_lead_tags (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name VARCHAR(100) NOT NULL UNIQUE,
                    color VARCHAR(7) NOT NULL DEFAULT '#64748B',
                    is_archived BOOLEAN NOT NULL DEFAULT 0,
                    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
            """))

            await db.execute(text("""
                CREATE TABLE IF NOT EXISTS crm_lead_tag_links (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    lead_id INTEGER NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
                    tag_id INTEGER NOT NULL REFERENCES crm_lead_tags(id) ON DELETE CASCADE,
                    added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    added_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(lead_id, tag_id)
                );
            """))

            await db.execute(text("""
                CREATE TABLE IF NOT EXISTS crm_lead_remarks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    lead_id INTEGER NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
                    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    remark TEXT NOT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
            """))

        else:
            # PostgreSQL
            await db.execute(text("""
                CREATE TABLE IF NOT EXISTS crm_lead_stages (
                    id SERIAL PRIMARY KEY,
                    name VARCHAR(100) NOT NULL,
                    slug VARCHAR(100) NOT NULL UNIQUE,
                    color_hex VARCHAR(7) NOT NULL DEFAULT '#3B82F6',
                    order_index INTEGER NOT NULL DEFAULT 0,
                    sort_order INTEGER NOT NULL DEFAULT 0,
                    behavior VARCHAR(50) NOT NULL DEFAULT 'none',
                    requires_remark BOOLEAN NOT NULL DEFAULT FALSE,
                    is_active BOOLEAN NOT NULL DEFAULT TRUE,
                    is_default BOOLEAN NOT NULL DEFAULT FALSE,
                    trigger_event VARCHAR(50) NOT NULL DEFAULT 'NONE',
                    is_system BOOLEAN NOT NULL DEFAULT FALSE,
                    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
                    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
                );
            """))

        await db.commit()

        # Seed default stages if empty
        await cls.seed_default_stages(db)
        await db.commit()
