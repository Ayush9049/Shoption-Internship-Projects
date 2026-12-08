import secrets
from datetime import datetime, timedelta, timezone, date, time
from typing import Optional, List, Dict, Any, Tuple, Set
from sqlalchemy import (
    select,
    update,
    delete,
    func,
    and_,
    or_,
    case,
    text,
)
from sqlalchemy.orm import joinedload
from app.core.database import TenantBase
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.datetime_utils import now_ist, APP_TZ
from app.core.database import TenantBase
from app.modules.autodialer.models import (
    AutodialerMasterSettings,
    AutodialerUserPermission,
    Campaign,
    CampaignAgent,
    AgentGroup,
    AgentGroupMember,
    CampaignField,
    CampaignFieldTemplate,
    Lead,
    LeadReservation,
    LeadStage,
    StageTriggerEvent,
    DialerSession,
    DialerSessionEvent,
    DialerCallLog,
    CampaignStatus,
    resolve_campaign_status,
    LeadStatus,
    SessionStatus,
    CallCategory,
    LeadTagLink,
    PauseReason,
)
from app.modules.tenant_users.models import User, TenantUserStatus


_ensured_pause_reasons_dbs: Set[str] = set()

DEFAULT_SYSTEM_PAUSE_REASONS = [
    {
        "name": "Lunch Break",
        "slug": "lunch-break",
        "description": "Standard lunch hour pause",
        "color_hex": "#3B82F6",
        "icon": "utensils",
        "order_index": 1,
        "is_active": True,
        "requires_notes": False,
        "max_duration_minutes": 60,
        "is_system": True,
    },
    {
        "name": "Tea Break",
        "slug": "tea-break",
        "description": "Short morning or afternoon beverage break",
        "color_hex": "#F59E0B",
        "icon": "coffee",
        "order_index": 2,
        "is_active": True,
        "requires_notes": False,
        "max_duration_minutes": 15,
        "is_system": True,
    },
    {
        "name": "Meeting",
        "slug": "meeting",
        "description": "Team huddle, client sync, or one-on-one session",
        "color_hex": "#8B5CF6",
        "icon": "users",
        "order_index": 3,
        "is_active": True,
        "requires_notes": False,
        "max_duration_minutes": 60,
        "is_system": True,
    },
    {
        "name": "Phone or Network Problem",
        "slug": "phone-or-network-problem",
        "description": "Telephony, SIM card, Wi-Fi or technical connectivity disruption",
        "color_hex": "#EF4444",
        "icon": "wifi-off",
        "order_index": 4,
        "is_active": True,
        "requires_notes": False,
        "max_duration_minutes": 30,
        "is_system": True,
    },
    {
        "name": "Personal",
        "slug": "personal",
        "description": "Brief personal interruption or emergency",
        "color_hex": "#10B981",
        "icon": "user",
        "order_index": 5,
        "is_active": True,
        "requires_notes": False,
        "max_duration_minutes": 30,
        "is_system": True,
    },
    {
        "name": "Other",
        "slug": "other",
        "description": "Ad-hoc pause reason requiring mandatory explanation notes",
        "color_hex": "#6B7280",
        "icon": "more-horizontal",
        "order_index": 6,
        "is_active": True,
        "requires_notes": True,
        "max_duration_minutes": None,
        "is_system": True,
    },
]

