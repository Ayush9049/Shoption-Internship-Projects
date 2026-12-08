import logging
from typing import Optional, List, Dict, Any, Tuple
from datetime import datetime, timedelta
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.autodialer.models import (
    LeadStage,
    Lead,
    StageTriggerEvent,
    StageBehavior,
    LeadStatus,
    Campaign,
    CampaignField,
)
from app.modules.tenant_users.models import User, UserRole
from app.modules.crm_stages.repository import LeadStageRepository
from app.modules.crm_stages.schemas import (
    LeadStageCreate,
    LeadStageUpdate,
    LeadStageResponse,
    StageTriggerInfo,
    LeadStageTransitionResponse,
    DynamicLeadKanbanResponse,
    KanbanColumn,
    KanbanLeadItem,
    LeadTagResponse,
    LeadRemarkResponse,
    TimelineItem,
    LeadTimelineResponse,
    LeadView,
    LeadStageBrief,
    LeadTagBrief,
)
from app.modules.master_settings.service import MasterSettingsService
from app.shared.exceptions import NotFoundError, BadRequestError, ForbiddenError, UnprocessableEntityError
from app.core.datetime_utils import now_ist

logger = logging.getLogger("leadlens.crm_stages")

# Triggers catalog metadata
TRIGGER_METADATA: List[Dict[str, Any]] = [
    {
        "trigger_event": StageTriggerEvent.LEAD_UPLOADED,
        "category": "LIFECYCLE",
        "display_name": "New Lead Ingested",
        "description": "Default landing bucket when leads are created or uploaded via CSV / API",
    },
    {
        "trigger_event": StageTriggerEvent.LEAD_ASSIGNED,
        "category": "LIFECYCLE",
        "display_name": "Lead Assigned",
        "description": "When a lead is assigned or distributed to a sales representative",
    },
    {
        "trigger_event": StageTriggerEvent.LEAD_UNASSIGNED,
        "category": "LIFECYCLE",
        "display_name": "Lead Unassigned",
        "description": "When a lead is returned to the unassigned general pool",
    },
    {
        "trigger_event": StageTriggerEvent.CAMPAIGN_QUEUED,
        "category": "AUTODIALER",
        "display_name": "Queued in Campaign",
        "description": "When lead enters an active autodialer campaign queue",
    },
    {
        "trigger_event": StageTriggerEvent.CALL_DIALING,
        "category": "AUTODIALER",
        "display_name": "Call Dialing Started",
        "description": "When autodialer checks out the lead and mobile initiates dialing",
    },
    {
        "trigger_event": StageTriggerEvent.CALL_CONNECTED,
        "category": "TELEPHONY",
        "display_name": "Call Completed / Connected",
        "description": "When phone call connects and conversation occurs (duration > 0s)",
    },
    {
        "trigger_event": StageTriggerEvent.CALL_BUSY,
        "category": "TELEPHONY",
        "display_name": "Line Busy",
        "description": "When mobile SIM/carrier receives busy signal",
    },
    {
        "trigger_event": StageTriggerEvent.CALL_NO_ANSWER,
        "category": "TELEPHONY",
        "display_name": "Ringing No Answer",
        "description": "When phone rang until timeout without being answered",
    },
    {
        "trigger_event": StageTriggerEvent.CALL_UNREACHABLE,
        "category": "TELEPHONY",
        "display_name": "Switched Off / Unreachable",
        "description": "When SIM/telecom reports phone switched off or out of network",
    },
    {
        "trigger_event": StageTriggerEvent.CALL_REJECTED,
        "category": "TELEPHONY",
        "display_name": "Call Declined / Rejected",
        "description": "When customer actively declined or rejected the call",
    },
    {
        "trigger_event": StageTriggerEvent.CALL_INVALID_NUMBER,
        "category": "TELEPHONY",
        "display_name": "Invalid / Disconnected Number",
        "description": "When telecom reports invalid number or service disconnected",
    },
    {
        "trigger_event": StageTriggerEvent.DISP_INTERESTED,
        "category": "DISPOSITION",
        "display_name": "Interested / Qualified Lead",
        "description": "When telecaller logs disposition as Interested",
    },
    {
        "trigger_event": StageTriggerEvent.DISP_NOT_INTERESTED,
        "category": "DISPOSITION",
        "display_name": "Not Interested",
        "description": "Customer stated they are not interested in product/service",
    },
    {
        "trigger_event": StageTriggerEvent.DISP_CALLBACK,
        "category": "DISPOSITION",
        "display_name": "Callback Requested",
        "description": "Customer requested a future callback at scheduled date/time",
    },
    {
        "trigger_event": StageTriggerEvent.DISP_WRONG_NUMBER,
        "category": "DISPOSITION",
        "display_name": "Wrong Person / Number",
        "description": "Call reached an unintended person or wrong party",
    },
    {
        "trigger_event": StageTriggerEvent.DISP_DND,
        "category": "DISPOSITION",
        "display_name": "Do Not Disturb / Blacklist",
        "description": "Customer demanded to be placed on permanent DND list",
    },
    {
        "trigger_event": StageTriggerEvent.MAX_RETRIES_EXCEEDED,
        "category": "AUTODIALER",
        "display_name": "Max Retries Exhausted",
        "description": "System exhausted maximum retry attempts without connection",
    },
    {
        "trigger_event": StageTriggerEvent.NONE,
        "category": "MANUAL",
        "display_name": "Manual Only (No Automation)",
        "description": "Stage transitions happen solely via agent manual selection or drag-and-drop",
    },
]