class AutodialerRepository:
    """
    Dedicated Data Access Layer for the LeadLens Autodialer Module.
    Enforces concurrency isolation, multi-tenant row locking, and atomic transactions.
    """

    # ==========================================
    # MASTER SETTINGS & PERMISSIONS
    # ==========================================

    @staticmethod
    async def get_or_create_master_settings(db: AsyncSession) -> AutodialerMasterSettings:
        try:
            stmt = select(AutodialerMasterSettings).order_by(AutodialerMasterSettings.id.asc()).limit(1)
            res = await db.execute(stmt)
            settings = res.scalar_one_or_none()
            if not settings:
                settings = AutodialerMasterSettings(
                    calling_hours_start="10:00",
                    calling_hours_end="19:00",
                    call_gap_seconds=30,
                    max_retries=3,
                    retry_gap_minutes=60,
                    session_duration_minutes=120,
                    auto_advance_enabled=True,
                    timezone="Asia/Kolkata",
                )
                db.add(settings)
                await db.flush()
            return settings
        except Exception:
            try:
                await db.rollback()
            except Exception:
                pass
            raise

    @staticmethod
    async def update_master_settings(
        db: AsyncSession, updates: Dict[str, Any]
    ) -> AutodialerMasterSettings:
        settings = await AutodialerRepository.get_or_create_master_settings(db)
        for k, v in updates.items():
            if v is not None and hasattr(settings, k):
                setattr(settings, k, v)
        settings.updated_at = now_ist()
        await db.flush()
        return settings

    @staticmethod
    async def get_user_permissions(db: AsyncSession, user_id: int) -> AutodialerUserPermission:
        stmt = select(AutodialerUserPermission).where(AutodialerUserPermission.user_id == user_id)
        res = await db.execute(stmt)
        perm = res.scalar_one_or_none()
        if not perm:
            # Safe default: all actions permitted
            perm = AutodialerUserPermission(
                user_id=user_id,
                can_start=True,
                can_pause=True,
                can_resume=True,
                can_stop=True,
            )
            db.add(perm)
            await db.flush()
        return perm

    @staticmethod
    async def upsert_user_permissions(
        db: AsyncSession,
        user_id: int,
        updates: Dict[str, Any],
        updated_by_id: int,
    ) -> AutodialerUserPermission:
        perm = await AutodialerRepository.get_user_permissions(db, user_id)
        for k, v in updates.items():
            if v is not None and hasattr(perm, k):
                setattr(perm, k, v)
        perm.updated_by = updated_by_id
        perm.updated_at = now_ist()
        await db.flush()
        return perm

    # ==========================================
    # CAMPAIGN OPERATIONS
    # ==========================================

    @staticmethod
    async def create_campaign(
        db: AsyncSession,
        name: str,
        description: Optional[str],
        start_date: date,
        end_date: date,
        calling_hours_start: Optional[str],
        calling_hours_end: Optional[str],
        call_gap_seconds: Optional[int],
        assigned_to_all: bool,
        created_by: int,
        auto_dial_delay_seconds: int = 5,
        wrap_up_timeout_seconds: int = 30,
        allow_manual_skip: bool = True,
        group_id: Optional[int] = None,
        campaign_type: str = "autodialer",
        send_whatsapp_templates: bool = False,
        whatsapp_template_name: Optional[str] = None,
        whatsapp_language_code: Optional[str] = None,
        whatsapp_header_media_url: Optional[str] = None,
        whatsapp_meta_account_id: Optional[str] = None,
        whatsapp_phone_number_id: Optional[str] = None,
        whatsapp_access_token: Optional[str] = None,
        whatsapp_waba_id: Optional[str] = None,
        whatsapp_api_version: Optional[str] = None,
        whatsapp_body_parameters: Optional[str] = None,
    ) -> Campaign:
        initial_status = resolve_campaign_status(
            status=None,
            start_date=start_date,
            end_date=end_date,
            calling_hours_start=calling_hours_start,
            calling_hours_end=calling_hours_end,
        )
        campaign = Campaign(
            name=name,
            description=description,
            campaign_type=campaign_type,
            status=initial_status,
            start_date=start_date,
            end_date=end_date,
            calling_hours_start=calling_hours_start,
            calling_hours_end=calling_hours_end,
            call_gap_seconds=call_gap_seconds,
            auto_dial_delay_seconds=auto_dial_delay_seconds,
            wrap_up_timeout_seconds=wrap_up_timeout_seconds,
            allow_manual_skip=allow_manual_skip,
            assigned_to_all=assigned_to_all,
            group_id=group_id,
            created_by=created_by,
            send_whatsapp_templates=send_whatsapp_templates,
            whatsapp_template_name=whatsapp_template_name,
            whatsapp_language_code=whatsapp_language_code,
            whatsapp_header_media_url=whatsapp_header_media_url,
            whatsapp_meta_account_id=whatsapp_meta_account_id,
            whatsapp_phone_number_id=whatsapp_phone_number_id,
            whatsapp_access_token=whatsapp_access_token,
            whatsapp_waba_id=whatsapp_waba_id,
            whatsapp_api_version=whatsapp_api_version,
            whatsapp_body_parameters=whatsapp_body_parameters,
        )
        db.add(campaign)
        await db.flush()
        return campaign

    @staticmethod
    async def get_campaign_by_id(db: AsyncSession, campaign_id: int) -> Optional[Campaign]:
        stmt = select(Campaign).options(joinedload(Campaign.agent_group)).where(Campaign.id == campaign_id)
        res = await db.execute(stmt)
        return res.unique().scalar_one_or_none()

    @staticmethod
    async def update_campaign(
        db: AsyncSession, campaign_id: int, updates: Dict[str, Any]
    ) -> Optional[Campaign]:
        campaign = await AutodialerRepository.get_campaign_by_id(db, campaign_id)
        if not campaign:
            return None
        for k, v in updates.items():
            if v is not None and hasattr(campaign, k):
                setattr(campaign, k, v)
        campaign.updated_at = now_ist()
        await db.flush()
        return campaign

    @staticmethod
    async def set_campaign_agents(
        db: AsyncSession, campaign_id: int, user_ids: List[int]
    ) -> None:
        # Delete existing mappings
        del_stmt = delete(CampaignAgent).where(CampaignAgent.campaign_id == campaign_id)
        await db.execute(del_stmt)
        # Re-add specified agents
        for uid in user_ids:
            db.add(CampaignAgent(campaign_id=campaign_id, user_id=uid, is_active=True))
        await db.flush()

    @staticmethod
    async def get_campaign_assigned_agent_ids(
        db: AsyncSession, campaign_id: int
    ) -> List[int]:
        stmt = select(CampaignAgent.user_id).where(
            CampaignAgent.campaign_id == campaign_id,
            CampaignAgent.is_active == True,
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())

    # ==========================================
    # AGENT GROUPS REPOSITORY METHODS
    # ==========================================

    _agent_group_tables_ensured: Set[str] = set()

    @staticmethod
    async def ensure_agent_group_tables_exist(db: AsyncSession) -> None:
        """Safely creates crm_agent_groups and crm_agent_group_members tables if they do not yet exist."""
        bind = db.bind
        if bind:
            url_str = str(bind.url)
            if url_str in AutodialerRepository._agent_group_tables_ensured:
                return
            async with bind.begin() as conn:
                await conn.run_sync(TenantBase.metadata.create_all)
                try:
                    if "sqlite" in url_str:
                        res = await conn.execute(text("PRAGMA table_info(crm_campaigns);"))
                        cols = [row[1] for row in res.fetchall()]
                        if "group_id" not in cols:
                            await conn.execute(text("ALTER TABLE crm_campaigns ADD COLUMN group_id INTEGER;"))
                    elif "postgres" in url_str:
                        await conn.execute(text("ALTER TABLE crm_campaigns ADD COLUMN IF NOT EXISTS group_id INTEGER;"))
                except Exception:
                    pass
            AutodialerRepository._agent_group_tables_ensured.add(url_str)

    @staticmethod
    async def create_agent_group(
        db: AsyncSession,
        name: str,
        description: Optional[str],
        created_by: int,
        user_ids: List[int],
    ) -> AgentGroup:
        group = AgentGroup(
            name=name.strip(),
            description=description.strip() if description else None,
            created_by=created_by,
            is_active=True,
        )
        db.add(group)
        await db.flush()

        for uid in set(user_ids):
            db.add(AgentGroupMember(group_id=group.id, user_id=uid))
        await db.flush()
        await db.refresh(group)
        return group

    @staticmethod
    async def get_agent_group_by_id(
        db: AsyncSession,
        group_id: int,
        include_members: bool = True,
    ) -> Optional[AgentGroup]:
        stmt = select(AgentGroup).where(AgentGroup.id == group_id)
        if include_members:
            stmt = stmt.options(
                joinedload(AgentGroup.members).joinedload(AgentGroupMember.user).joinedload(User.designation),
                joinedload(AgentGroup.creator),
            )
        res = await db.execute(stmt)
        return res.unique().scalar_one_or_none()

    @staticmethod
    async def list_agent_groups(
        db: AsyncSession,
        creator_user_ids: Optional[List[int]] = None,
        is_active: Optional[bool] = None,
    ) -> List[AgentGroup]:
        stmt = (
            select(AgentGroup)
            .options(
                joinedload(AgentGroup.members),
                joinedload(AgentGroup.creator),
            )
            .order_by(AgentGroup.created_at.desc())
        )
        if creator_user_ids is not None:
            stmt = stmt.where(AgentGroup.created_by.in_(creator_user_ids))
        if is_active is not None:
            stmt = stmt.where(AgentGroup.is_active == is_active)
        res = await db.execute(stmt)
        return list(res.unique().scalars().all())

    @staticmethod
    async def update_agent_group(
        db: AsyncSession,
        group_id: int,
        updates: Dict[str, Any],
        user_ids: Optional[List[int]] = None,
    ) -> Optional[AgentGroup]:
        group = await AutodialerRepository.get_agent_group_by_id(db, group_id, include_members=True)
        if not group:
            return None

        for k, v in updates.items():
            if hasattr(group, k):
                setattr(group, k, v)
        group.updated_at = now_ist()

        if user_ids is not None:
            await db.execute(delete(AgentGroupMember).where(AgentGroupMember.group_id == group_id))
            for uid in set(user_ids):
                db.add(AgentGroupMember(group_id=group_id, user_id=uid))

        await db.flush()
        await db.refresh(group)
        return group

    @staticmethod
    async def delete_agent_group(
        db: AsyncSession,
        group_id: int,
    ) -> bool:
        group = await AutodialerRepository.get_agent_group_by_id(db, group_id, include_members=False)
        if not group:
            return False
        await db.delete(group)
        await db.flush()
        return True

    @staticmethod
    async def get_group_member_user_ids(
        db: AsyncSession,
        group_id: int,
    ) -> List[int]:
        stmt = (
            select(AgentGroupMember.user_id)
            .join(User, AgentGroupMember.user_id == User.id)
            .where(
                AgentGroupMember.group_id == group_id,
                User.status == TenantUserStatus.ACTIVE,
            )
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())


    @staticmethod
    async def count_campaign_leads(db: AsyncSession, campaign_id: int) -> int:
        stmt = select(func.count(Lead.id)).where(Lead.campaign_id == campaign_id)
        res = await db.execute(stmt)
        return res.scalar() or 0

    @staticmethod
    async def soft_delete_campaign(
        db: AsyncSession, campaign_id: int, deleted_by_id: int, reason: str
    ) -> Optional[Campaign]:
        campaign = await AutodialerRepository.get_campaign_by_id(db, campaign_id)
        if not campaign:
            return None
        campaign.status = CampaignStatus.DELETED.value
        campaign.deleted_at = now_ist()
        campaign.deleted_by = deleted_by_id
        campaign.deletion_reason = reason
        campaign.updated_at = now_ist()
        await db.flush()
        return campaign

    @staticmethod
    async def get_all_campaigns(db: AsyncSession) -> List[Campaign]:
        stmt = (
            select(Campaign)
            .where(
                Campaign.status != CampaignStatus.DELETED.value,
                Campaign.deleted_at.is_(None),
            )
            .order_by(Campaign.id.desc())
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())

    # ==========================================
    # CAMPAIGN CUSTOM FIELDS & TEMPLATES
    # ==========================================

    @staticmethod
    async def get_campaign_fields(db: AsyncSession, campaign_id: int) -> List[CampaignField]:
        stmt = (
            select(CampaignField)
            .where(CampaignField.campaign_id == campaign_id)
            .order_by(CampaignField.display_order.asc(), CampaignField.id.asc())
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def get_campaign_agent_visible_field_keys(db: AsyncSession, campaign_id: int) -> Set[str]:
        stmt = select(CampaignField.field_key).where(
            CampaignField.campaign_id == campaign_id,
            CampaignField.is_visible_to_agent == True,
        )
        res = await db.execute(stmt)
        return set(res.scalars().all())

    @staticmethod
    async def get_campaigns_agent_visible_field_keys_map(
        db: AsyncSession, campaign_ids: Set[int]
    ) -> Dict[int, Set[str]]:
        if not campaign_ids:
            return {}
        stmt = select(CampaignField.campaign_id, CampaignField.field_key).where(
            CampaignField.campaign_id.in_(campaign_ids),
            CampaignField.is_visible_to_agent == True,
        )
        res = await db.execute(stmt)
        mapping: Dict[int, Set[str]] = {cid: set() for cid in campaign_ids}
        for cid, key in res.all():
            mapping.setdefault(cid, set()).add(key)
        return mapping

    @staticmethod
    async def set_campaign_fields(
        db: AsyncSession, campaign_id: int, fields_data: List[Dict[str, Any]]
    ) -> List[CampaignField]:
        # Delete existing fields
        del_stmt = delete(CampaignField).where(CampaignField.campaign_id == campaign_id)
        await db.execute(del_stmt)

        created: List[CampaignField] = []
        for idx, fd in enumerate(fields_data):
            raw_key = fd.get("field_key", "")
            clean_key = raw_key.strip().lower().replace(" ", "_").replace("-", "_")
            if not clean_key:
                clean_key = f"col_{idx + 1}"

            f_obj = CampaignField(
                campaign_id=campaign_id,
                field_key=clean_key,
                label=fd.get("label", clean_key).strip(),
                field_type=fd.get("field_type", "text"),
                is_required=bool(fd.get("is_required", False)),
                is_visible_to_agent=bool(fd.get("is_visible_to_agent", True)),
                display_order=fd.get("display_order", idx),
                options=fd.get("options"),
            )
            created.append(f_obj)
            db.add(f_obj)

        await db.flush()
        return created

    @staticmethod
    async def get_campaign_field_templates(db: AsyncSession) -> List[CampaignFieldTemplate]:
        stmt = select(CampaignFieldTemplate).order_by(CampaignFieldTemplate.name.asc())
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def get_template_by_id(db: AsyncSession, template_id: int) -> Optional[CampaignFieldTemplate]:
        stmt = select(CampaignFieldTemplate).where(CampaignFieldTemplate.id == template_id)
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def create_campaign_field_template(
        db: AsyncSession, name: str, category: Optional[str], schema_data: List[Dict[str, Any]]
    ) -> CampaignFieldTemplate:
        tmpl = CampaignFieldTemplate(
            name=name.strip(),
            category=category.strip() if category else None,
            fields_schema=schema_data,
        )
        db.add(tmpl)
        await db.flush()
        return tmpl

    @staticmethod
    async def get_past_campaigns_with_fields(
        db: AsyncSession, exclude_campaign_id: Optional[int] = None
    ) -> List[Campaign]:
        field_campaign_ids_stmt = select(CampaignField.campaign_id).distinct()
        field_camp_ids = (await db.execute(field_campaign_ids_stmt)).scalars().all()
        if not field_camp_ids:
            return []

        conds = [
            Campaign.id.in_(field_camp_ids),
            Campaign.status != CampaignStatus.DELETED.value,
            Campaign.deleted_at.is_(None),
        ]
        if exclude_campaign_id is not None:
            conds.append(Campaign.id != exclude_campaign_id)
        stmt = select(Campaign).where(and_(*conds)).order_by(Campaign.id.desc()).limit(20)
        res = await db.execute(stmt)
        return list(res.scalars().all())

    # ==========================================
    # LEAD MANAGEMENT & BATCH INSERTION
    # ==========================================

    @staticmethod
    async def insert_leads_batch(
        db: AsyncSession, leads: List[Dict[str, Any]]
    ) -> int:
        if not leads:
            return 0
        lead_objs = [Lead(**data) for data in leads]
        db.add_all(lead_objs)
        await db.flush()
        return len(lead_objs)

    @staticmethod
    async def get_existing_phone_numbers_in_campaign(
        db: AsyncSession, campaign_id: int
    ) -> set[str]:
        stmt = select(Lead.phone).where(Lead.campaign_id == campaign_id)
        res = await db.execute(stmt)
        return set(res.scalars().all())

    @staticmethod
    async def get_dnc_phone_numbers(db: AsyncSession) -> set[str]:
        stmt = select(Lead.phone).where(Lead.dnc_flagged == True)
        res = await db.execute(stmt)
        return set(res.scalars().all())

    # ==========================================
    # AGENT WORKSPACE QUERIES (KANBAN & LIST)
    # ==========================================

    @staticmethod
    async def get_agent_campaigns(
        db: AsyncSession, agent_id: int, campaign_type: Optional[str] = None
    ) -> List[Tuple[Campaign, int, int, int, int]]:
        """
        Returns list of (Campaign, total_leads, pending_leads, retry_pending, completed_leads)
        for any campaign where the agent has assigned leads.
        """
        stmt = (
            select(
                Campaign,
                func.count(Lead.id).label("total"),
                func.count(case((and_(Lead.status == LeadStatus.ASSIGNED.value, Lead.dnc_flagged == False, Lead.dialer_blocked == False), Lead.id))).label("pending"),
                func.count(case((and_(Lead.status == LeadStatus.RETRY_PENDING.value, Lead.dnc_flagged == False, Lead.dialer_blocked == False), Lead.id))).label("retry_pending"),
                func.count(case((Lead.status.in_([LeadStatus.CALL_DONE.value, LeadStatus.DISPOSED.value, LeadStatus.FAILED.value]), Lead.id))).label("completed"),
            )
            .join(Lead, Lead.campaign_id == Campaign.id)
            .where(Lead.assigned_user_id == agent_id)
        )
        if campaign_type and campaign_type.strip():
            stmt = stmt.where(Campaign.campaign_type == campaign_type.strip().lower())
        stmt = stmt.group_by(Campaign.id).order_by(Campaign.created_at.desc())
        res = await db.execute(stmt)
        return res.all()

    @staticmethod
    async def get_agent_leads_for_campaign(
        db: AsyncSession,
        agent_id: int,
        campaign_id: Optional[int] = None,
        campaign_type: Optional[str] = None,
        status_filter: Optional[str] = None,
        stage_id: Optional[str] = None,
        tag_id: Optional[int] = None,
        search: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[List[Lead], int, Dict[str, int]]:
        """
        Returns (leads, total_count, status_summary_dict).
        When campaign_id is None, queries across all non-deleted campaigns assigned to the agent.
        """
        base_conditions = [Lead.assigned_user_id == agent_id]
        if campaign_id is not None:
            base_conditions.append(Lead.campaign_id == campaign_id)
        else:
            base_conditions.extend([
                Campaign.deleted_at.is_(None),
                Campaign.status != CampaignStatus.DELETED.value,
            ])

        if campaign_type and campaign_type.strip():
            base_conditions.append(Campaign.campaign_type == campaign_type.strip().lower())

        # Summary count query
        summary_stmt = (
            select(Lead.status, func.count(Lead.id))
            .join(Campaign, Lead.campaign_id == Campaign.id)
            .where(and_(*base_conditions))
            .group_by(Lead.status)
        )
        summary_res = await db.execute(summary_stmt)
        summary = {row[0]: row[1] for row in summary_res.all()}

        # Item query
        query_conditions = list(base_conditions)
        if status_filter:
            query_conditions.append(Lead.status == status_filter)

        if stage_id and stage_id != "all":
            if stage_id == "none":
                query_conditions.append(Lead.stage_id.is_(None))
            else:
                try:
                    s_id = int(stage_id)
                    query_conditions.append(Lead.stage_id == s_id)
                except ValueError:
                    pass

        if tag_id is not None:
            query_conditions.append(
                Lead.id.in_(
                    select(LeadTagLink.lead_id).where(LeadTagLink.tag_id == tag_id)
                )
            )

        if search and search.strip():
            term = f"%{search.strip()}%"
            query_conditions.append(
                or_(
                    Lead.first_name.ilike(term),
                    Lead.last_name.ilike(term),
                    Lead.phone.ilike(term),
                    Lead.city.ilike(term),
                )
            )

        total_stmt = (
            select(func.count(Lead.id))
            .join(Campaign, Lead.campaign_id == Campaign.id)
            .where(and_(*query_conditions))
        )
        total_res = await db.execute(total_stmt)
        total_count = total_res.scalar() or 0

        items_stmt = (
            select(Lead)
            .join(Campaign, Lead.campaign_id == Campaign.id)
            .where(and_(*query_conditions))
            .order_by(Lead.created_at.asc())
            .offset(offset)
            .limit(limit)
        )
        items_res = await db.execute(items_stmt)
        leads = list(items_res.scalars().all())

        return leads, total_count, summary

    @staticmethod
    async def get_campaign_agents_with_stats(
        db: AsyncSession, campaign: Campaign
    ) -> List[Dict[str, Any]]:
        # 1. Resolve agent pool
        if campaign.assigned_to_all:
            user_stmt = select(User).where(User.status == TenantUserStatus.ACTIVE)
            user_res = await db.execute(user_stmt)
            users = list(user_res.scalars().all())
        else:
            assigned_ids = await AutodialerRepository.get_campaign_assigned_agent_ids(db, campaign.id)
            lead_agents_stmt = select(Lead.assigned_user_id).where(
                Lead.campaign_id == campaign.id, Lead.assigned_user_id.isnot(None)
            ).distinct()
            lead_agents_res = await db.execute(lead_agents_stmt)
            all_ids = set(assigned_ids).union(set(lead_agents_res.scalars().all()))
            if not all_ids:
                return []
            user_stmt = select(User).where(User.id.in_(all_ids))
            user_res = await db.execute(user_stmt)
            users = list(user_res.scalars().all())

        if not users:
            return []

        user_ids = [u.id for u in users]

        # 2. Query aggregate lead stats per user for this campaign
        stats_stmt = (
            select(
                Lead.assigned_user_id,
                func.count(Lead.id).label("total"),
                func.count(case((and_(Lead.status == LeadStatus.ASSIGNED.value, Lead.dnc_flagged == False, Lead.dialer_blocked == False), Lead.id))).label("pending"),
                func.count(case((and_(Lead.status == LeadStatus.RETRY_PENDING.value, Lead.dnc_flagged == False, Lead.dialer_blocked == False), Lead.id))).label("retry_pending"),
                func.count(case((Lead.status.in_([LeadStatus.CONNECTED.value, LeadStatus.CALL_DONE.value, LeadStatus.DISPOSED.value]), Lead.id))).label("connected"),
                func.count(case((Lead.status == LeadStatus.FAILED.value, Lead.id))).label("failed"),
            )
            .where(Lead.campaign_id == campaign.id, Lead.assigned_user_id.in_(user_ids))
            .group_by(Lead.assigned_user_id)
        )
        stats_res = await db.execute(stats_stmt)
        user_stats_map = {
            row[0]: {
                "total_assigned": row[1],
                "pending": row[2],
                "retry_pending": row[3],
                "connected": row[4],
                "failed": row[5],
                "completion_percentage": round(((row[4] + row[5]) / max(1, row[1])) * 100, 1),
            }
            for row in stats_res.all()
        }

        # 3. Query active/paused sessions for these users
        sess_stmt = select(DialerSession).where(
            DialerSession.campaign_id == campaign.id,
            DialerSession.user_id.in_(user_ids),
            DialerSession.status.in_([SessionStatus.READY.value, SessionStatus.RUNNING.value, SessionStatus.PAUSED.value]),
        )
        sess_res = await db.execute(sess_stmt)
        user_sess_map = {s.user_id: s for s in sess_res.scalars().all()}

        # 4. Query pending dispositions count per user for this campaign
        disp_stmt = (
            select(DialerCallLog.user_id, func.count(DialerCallLog.id))
            .join(DialerSession, DialerSession.id == DialerCallLog.session_id)
            .where(
                DialerSession.campaign_id == campaign.id,
                DialerCallLog.user_id.in_(user_ids),
                DialerCallLog.disposition_pending == True,
            )
            .group_by(DialerCallLog.user_id)
        )
        disp_res = await db.execute(disp_stmt)
        disp_map = {row[0]: row[1] for row in disp_res.all()}

        # 5. Query today's sessions for total paused seconds and latest heartbeat
        now = now_ist()
        today_start = datetime.combine(now.date(), datetime.min.time(), tzinfo=now.tzinfo)
        today_sess_stmt = (
            select(DialerSession)
            .where(
                DialerSession.campaign_id == campaign.id,
                DialerSession.user_id.in_(user_ids),
                DialerSession.started_at >= today_start,
            )
            .order_by(DialerSession.id.desc())
        )
        today_sess_res = await db.execute(today_sess_stmt)
        today_sessions = list(today_sess_res.scalars().all())

        user_today_paused: Dict[int, int] = {}
        user_latest_sess: Dict[int, DialerSession] = {}
        for s in today_sessions:
            if s.user_id not in user_latest_sess:
                user_latest_sess[s.user_id] = s
            user_today_paused[s.user_id] = user_today_paused.get(s.user_id, 0) + (s.total_paused_seconds or 0)

        results = []
        for u in users:
            stats = user_stats_map.get(u.id, {
                "total_assigned": 0,
                "pending": 0,
                "retry_pending": 0,
                "connected": 0,
                "failed": 0,
                "completion_percentage": 0.0,
            })
            sess = user_sess_map.get(u.id) or user_latest_sess.get(u.id)
            sess_dto = None
            if sess:
                sess_dto = {
                    "session_id": sess.id,
                    "status": sess.status,
                    "started_at": sess.started_at,
                }
            results.append({
                "user_id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "phone": u.phone,
                "role": u.role.value if hasattr(u.role, "value") else str(u.role),
                "designation": None,
                "leads_summary": stats,
                "current_session": sess_dto,
                "pending_dispositions": disp_map.get(u.id, 0),
                "session_status": sess.status if sess else None,
                "last_heartbeat_at": sess.last_heartbeat_at if sess else None,
                "paused_seconds": user_today_paused.get(u.id, 0),
            })
        return results


    @staticmethod
    async def get_admin_campaign_leads(
        db: AsyncSession,
        campaign_id: int,
        user_id: Optional[int] = None,
        status_filter: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
        allowed_user_ids: Optional[List[int]] = None,
        stage_id: Optional[int] = None,
        tag_id: Optional[int] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> Tuple[List[Tuple[Lead, Optional[str]]], int, Dict[str, int]]:
        base_conditions = [Lead.campaign_id == campaign_id]
        if user_id is not None:
            base_conditions.append(Lead.assigned_user_id == user_id)
        elif allowed_user_ids is not None:
            base_conditions.append(Lead.assigned_user_id.in_(allowed_user_ids))

        if stage_id is not None:
            base_conditions.append(Lead.stage_id == stage_id)

        if start_date:
            try:
                s_d = date.fromisoformat(str(start_date).strip()[:10])
                s_dt = datetime.combine(s_d, time.min).replace(tzinfo=APP_TZ)
                base_conditions.append(Lead.created_at >= s_dt)
            except Exception:
                pass

        if end_date:
            try:
                e_d = date.fromisoformat(str(end_date).strip()[:10])
                e_dt = datetime.combine(e_d, time.max).replace(tzinfo=APP_TZ)
                base_conditions.append(Lead.created_at <= e_dt)
            except Exception:
                pass

        # Summary query
        summary_stmt = (
            select(Lead.status, func.count(Lead.id))
            .where(and_(*base_conditions))
            .group_by(Lead.status)
        )
        summary_res = await db.execute(summary_stmt)
        summary = {row[0]: row[1] for row in summary_res.all()}

        query_conditions = list(base_conditions)
        if status_filter:
            query_conditions.append(Lead.status == status_filter)

        if tag_id is not None:
            query_conditions.append(
                Lead.id.in_(
                    select(LeadTagLink.lead_id).where(LeadTagLink.tag_id == tag_id)
                )
            )

        total_stmt = select(func.count(Lead.id)).where(and_(*query_conditions))
        total_res = await db.execute(total_stmt)
        total_count = total_res.scalar() or 0

        items_stmt = (
            select(Lead, User.full_name)
            .outerjoin(User, Lead.assigned_user_id == User.id)
            .where(and_(*query_conditions))
            .order_by(Lead.created_at.asc())
            .offset(offset)
            .limit(limit)
        )
        items_res = await db.execute(items_stmt)
        leads_with_user = items_res.all()

        return leads_with_user, total_count, summary

    # ==========================================
    # SESSION MANAGEMENT & AUDIT LOGS
    # ==========================================

    @staticmethod
    async def get_active_or_paused_session(
        db: AsyncSession, agent_id: int, campaign_id: Optional[int] = None
    ) -> Optional[DialerSession]:
        conds = [
            DialerSession.user_id == agent_id,
            DialerSession.status.in_([SessionStatus.READY.value, SessionStatus.RUNNING.value, SessionStatus.PAUSED.value]),
        ]
        if campaign_id is not None:
            conds.append(DialerSession.campaign_id == campaign_id)
        stmt = (
            select(DialerSession)
            .where(and_(*conds))
            .order_by(DialerSession.id.desc())
            .limit(1)
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def get_session_by_id(db: AsyncSession, session_id: int) -> Optional[DialerSession]:
        stmt = select(DialerSession).where(DialerSession.id == session_id)
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def create_session(
        db: AsyncSession,
        campaign_id: int,
        user_id: int,
        status: str,
        started_at: datetime,
        expires_at: datetime,
        config_snapshot: Dict[str, Any],
    ) -> DialerSession:
        session = DialerSession(
            campaign_id=campaign_id,
            user_id=user_id,
            status=status,
            started_at=started_at,
            expires_at=expires_at,
            config_snapshot=config_snapshot,
        )
        db.add(session)
        await db.flush()
        return session

    @staticmethod
    async def record_session_event(
        db: AsyncSession,
        session_id: int,
        user_id: int,
        event: str,
        reason: Optional[str] = None,
        notes: Optional[str] = None,
        metadata_json: Optional[Dict[str, Any]] = None,
        duration_seconds: Optional[int] = None,
    ) -> DialerSessionEvent:
        event_obj = DialerSessionEvent(
            session_id=session_id,
            user_id=user_id,
            event=event,
            timestamp=now_ist(),
            reason=reason,
            notes=notes,
            metadata_json=metadata_json,
            duration_seconds=duration_seconds,
        )
        db.add(event_obj)
        await db.flush()
        return event_obj

    @staticmethod
    async def count_today_pauses_for_user(
        db: AsyncSession, user_id: int, today_start: datetime
    ) -> int:
        stmt = select(func.count(DialerSessionEvent.id)).where(
            DialerSessionEvent.user_id == user_id,
            DialerSessionEvent.event == "session_paused",
            DialerSessionEvent.timestamp >= today_start,
        )
        res = await db.execute(stmt)
        return res.scalar() or 0

    @staticmethod
    async def get_session_events(
        db: AsyncSession, session_id: int
    ) -> List[DialerSessionEvent]:
        stmt = (
            select(DialerSessionEvent)
            .where(DialerSessionEvent.session_id == session_id)
            .order_by(DialerSessionEvent.timestamp.asc())
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def terminate_campaign_sessions(
        db: AsyncSession, campaign_id: int, reason: str
    ) -> int:
        stmt = select(DialerSession).where(
            DialerSession.campaign_id == campaign_id,
            DialerSession.status.in_([SessionStatus.READY.value, SessionStatus.RUNNING.value, SessionStatus.PAUSED.value]),
        )
        res = await db.execute(stmt)
        sessions = res.scalars().all()
        count = 0
        now = now_ist()
        for s in sessions:
            s.status = SessionStatus.TERMINATED.value
            s.stopped_at = now
            s.updated_at = now
            db.add(
                DialerSessionEvent(
                    session_id=s.id,
                    user_id=s.user_id,
                    event="session_terminated",
                    timestamp=now,
                    reason=reason,
                )
            )
            count += 1
        await db.flush()
        return count

    # ==========================================
    # CONCURRENCY-SAFE LEAD CHECKOUT (FOR UPDATE SKIP LOCKED)
    # ==========================================

    @staticmethod
    async def release_stale_reservations(db: AsyncSession) -> int:
        """
        Releases any reservation past expires_at and unlocks the corresponding lead.
        """
        now = now_ist()
        stmt = select(LeadReservation).where(
            LeadReservation.is_released == False,
            LeadReservation.expires_at <= now,
        )
        res = await db.execute(stmt)
        stale_res = res.scalars().all()
        count = len(stale_res)
        for r in stale_res:
            r.is_released = True
            # Unlock lead back to assigned
            lead_stmt = select(Lead).where(Lead.id == r.lead_id)
            lead_res = await db.execute(lead_stmt)
            lead = lead_res.scalar_one_or_none()
            if lead and lead.status == LeadStatus.DIALING.value:
                lead.status = LeadStatus.ASSIGNED.value
                lead.updated_at = now
        await db.flush()
        return count

    @staticmethod
    async def release_reservation_for_session(
        db: AsyncSession, session_id: int
    ) -> None:
        """
        Releases any active reservation for a session and unlocks the lead.
        """
        now = now_ist()
        stmt = select(LeadReservation).where(
            LeadReservation.session_id == session_id,
            LeadReservation.is_released == False,
        )
        res = await db.execute(stmt)
        for r in res.scalars().all():
            r.is_released = True
            lead = await db.get(Lead, r.lead_id)
            if lead and lead.status == LeadStatus.DIALING.value:
                lead.status = LeadStatus.ASSIGNED.value
                lead.updated_at = now
        await db.flush()

    @staticmethod
    async def get_active_reservation_for_session(
        db: AsyncSession, session_id: int
    ) -> Optional[Tuple[LeadReservation, Lead]]:
        now = now_ist()
        stmt = (
            select(LeadReservation, Lead)
            .join(Lead, Lead.id == LeadReservation.lead_id)
            .where(
                LeadReservation.session_id == session_id,
                LeadReservation.is_released == False,
                LeadReservation.expires_at > now,
            )
            .limit(1)
        )
        res = await db.execute(stmt)
        row = res.first()
        return (row[0], row[1]) if row else None

    @staticmethod
    async def get_latest_call_log_for_session(
        db: AsyncSession, session_id: int
    ) -> Optional[DialerCallLog]:
        stmt = (
            select(DialerCallLog)
            .where(DialerCallLog.session_id == session_id)
            .order_by(DialerCallLog.id.desc())
            .limit(1)
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def get_call_log_by_reservation_id(
        db: AsyncSession, reservation_id: str
    ) -> Optional[DialerCallLog]:
        stmt = (
            select(DialerCallLog)
            .where(DialerCallLog.reservation_id == reservation_id)
            .limit(1)
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def get_call_log_by_system_call_id(
        db: AsyncSession, system_call_id: str
    ) -> Optional[DialerCallLog]:
        stmt = (
            select(DialerCallLog)
            .where(DialerCallLog.system_call_id == system_call_id)
            .limit(1)
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def get_call_log_by_id(
        db: AsyncSession, call_log_id: int
    ) -> Optional[DialerCallLog]:
        stmt = select(DialerCallLog).where(DialerCallLog.id == call_log_id)
        res = await db.execute(stmt)
        return res.scalar_one_or_none()


    @staticmethod
    async def checkout_next_lead(
        db: AsyncSession,
        agent_id: int,
        campaign_id: int,
        session_id: int,
        session_expires_at: Optional[datetime] = None,
    ) -> Optional[Tuple[Lead, LeadReservation]]:
        """
        Atomically checkout next lead using PostgreSQL FOR UPDATE SKIP LOCKED.
        A reservation lives until the call is logged, released, or the session ends.
        """
        await AutodialerRepository.release_stale_reservations(db)

        # Priority:
        # 1. Fresh assigned leads (attempt_count == 0)
        # 2. Retry pending leads ready for retry
        now = now_ist()
        stmt = (
            select(Lead)
            .where(
                Lead.assigned_user_id == agent_id,
                Lead.campaign_id == campaign_id,
                Lead.status.in_([LeadStatus.ASSIGNED.value, LeadStatus.RETRY_PENDING.value]),
                or_(Lead.retry_after.is_(None), Lead.retry_after <= now),
                Lead.dnc_flagged == False,
                Lead.dialer_blocked == False,
            )
            .order_by(
                case((Lead.status == LeadStatus.ASSIGNED.value, 0), else_=1),
                Lead.created_at.asc(),
            )
            .with_for_update(skip_locked=True)
            .limit(1)
        )
        res = await db.execute(stmt)
        lead = res.scalar_one_or_none()
        if not lead:
            return None

        # Lock the lead
        lead.status = LeadStatus.DIALING.value
        lead.updated_at = now

        # Hook dialing stage trigger if configured
        dialing_stage_id = await db.scalar(
            select(LeadStage.id).where(LeadStage.trigger_event == StageTriggerEvent.CALL_DIALING.value).limit(1)
        )
        if dialing_stage_id:
            lead.stage_id = dialing_stage_id

        # Reservation lives until the session expires or is completed/released
        res_expiry = session_expires_at or (now + timedelta(hours=24))
        token = f"res_{secrets.token_hex(16)}"

        stmt_existing = select(LeadReservation).where(LeadReservation.lead_id == lead.id)
        res_existing = await db.execute(stmt_existing)
        existing_res = res_existing.scalar_one_or_none()
        if existing_res:
            existing_res.session_id = session_id
            existing_res.user_id = agent_id
            existing_res.token = token
            existing_res.reserved_at = now
            existing_res.expires_at = res_expiry
            existing_res.is_released = False
            reservation = existing_res
        else:
            reservation = LeadReservation(
                lead_id=lead.id,
                session_id=session_id,
                user_id=agent_id,
                token=token,
                reserved_at=now,
                expires_at=res_expiry,
                is_released=False,
            )
            db.add(reservation)

        await db.flush()
        return lead, reservation

    @staticmethod
    async def log_call_outcome(
        db: AsyncSession,
        session_id: int,
        lead_id: int,
        user_id: int,
        reservation_id: str,
        call_category: str,
        call_sub_reason: Optional[str],
        duration_seconds: int,
        disposition: Optional[str],
        notes: Optional[str],
        callback_requested_at: Optional[datetime],
        lead_status_after: str,
        retry_scheduled_at: Optional[datetime],
        dnc_flagged: bool,
        call_started_at: Optional[datetime] = None,
        call_ended_at: Optional[datetime] = None,
        duration_source: str = "call_log",
        system_call_id: Optional[str] = None,
        disposition_pending: bool = False,
        disposition_set_at: Optional[datetime] = None,
        outcome_source: Optional[str] = None,
        outcome_confidence: Optional[str] = None,
        ring_seconds: Optional[int] = None,
        operator_name: Optional[str] = None,
        signals_json: Optional[dict] = None,
        recording_url: Optional[str] = None,
        lead_stage_after: Optional[int] = None,
    ) -> DialerCallLog:
        now = now_ist()

        # 1. Release reservation
        res_stmt = select(LeadReservation).where(
            LeadReservation.token == reservation_id,
            LeadReservation.lead_id == lead_id,
        )
        res_res = await db.execute(res_stmt)
        reservation = res_res.scalar_one_or_none()
        if reservation:
            reservation.is_released = True

        # 2. Update Lead
        lead_stmt = select(Lead).where(Lead.id == lead_id)
        l_res = await db.execute(lead_stmt)
        lead = l_res.scalar_one_or_none()
        if lead:
            lead.status = lead_status_after
            if lead_stage_after is not None:
                lead.stage_id = lead_stage_after
            lead.attempt_count += 1
            lead.last_called_at = now
            lead.last_call_outcome = call_category
            lead.last_call_sub_reason = call_sub_reason
            lead.disposition = disposition
            lead.disposition_notes = notes
            lead.retry_after = retry_scheduled_at
            if dnc_flagged:
                lead.dnc_flagged = True
            lead.updated_at = now

        # 3. Create call log
        call_log = DialerCallLog(
            session_id=session_id,
            lead_id=lead_id,
            user_id=user_id,
            reservation_id=reservation_id,
            system_call_id=system_call_id,
            call_category=call_category,
            call_sub_reason=call_sub_reason,
            outcome_source=outcome_source,
            outcome_confidence=outcome_confidence,
            ring_seconds=ring_seconds,
            operator_name=operator_name,
            signals_json=signals_json,
            recording_url=recording_url,
            duration_seconds=duration_seconds,
            disposition=disposition,
            disposition_pending=disposition_pending,
            disposition_set_at=disposition_set_at,
            notes=notes,
            callback_requested_at=callback_requested_at,
            lead_status_after=lead_status_after,
            call_started_at=call_started_at,
            call_ended_at=call_ended_at,
            duration_source=duration_source,
            created_at=now,
        )
        db.add(call_log)
        await db.flush()
        return call_log

    @staticmethod
    async def get_today_session_for_user_and_campaign(
        db: AsyncSession,
        user_id: int,
        campaign_id: int,
        today_start: datetime,
        today_end: datetime,
    ) -> Optional[DialerSession]:
        stmt = (
            select(DialerSession)
            .where(
                DialerSession.user_id == user_id,
                DialerSession.campaign_id == campaign_id,
                DialerSession.status.in_([SessionStatus.RUNNING.value, SessionStatus.PAUSED.value]),
                DialerSession.started_at >= today_start,
                DialerSession.started_at <= today_end,
            )
            .order_by(DialerSession.id.desc())
            .limit(1)
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def get_active_session_other_campaign(
        db: AsyncSession,
        user_id: int,
        current_campaign_id: int,
    ) -> Optional[DialerSession]:
        stmt = (
            select(DialerSession)
            .where(
                DialerSession.user_id == user_id,
                DialerSession.campaign_id != current_campaign_id,
                DialerSession.status.in_([SessionStatus.RUNNING.value, SessionStatus.PAUSED.value]),
            )
            .order_by(DialerSession.id.desc())
            .limit(1)
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def count_pending_leads_for_agent(
        db: AsyncSession,
        agent_id: int,
        campaign_id: int,
        assigned_to_all: bool = False,
    ) -> int:
        stmt = (
            select(func.count(Lead.id))
            .where(
                Lead.assigned_user_id == agent_id,
                Lead.campaign_id == campaign_id,
                Lead.status.in_([LeadStatus.ASSIGNED.value, LeadStatus.RETRY_PENDING.value]),
                Lead.dnc_flagged == False,
                Lead.dialer_blocked == False,
            )
        )
        res = await db.execute(stmt)
        return res.scalar() or 0

    @staticmethod
    async def get_pending_dispositions(
        db: AsyncSession,
        user_id: int,
        campaign_id: Optional[int] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[List[Any], int]:
        base_conds = [
            DialerCallLog.user_id == user_id,
            DialerCallLog.disposition_pending == True,
            DialerCallLog.call_category == CallCategory.CONNECTED.value,
        ]
        if campaign_id is not None:
            base_conds.append(DialerSession.campaign_id == campaign_id)

        count_stmt = (
            select(func.count(DialerCallLog.id))
            .join(DialerSession, DialerSession.id == DialerCallLog.session_id)
            .where(and_(*base_conds))
        )
        total = (await db.execute(count_stmt)).scalar() or 0

        items_stmt = (
            select(DialerCallLog, Lead, Campaign)
            .join(DialerSession, DialerSession.id == DialerCallLog.session_id)
            .join(Lead, Lead.id == DialerCallLog.lead_id)
            .join(Campaign, Campaign.id == DialerSession.campaign_id)
            .where(and_(*base_conds))
            .order_by(DialerCallLog.id.desc())
            .limit(limit)
            .offset(offset)
        )
        items = (await db.execute(items_stmt)).all()
        return items, total

    @staticmethod
    async def update_session_heartbeat(
        db: AsyncSession,
        session_id: int,
        heartbeat_at: datetime,
        device_info: Optional[dict] = None,
    ) -> None:
        stmt = (
            update(DialerSession)
            .where(DialerSession.id == session_id)
            .values(
                last_heartbeat_at=heartbeat_at,
                last_device_info=device_info,
                updated_at=heartbeat_at,
            )
        )
        await db.execute(stmt)
        await db.flush()

    # ==========================================
    # PAUSE REASONS (DYNAMIC CRM PAUSE MANAGEMENT)
    # ==========================================

    @staticmethod
    async def ensure_pause_reasons_table_and_defaults(db: AsyncSession) -> None:
        """
        Ensures crm_pause_reasons table exists and has default pause reasons seeded.
        Safe for multi-tenant SQLite / PostgreSQL.
        """
        bind = db.bind
        if bind:
            db_key = str(bind.url)
            if db_key not in _ensured_pause_reasons_dbs:
                async with bind.begin() as conn:
                    await conn.run_sync(TenantBase.metadata.create_all)
                _ensured_pause_reasons_dbs.add(db_key)

        stmt = select(func.count(PauseReason.id))
        count = (await db.execute(stmt)).scalar() or 0
        if count == 0:
            for item in DEFAULT_SYSTEM_PAUSE_REASONS:
                reason = PauseReason(
                    name=item["name"],
                    slug=item["slug"],
                    description=item.get("description"),
                    color_hex=item.get("color_hex", "#F59E0B"),
                    icon=item.get("icon", "coffee"),
                    order_index=item.get("order_index", 0),
                    is_active=item.get("is_active", True),
                    requires_notes=item.get("requires_notes", False),
                    max_duration_minutes=item.get("max_duration_minutes"),
                    is_system=item.get("is_system", True),
                    created_at=now_ist(),
                    updated_at=now_ist(),
                )
                db.add(reason)
            await db.flush()

    @staticmethod
    async def get_all_pause_reasons(
        db: AsyncSession, include_inactive: bool = True
    ) -> List[PauseReason]:
        await AutodialerRepository.ensure_pause_reasons_table_and_defaults(db)
        stmt = select(PauseReason)
        if not include_inactive:
            stmt = stmt.where(PauseReason.is_active == True)
        stmt = stmt.order_by(PauseReason.order_index.asc(), PauseReason.id.asc())
        return list((await db.execute(stmt)).scalars().all())

    @staticmethod
    async def get_active_pause_reasons_for_app(db: AsyncSession) -> List[PauseReason]:
        return await AutodialerRepository.get_all_pause_reasons(db, include_inactive=False)

    @staticmethod
    async def get_active_pause_reason_names(db: AsyncSession) -> List[str]:
        reasons = await AutodialerRepository.get_active_pause_reasons_for_app(db)
        return [r.name for r in reasons]

    @staticmethod
    async def get_pause_reason_by_id(db: AsyncSession, reason_id: int) -> Optional[PauseReason]:
        await AutodialerRepository.ensure_pause_reasons_table_and_defaults(db)
        stmt = select(PauseReason).where(PauseReason.id == reason_id)
        return (await db.execute(stmt)).scalar_one_or_none()

    @staticmethod
    async def get_pause_reason_by_name(db: AsyncSession, name: str) -> Optional[PauseReason]:
        await AutodialerRepository.ensure_pause_reasons_table_and_defaults(db)
        stmt = select(PauseReason).where(func.lower(PauseReason.name) == name.strip().lower())
        return (await db.execute(stmt)).scalar_one_or_none()

    @staticmethod
    async def get_pause_reason_by_slug(db: AsyncSession, slug: str) -> Optional[PauseReason]:
        await AutodialerRepository.ensure_pause_reasons_table_and_defaults(db)
        stmt = select(PauseReason).where(func.lower(PauseReason.slug) == slug.strip().lower())
        return (await db.execute(stmt)).scalar_one_or_none()

    @staticmethod
    async def get_pause_reason_usage_counts(db: AsyncSession) -> Dict[str, int]:
        """
        Returns a dictionary mapping lowercase pause reason name -> total count of session pause events.
        """
        try:
            stmt = (
                select(
                    func.lower(DialerSessionEvent.reason).label("reason_name"),
                    func.count(DialerSessionEvent.id).label("count"),
                )
                .where(
                    and_(
                        DialerSessionEvent.event == "session_paused",
                        DialerSessionEvent.reason.isnot(None),
                    )
                )
                .group_by(func.lower(DialerSessionEvent.reason))
            )
            rows = (await db.execute(stmt)).all()
            return {r[0]: r[1] for r in rows if r[0]}
        except Exception:
            return {}

    @staticmethod
    async def create_pause_reason(
        db: AsyncSession, data: dict, created_by: Optional[int] = None
    ) -> PauseReason:
        await AutodialerRepository.ensure_pause_reasons_table_and_defaults(db)
        if "order_index" not in data or data["order_index"] is None:
            max_order_stmt = select(func.coalesce(func.max(PauseReason.order_index), 0))
            max_order = (await db.execute(max_order_stmt)).scalar() or 0
            data["order_index"] = max_order + 1

        reason = PauseReason(
            name=data["name"].strip(),
            slug=data["slug"].strip().lower(),
            description=data.get("description"),
            color_hex=data.get("color_hex", "#F59E0B"),
            icon=data.get("icon", "coffee"),
            order_index=data.get("order_index", 0),
            is_active=data.get("is_active", True),
            requires_notes=data.get("requires_notes", False),
            max_duration_minutes=data.get("max_duration_minutes"),
            is_system=data.get("is_system", False),
            created_by=created_by,
            created_at=now_ist(),
            updated_at=now_ist(),
        )
        db.add(reason)
        await db.flush()
        return reason

    @staticmethod
    async def update_pause_reason(
        db: AsyncSession, reason: PauseReason, data: dict
    ) -> PauseReason:
        for k, v in data.items():
            if hasattr(reason, k) and v is not None:
                setattr(reason, k, v)
        reason.updated_at = now_ist()
        await db.flush()
        return reason

    @staticmethod
    async def delete_pause_reason(db: AsyncSession, reason: PauseReason) -> None:
        await db.delete(reason)
        await db.flush()

    @staticmethod
    async def reorder_pause_reasons(
        db: AsyncSession, ordered_ids: List[int]
    ) -> List[PauseReason]:
        for idx, r_id in enumerate(ordered_ids):
            stmt = (
                update(PauseReason)
                .where(PauseReason.id == r_id)
                .values(order_index=idx + 1, updated_at=now_ist())
            )
            await db.execute(stmt)
        await db.flush()
        return await AutodialerRepository.get_all_pause_reasons(db)