class LeadStageService:

    @staticmethod
    def get_available_triggers() -> List[StageTriggerInfo]:
        """Returns the full catalog of available trigger events with metadata."""
        return [
            StageTriggerInfo(
                trigger_event=t["trigger_event"],
                category=t["category"],
                display_name=t["display_name"],
                description=t["description"],
            )
            for t in TRIGGER_METADATA
        ]

    @staticmethod
    async def get_stages(db: AsyncSession, active_only: bool = False) -> List[LeadStageResponse]:
        """Fetch all configured stages with current lead counts."""
        raw_stages = await LeadStageRepository.get_all_stages(db, with_lead_counts=True, active_only=active_only)
        return [LeadStageResponse(**s) for s in raw_stages]

    @staticmethod
    async def get_active_stages(db: AsyncSession) -> List[LeadStageResponse]:
        """Fetch active stages only for agent dropdowns."""
        return await LeadStageService.get_stages(db, active_only=True)

    @staticmethod
    async def get_stage(db: AsyncSession, stage_id: int) -> LeadStageResponse:
        stage = await LeadStageRepository.get_stage_by_id(db, stage_id)
        if not stage:
            raise NotFoundError(f"Lead stage with ID {stage_id} not found.")
        count_stmt = select(func.count(Lead.id)).where(Lead.stage_id == stage.id)
        count = (await db.execute(count_stmt)).scalar() or 0
        return LeadStageResponse(
            id=stage.id,
            name=stage.name,
            slug=stage.slug,
            color_hex=stage.color_hex,
            color=stage.color_hex,
            order_index=stage.order_index,
            sort_order=getattr(stage, "sort_order", stage.order_index),
            behavior=getattr(stage, "behavior", "none") or "none",
            requires_remark=getattr(stage, "requires_remark", False) or False,
            is_active=getattr(stage, "is_active", True) if getattr(stage, "is_active", None) is not None else True,
            is_default=stage.is_default,
            trigger_event=StageTriggerEvent(stage.trigger_event),
            is_system=stage.is_system,
            created_by=getattr(stage, "created_by", None),
            lead_count=count,
            created_at=stage.created_at,
            updated_at=stage.updated_at,
        )

    @staticmethod
    async def create_stage(
        db: AsyncSession, payload: LeadStageCreate, user_id: Optional[int] = None
    ) -> LeadStageResponse:
        stage = await LeadStageRepository.create_stage(db, payload, user_id=user_id)
        await db.commit()
        await db.refresh(stage)
        return LeadStageResponse(
            id=stage.id,
            name=stage.name,
            slug=stage.slug,
            color_hex=stage.color_hex,
            color=stage.color_hex,
            order_index=stage.order_index,
            sort_order=stage.sort_order,
            behavior=getattr(stage, "behavior", "none") or "none",
            requires_remark=getattr(stage, "requires_remark", False) or False,
            is_active=getattr(stage, "is_active", True),
            is_default=stage.is_default,
            trigger_event=StageTriggerEvent(stage.trigger_event),
            is_system=stage.is_system,
            created_by=stage.created_by,
            lead_count=0,
            created_at=stage.created_at,
            updated_at=stage.updated_at,
        )

    @staticmethod
    async def update_stage(
        db: AsyncSession, stage_id: int, payload: LeadStageUpdate
    ) -> LeadStageResponse:
        stage = await LeadStageRepository.get_stage_by_id(db, stage_id)
        if not stage:
            raise NotFoundError(f"Lead stage with ID {stage_id} not found.")

        updates = payload.model_dump(exclude_unset=True)
        updated = await LeadStageRepository.update_stage(db, stage, updates)
        await db.commit()
        await db.refresh(updated)

        count_stmt = select(func.count(Lead.id)).where(Lead.stage_id == updated.id)
        count = (await db.execute(count_stmt)).scalar() or 0

        return LeadStageResponse(
            id=updated.id,
            name=updated.name,
            slug=updated.slug,
            color_hex=updated.color_hex,
            color=updated.color_hex,
            order_index=updated.order_index,
            sort_order=updated.sort_order,
            behavior=getattr(updated, "behavior", "none") or "none",
            requires_remark=getattr(updated, "requires_remark", False) or False,
            is_active=getattr(updated, "is_active", True),
            is_default=updated.is_default,
            trigger_event=StageTriggerEvent(updated.trigger_event),
            is_system=updated.is_system,
            created_by=updated.created_by,
            lead_count=count,
            created_at=updated.created_at,
            updated_at=updated.updated_at,
        )

    @staticmethod
    async def delete_stage(
        db: AsyncSession, stage_id: int, fallback_stage_id: Optional[int] = None
    ) -> bool:
        stage = await LeadStageRepository.get_stage_by_id(db, stage_id)
        if not stage:
            raise NotFoundError(f"Lead stage with ID {stage_id} not found.")

        if fallback_stage_id:
            fb = await LeadStageRepository.get_stage_by_id(db, fallback_stage_id)
            if not fb:
                raise NotFoundError(f"Fallback stage ID {fallback_stage_id} not found.")

        await LeadStageRepository.delete_stage(db, stage, fallback_stage_id)
        await db.commit()
        return True

    @staticmethod
    async def load_standard_set(db: AsyncSession, user_id: Optional[int] = None) -> List[LeadStageResponse]:
        stages = await LeadStageRepository.load_standard_set(db, user_id=user_id)
        await db.commit()
        raw = await LeadStageRepository.get_all_stages(db, with_lead_counts=True)
        return [LeadStageResponse(**s) for s in raw]

    @staticmethod
    async def reorder_stages(db: AsyncSession, items: List[Dict[str, int]]) -> List[LeadStageResponse]:
        raw = await LeadStageRepository.reorder_stages(db, items)
        await db.commit()
        return [LeadStageResponse(**s) for s in raw]

    @staticmethod
    async def transition_lead(
        db: AsyncSession,
        lead_id: int,
        target_stage_id: int,
        notes: Optional[str] = None,
        remark: Optional[str] = None,
        callback_at: Optional[datetime] = None,
        actor_user: Optional[User] = None,
    ) -> LeadStageTransitionResponse:
        """Move a lead to a new stage with behavior bridge, validation, and history logging."""
        lead = await db.scalar(select(Lead).where(Lead.id == lead_id))
        if not lead:
            raise NotFoundError(f"Lead with ID {lead_id} not found.", code="LEAD_NOT_FOUND")

        target_stage = await LeadStageRepository.get_stage_by_id(db, target_stage_id)
        if not target_stage:
            raise NotFoundError(f"Destination stage with ID {target_stage_id} not found.", code="STAGE_NOT_FOUND")

        if not target_stage.is_active:
            raise BadRequestError(f"Stage '{target_stage.name}' is inactive and cannot accept leads.", code="STAGE_INACTIVE")

        # Permission check: If actor is employee, ensure lead is assigned to them
        if actor_user and actor_user.role == UserRole.EMPLOYEE:
            if lead.assigned_user_id != actor_user.id:
                raise ForbiddenError("You cannot move a lead assigned to another representative.", code="FORBIDDEN")

        effective_remark = (remark or notes or "").strip()

        # Check requires_remark rule
        if target_stage.requires_remark and not effective_remark:
            raise UnprocessableEntityError(
                f"A remark is required when moving lead to '{target_stage.name}'.",
                code="REMARK_REQUIRED",
            )

        now = now_ist()
        stage_behavior = getattr(target_stage, "behavior", "none") or "none"

        # Behavior Bridge
        if stage_behavior == StageBehavior.FOLLOWUP.value:
            if not callback_at:
                raise UnprocessableEntityError(
                    "A valid callback_at datetime is required when selecting Follow Up stage.",
                    code="CALLBACK_REQUIRED",
                )
            # Ensure callback_at is timezone-aware or treat as IST
            from app.core.datetime_utils import to_ist
            cb_ist = to_ist(callback_at)
            min_allowed = now + timedelta(minutes=5)
            max_allowed = now + timedelta(days=30)
            if cb_ist < min_allowed or cb_ist > max_allowed:
                raise UnprocessableEntityError(
                    "Callback time must be between 5 minutes and 30 days from now.",
                    code="CALLBACK_OUT_OF_RANGE",
                )
            lead.retry_after = cb_ist
            lead.status = LeadStatus.RETRY_PENDING.value
            lead.dialer_blocked = False

        elif stage_behavior == StageBehavior.STOP_DIALING.value:
            lead.dialer_blocked = True
            lead.status = LeadStatus.CALL_DONE.value

        elif stage_behavior == StageBehavior.DO_NOT_CALL.value:
            lead.dnc_flagged = True
            lead.dialer_blocked = True
            lead.status = LeadStatus.CALL_DONE.value

        elif stage_behavior == StageBehavior.NONE.value:
            if not lead.dnc_flagged:
                lead.dialer_blocked = False

        prev_stage_id = lead.stage_id
        lead.stage_id = target_stage.id
        lead.stage_changed_at = now
        lead.stage_changed_by = actor_user.id if actor_user else None
        lead.updated_at = now

        # Record stage history
        await LeadStageRepository.record_stage_history(
            db=db,
            lead_id=lead.id,
            from_stage_id=prev_stage_id,
            to_stage_id=target_stage.id,
            changed_by=actor_user.id if actor_user else None,
            remark=effective_remark or None,
            callback_at=callback_at if stage_behavior == StageBehavior.FOLLOWUP.value else None,
        )

        # Record separate remark entry if remark was provided
        if effective_remark:
            await LeadStageRepository.add_remark(
                db=db,
                lead_id=lead.id,
                remark=effective_remark,
                user_id=actor_user.id if actor_user else None,
            )

        if notes:
            lead.notes = f"{lead.notes or ''}\n[Stage Transition]: {notes}".strip()

        await db.commit()

        return LeadStageTransitionResponse(
            success=True,
            lead_id=lead.id,
            previous_stage_id=prev_stage_id,
            new_stage_id=target_stage.id,
            new_stage_name=target_stage.name,
            behavior=stage_behavior,
            callback_at=lead.retry_after if stage_behavior == StageBehavior.FOLLOWUP.value else None,
            message=f"Lead moved to '{target_stage.name}' successfully",
        )

    # ==========================================
    # TAG MANAGEMENT SERVICE
    # ==========================================

    @staticmethod
    async def get_tags(db: AsyncSession, include_archived: bool = False) -> List[LeadTagResponse]:
        raw = await LeadStageRepository.get_all_tags(db, include_archived=include_archived)
        return [LeadTagResponse(**t) for t in raw]

    @staticmethod
    async def create_tag(
        db: AsyncSession, name: str, color: str = "#64748B", user: Optional[User] = None
    ) -> LeadTagResponse:
        tag = await LeadStageRepository.create_tag(db, name, color, user_id=user.id if user else None)
        await db.commit()
        await db.refresh(tag)
        return LeadTagResponse(
            id=tag.id,
            name=tag.name,
            color=tag.color,
            is_archived=tag.is_archived,
            created_by=tag.created_by,
            created_at=tag.created_at,
            lead_count=0,
        )

    @staticmethod
    async def attach_tags_to_lead(
        db: AsyncSession,
        lead_id: int,
        tag_names: List[str],
        tag_ids: List[int],
        user: User,
    ) -> List[LeadTagBrief]:
        lead = await db.scalar(select(Lead).where(Lead.id == lead_id))
        if not lead:
            raise NotFoundError(f"Lead with ID {lead_id} not found.", code="LEAD_NOT_FOUND")

        # Check access for employee
        if user.role == UserRole.EMPLOYEE and lead.assigned_user_id != user.id:
            raise ForbiddenError("You cannot modify tags for a lead assigned to another representative.", code="FORBIDDEN")

        resolved_tag_ids = list(tag_ids or [])

        # Process tag names
        clean_names = [n.strip() for n in (tag_names or []) if n.strip()]
        if clean_names:
            # Check master setting if non-admin is creating tags
            allow_creation = True
            if user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
                effective = await MasterSettingsService.get_effective_user_settings(db, user.id)
                allow_creation = effective.get("settings", {}).get("allow_user_created_tags", {}).get("value", True)

            for name in clean_names:
                existing = await LeadStageRepository.get_tag_by_name(db, name)
                if existing:
                    resolved_tag_ids.append(existing.id)
                else:
                    if not allow_creation:
                        raise ForbiddenError(
                            "Creating new tags is not allowed for your role or organization.",
                            code="TAG_CREATION_NOT_ALLOWED",
                        )
                    new_tag = await LeadStageRepository.create_tag(db, name, user_id=user.id)
                    resolved_tag_ids.append(new_tag.id)

        if resolved_tag_ids:
            await LeadStageRepository.attach_tags_to_lead(
                db=db, lead_id=lead_id, tag_ids=list(set(resolved_tag_ids)), user_id=user.id
            )
            await db.commit()

        lead_tags = await LeadStageRepository.get_lead_tags(db, lead_id)
        return [LeadTagBrief(id=t.id, name=t.name, color=t.color) for t in lead_tags]

    @staticmethod
    async def detach_tag_from_lead(db: AsyncSession, lead_id: int, tag_id: int, user: User) -> bool:
        lead = await db.scalar(select(Lead).where(Lead.id == lead_id))
        if not lead:
            raise NotFoundError(f"Lead with ID {lead_id} not found.", code="LEAD_NOT_FOUND")

        if user.role == UserRole.EMPLOYEE and lead.assigned_user_id != user.id:
            raise ForbiddenError("You cannot modify tags for a lead assigned to another representative.", code="FORBIDDEN")

        res = await LeadStageRepository.detach_tag_from_lead(db, lead_id, tag_id)
        await db.commit()
        return res

    @staticmethod
    async def merge_tags(db: AsyncSession, source_tag_id: int, target_tag_id: int) -> None:
        source = await LeadStageRepository.get_tag_by_id(db, source_tag_id)
        target = await LeadStageRepository.get_tag_by_id(db, target_tag_id)
        if not source:
            raise NotFoundError(f"Source tag ID {source_tag_id} not found.", code="TAG_NOT_FOUND")
        if not target:
            raise NotFoundError(f"Target tag ID {target_tag_id} not found.", code="TAG_NOT_FOUND")
        await LeadStageRepository.merge_tags(db, source_tag_id, target_tag_id)
        await db.commit()

    @staticmethod
    async def archive_tag(db: AsyncSession, tag_id: int, is_archived: bool = True) -> LeadTagResponse:
        tag = await LeadStageRepository.archive_tag(db, tag_id, is_archived)
        await db.commit()
        return LeadTagResponse(
            id=tag.id,
            name=tag.name,
            color=tag.color,
            is_archived=tag.is_archived,
            created_by=tag.created_by,
            created_at=tag.created_at,
            lead_count=0,
        )

    # ==========================================
    # REMARKS & TIMELINE SERVICE
    # ==========================================

    @staticmethod
    async def add_remark(db: AsyncSession, lead_id: int, remark: str, user: User) -> LeadRemarkResponse:
        lead = await db.scalar(select(Lead).where(Lead.id == lead_id))
        if not lead:
            raise NotFoundError(f"Lead with ID {lead_id} not found.", code="LEAD_NOT_FOUND")

        if user.role == UserRole.EMPLOYEE and lead.assigned_user_id != user.id:
            raise ForbiddenError("You cannot add remarks for a lead assigned to another representative.", code="FORBIDDEN")

        rm = await LeadStageRepository.add_remark(db, lead_id, remark, user_id=user.id)
        await db.commit()
        await db.refresh(rm)
        return LeadRemarkResponse(
            id=rm.id,
            lead_id=rm.lead_id,
            user_id=rm.user_id,
            user_name=user.full_name,
            remark=rm.remark,
            created_at=rm.created_at,
        )

    @staticmethod
    async def get_lead_remarks(db: AsyncSession, lead_id: int, limit: int = 100) -> List[LeadRemarkResponse]:
        lead = await db.scalar(select(Lead).where(Lead.id == lead_id))
        if not lead:
            raise NotFoundError(f"Lead with ID {lead_id} not found.", code="LEAD_NOT_FOUND")
        raw = await LeadStageRepository.get_remarks_for_lead(db, lead_id, limit=limit)
        return [
            LeadRemarkResponse(
                id=rm.id,
                lead_id=rm.lead_id,
                user_id=rm.user_id,
                user_name=u_name,
                remark=rm.remark,
                created_at=rm.created_at,
            )
            for rm, u_name in raw
        ]

    @staticmethod
    async def get_lead_timeline(db: AsyncSession, lead_id: int) -> LeadTimelineResponse:
        lead = await db.scalar(select(Lead).where(Lead.id == lead_id))
        if not lead:
            raise NotFoundError(f"Lead with ID {lead_id} not found.", code="LEAD_NOT_FOUND")
        items = await LeadStageRepository.get_lead_timeline(db, lead_id)
        return LeadTimelineResponse(
            success=True,
            lead_id=lead_id,
            timeline=[
                TimelineItem(
                    id=it["id"],
                    event_type=it["event_type"],
                    timestamp=it["timestamp"],
                    actor_id=it["actor_id"],
                    actor_name=it["actor_name"],
                    details=it["details"],
                )
                for it in items
            ],
        )

    # ==========================================
    # UNIFIED LEAD VIEW SERIALIZER
    # ==========================================

    @staticmethod
    async def get_unified_lead_view(db: AsyncSession, lead_id: int, is_agent: bool = False) -> LeadView:
        """Single source of truth for Lead representation across Agent and Admin views."""
        stmt = (
            select(Lead, Campaign.name.label("campaign_name"), User.full_name.label("assigned_user_name"))
            .outerjoin(Campaign, Lead.campaign_id == Campaign.id)
            .outerjoin(User, Lead.assigned_user_id == User.id)
            .where(Lead.id == lead_id)
        )
        res = await db.execute(stmt)
        row = res.first()
        if not row:
            raise NotFoundError(f"Lead with ID {lead_id} not found.", code="LEAD_NOT_FOUND")
        lead, campaign_name, assigned_user_name = row

        stage_obj = None
        if lead.stage_id:
            stage_model = await LeadStageRepository.get_stage_by_id(db, lead.stage_id)
            if stage_model:
                stage_obj = LeadStageBrief(
                    id=stage_model.id,
                    name=stage_model.name,
                    color=stage_model.color_hex,
                    behavior=getattr(stage_model, "behavior", "none") or "none",
                    order_index=stage_model.order_index,
                    sort_order=getattr(stage_model, "sort_order", stage_model.order_index),
                )

        # Tags
        tags = await LeadStageRepository.get_lead_tags(db, lead.id)
        tag_briefs = [LeadTagBrief(id=t.id, name=t.name, color=t.color) for t in tags]

        # Remarks count
        remarks_count = await LeadStageRepository.count_remarks_for_lead(db, lead.id)

        # Custom data masking for agent
        custom_data = lead.custom_data or {}
        if is_agent and lead.campaign_id:
            fields_stmt = select(CampaignField).where(CampaignField.campaign_id == lead.campaign_id)
            fields = (await db.execute(fields_stmt)).scalars().all()
            if fields:
                allowed_keys = {f.field_key for f in fields if f.is_visible_to_agent}
                custom_data = {k: v for k, v in custom_data.items() if k in allowed_keys}

        return LeadView(
            id=lead.id,
            first_name=lead.first_name,
            last_name=lead.last_name,
            phone=lead.phone,
            email=lead.email,
            city=lead.city,
            status=lead.status,
            stage_id=lead.stage_id,
            stage=stage_obj,
            stage_changed_at=lead.stage_changed_at,
            stage_changed_by=lead.stage_changed_by,
            assigned_user_id=lead.assigned_user_id,
            assigned_user_name=assigned_user_name,
            campaign_id=lead.campaign_id,
            campaign_name=campaign_name,
            tags=tag_briefs,
            remarks_count=remarks_count,
            attempt_count=lead.attempt_count,
            last_called_at=lead.last_called_at,
            last_call_outcome=lead.last_call_outcome,
            disposition=lead.disposition,
            retry_after=lead.retry_after,
            dialer_blocked=getattr(lead, "dialer_blocked", False) or False,
            dnc_flagged=lead.dnc_flagged,
            custom_data=custom_data,
            created_at=lead.created_at,
            updated_at=lead.updated_at,
        )

    # ==========================================
    # KANBAN BOARD
    # ==========================================

    @staticmethod
    async def get_dynamic_kanban(
        db: AsyncSession,
        campaign_id: Optional[int] = None,
        current_user: Optional[User] = None,
        limit_per_stage: int = 50,
    ) -> DynamicLeadKanbanResponse:
        raw_stages = await LeadStageRepository.get_all_stages(db, with_lead_counts=False, active_only=True)
        columns: List[KanbanColumn] = []
        total_leads_overall = 0

        for s in raw_stages:
            stage_id = s["id"]
            filters = [Lead.stage_id == stage_id]
            if campaign_id:
                filters.append(Lead.campaign_id == campaign_id)

            if current_user and current_user.role == UserRole.EMPLOYEE:
                filters.append(Lead.assigned_user_id == current_user.id)

            col_count_stmt = select(func.count(Lead.id)).where(and_(*filters))
            col_count = (await db.execute(col_count_stmt)).scalar() or 0
            total_leads_overall += col_count

            leads_stmt = (
                select(Lead)
                .where(and_(*filters))
                .order_by(Lead.updated_at.desc())
                .limit(limit_per_stage)
            )
            leads_res = await db.execute(leads_stmt)
            leads = leads_res.scalars().all()

            lead_items = [
                KanbanLeadItem(
                    id=l.id,
                    campaign_id=l.campaign_id,
                    first_name=l.first_name,
                    last_name=l.last_name,
                    phone=l.phone,
                    email=l.email,
                    status=l.status,
                    stage_id=l.stage_id,
                    assigned_user_id=l.assigned_user_id,
                    attempt_count=l.attempt_count,
                    last_called_at=l.last_called_at,
                    last_call_outcome=l.last_call_outcome,
                    disposition=l.disposition,
                )
                for l in leads
            ]

            stage_resp = LeadStageResponse(
                id=s["id"],
                name=s["name"],
                slug=s["slug"],
                color_hex=s["color_hex"],
                color=s["color_hex"],
                order_index=s["order_index"],
                sort_order=s["sort_order"],
                behavior=s["behavior"],
                requires_remark=s["requires_remark"],
                is_active=s["is_active"],
                is_default=s["is_default"],
                trigger_event=StageTriggerEvent(s["trigger_event"]),
                is_system=s["is_system"],
                created_by=s["created_by"],
                lead_count=col_count,
                created_at=s["created_at"],
                updated_at=s["updated_at"],
            )

            columns.append(
                KanbanColumn(stage=stage_resp, leads=lead_items, total_leads=col_count)
            )

        return DynamicLeadKanbanResponse(
            success=True, columns=columns, total_leads=total_leads_overall
        )

    @staticmethod
    async def resolve_and_apply_trigger(
        db: AsyncSession, lead: Lead, trigger_event: StageTriggerEvent
    ) -> Optional[LeadStage]:
        """Automated Engine Hook: Resolves stage mapped to trigger_event and moves the lead to it."""
        stage = await LeadStageRepository.get_stage_by_trigger(db, trigger_event)
        if stage:
            lead.stage_id = stage.id
            lead.stage_changed_at = now_ist()
            return stage
        return None
