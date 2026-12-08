import logging
from datetime import date, datetime, time
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.datetime_utils import APP_TZ
from app.modules.hierarchy.dependencies import get_current_tenant_user, get_tenant_db
from app.modules.hierarchy.service import check_permission
from app.modules.tenant_users.models import User, UserRole
from app.modules.autodialer.models import Lead, LeadStage
from app.shared.exceptions import ForbiddenError, NotFoundError
from app.modules.crm_stages.schemas import (
    StageTriggersListResponse,
    LeadStagesListResponse,
    LeadStageSingleResponse,
    LeadStageCreate,
    LeadStageUpdate,
    LeadStageReorderRequest,
    LeadStageTransitionRequest,
    LeadStageTransitionResponse,
    DynamicLeadKanbanResponse,
    LeadTagsListResponse,
    LeadTagResponse,
    LeadTagSingleResponse,
    LeadTagCreate,
    LeadTagMergeRequest,
    LeadRemarksListResponse,
    LeadTimelineResponse,
)
from app.modules.crm_stages.service import LeadStageService

logger = logging.getLogger("leadlens.crm_stages")
router = APIRouter()


# ==========================================
# AUTH DEPENDENCY HELPERS
# ==========================================

async def require_stage_manager(
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
) -> User:
    if current_user.role in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        return current_user
    scope = await check_permission(tenant_db, current_user, "manage_lead_stages")
    if scope is not None:
        return current_user
    raise ForbiddenError("Only Administrators or users with 'manage_lead_stages' permission can configure lead stages.", code="PERMISSION_DENIED")


async def require_lead_viewer(
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
) -> User:
    if current_user.role in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        return current_user
    scope = await check_permission(tenant_db, current_user, "view_leads")
    if scope is not None:
        return current_user
    raise ForbiddenError("You do not have permission to view lead details.", code="PERMISSION_DENIED")


# ==========================================
# 1. ADMIN APIS: LEAD STAGES / BUCKETS
# ==========================================

@router.get(
    "/api/v1/admin/lead-stages/triggers",
    response_model=StageTriggersListResponse,
    summary="List All Available Stage Automation Triggers",
    description="Returns all system trigger events with categories, display names, and descriptions to populate stage configuration dropdowns.",
    tags=["Admin Lead Stages"],
)
async def get_available_triggers_endpoint(
    admin_user: User = Depends(require_stage_manager),
):
    triggers = LeadStageService.get_available_triggers()
    return StageTriggersListResponse(success=True, data=triggers)


@router.get(
    "/api/v1/admin/lead-stages",
    response_model=LeadStagesListResponse,
    summary="List All Configured Lead Stages with Lead Counts",
    tags=["Admin Lead Stages"],
)
async def list_admin_stages_endpoint(
    include_inactive: bool = Query(False, description="Include inactive stages"),
    admin_user: User = Depends(require_stage_manager),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    stages = await LeadStageService.get_stages(tenant_db, active_only=not include_inactive)
    return LeadStagesListResponse(success=True, data=stages)


@router.get(
    "/api/v1/admin/lead-stages/{id}",
    response_model=LeadStageSingleResponse,
    summary="Get Single Lead Stage by ID",
    tags=["Admin Lead Stages"],
)
async def get_stage_endpoint(
    id: int,
    admin_user: User = Depends(require_stage_manager),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    stage = await LeadStageService.get_stage(tenant_db, id)
    return LeadStageSingleResponse(success=True, data=stage)


@router.post(
    "/api/v1/admin/lead-stages",
    response_model=LeadStageSingleResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create New Lead Stage / Pipeline Bucket",
    tags=["Admin Lead Stages"],
)
async def create_stage_endpoint(
    payload: LeadStageCreate,
    admin_user: User = Depends(require_stage_manager),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    stage = await LeadStageService.create_stage(tenant_db, payload, user_id=admin_user.id)
    return LeadStageSingleResponse(success=True, data=stage)


@router.put(
    "/api/v1/admin/lead-stages/{id}",
    response_model=LeadStageSingleResponse,
    summary="Update Lead Stage / Bucket Attributes",
    tags=["Admin Lead Stages"],
)
async def update_stage_endpoint(
    id: int,
    payload: LeadStageUpdate,
    admin_user: User = Depends(require_stage_manager),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    stage = await LeadStageService.update_stage(tenant_db, id, payload)
    return LeadStageSingleResponse(success=True, data=stage)


@router.delete(
    "/api/v1/admin/lead-stages/{id}",
    summary="Delete Lead Stage with Safe Reassignment",
    tags=["Admin Lead Stages"],
)
async def delete_stage_endpoint(
    id: int,
    fallback_stage_id: Optional[int] = Query(
        None, description="Optional ID of destination stage to receive existing leads"
    ),
    admin_user: User = Depends(require_stage_manager),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    await LeadStageService.delete_stage(tenant_db, id, fallback_stage_id)
    return {"success": True, "message": f"Lead stage {id} deleted successfully."}


@router.post(
    "/api/v1/admin/lead-stages/load-standard-set",
    response_model=LeadStagesListResponse,
    summary="Load Full Standard Stage Set",
    description="Loads or restores the standard 7-stage pipeline set for this organization.",
    tags=["Admin Lead Stages"],
)
async def load_standard_set_endpoint(
    admin_user: User = Depends(require_stage_manager),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    stages = await LeadStageService.load_standard_set(tenant_db, user_id=admin_user.id)
    return LeadStagesListResponse(success=True, data=stages)


@router.patch(
    "/api/v1/admin/lead-stages/reorder",
    response_model=LeadStagesListResponse,
    summary="Batch Reorder Stages",
    tags=["Admin Lead Stages"],
)
async def reorder_lead_stages_endpoint(
    payload: LeadStageReorderRequest,
    admin_user: User = Depends(require_stage_manager),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    items = [item.model_dump() for item in payload.items]
    stages = await LeadStageService.reorder_stages(tenant_db, items)
    return LeadStagesListResponse(success=True, data=stages)


# ==========================================
# 2. ADMIN APIS: TAG GOVERNANCE
# ==========================================

@router.get(
    "/api/v1/admin/tags",
    response_model=LeadTagsListResponse,
    summary="List Organization Tags with Usage Counts",
    tags=["Admin Tags"],
)
async def list_admin_tags_endpoint(
    include_archived: bool = Query(True, description="Whether to include archived tags"),
    admin_user: User = Depends(require_stage_manager),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    tags = await LeadStageService.get_tags(tenant_db, include_archived=include_archived)
    return LeadTagsListResponse(success=True, data=tags)


@router.post(
    "/api/v1/admin/tags",
    response_model=LeadTagSingleResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create Organization Tag",
    tags=["Admin Tags"],
)
async def create_admin_tag_endpoint(
    payload: LeadTagCreate,
    admin_user: User = Depends(require_stage_manager),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    tag = await LeadStageService.create_tag(
        db=tenant_db,
        name=payload.name,
        color=payload.color,
        user=admin_user,
    )
    return LeadTagSingleResponse(success=True, data=tag)


@router.post(
    "/api/v1/admin/tags/merge",
    summary="Merge Source Tag into Target Tag",
    tags=["Admin Tags"],
)
async def merge_tags_endpoint(
    payload: LeadTagMergeRequest,
    admin_user: User = Depends(require_stage_manager),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    await LeadStageService.merge_tags(tenant_db, payload.source_tag_id, payload.target_tag_id)
    return {"success": True, "message": f"Tag {payload.source_tag_id} merged into {payload.target_tag_id} successfully."}


@router.patch(
    "/api/v1/admin/tags/{id}/archive",
    response_model=LeadTagResponse,
    summary="Archive or Unarchive a Tag",
    tags=["Admin Tags"],
)
async def archive_tag_endpoint(
    id: int,
    archived: bool = Query(True, description="Archive flag"),
    admin_user: User = Depends(require_stage_manager),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    return await LeadStageService.archive_tag(tenant_db, id, is_archived=archived)


# ==========================================
# 3. ADMIN APIS: LEAD INSPECT & AUDIT
# ==========================================

@router.get(
    "/api/v1/admin/leads/{id}/remarks",
    response_model=LeadRemarksListResponse,
    summary="Get Remarks for Lead (Admin)",
    tags=["Admin Leads"],
)
async def get_admin_lead_remarks_endpoint(
    id: int,
    limit: int = Query(100, ge=1, le=500),
    viewer: User = Depends(require_lead_viewer),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    remarks = await LeadStageService.get_lead_remarks(tenant_db, id, limit=limit)
    return LeadRemarksListResponse(success=True, data=remarks)


@router.get(
    "/api/v1/admin/leads/{id}/timeline",
    response_model=LeadTimelineResponse,
    summary="Get Unified Chronological Activity Timeline for Lead (Admin)",
    tags=["Admin Leads"],
)
async def get_admin_lead_timeline_endpoint(
    id: int,
    viewer: User = Depends(require_lead_viewer),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    return await LeadStageService.get_lead_timeline(tenant_db, id)


@router.get(
    "/api/v1/admin/campaigns/{id}/lead-stages-summary",
    summary="Get Breakdown of Campaign Leads Across Pipeline Stages",
    tags=["Admin Leads"],
)
async def get_campaign_stages_summary_endpoint(
    id: int,
    user_id: Optional[int] = Query(None, description="Optional filter for leads assigned to a specific user"),
    start_date: Optional[str] = Query(None, description="Filter leads from upload date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="Filter leads to upload date (YYYY-MM-DD)"),
    from_date: Optional[str] = Query(None, description="Alias for start_date"),
    to_date: Optional[str] = Query(None, description="Alias for end_date"),
    viewer: User = Depends(require_lead_viewer),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    stages = await LeadStageService.get_stages(tenant_db, active_only=False)
    conditions = [Lead.campaign_id == id]
    if user_id is not None:
        conditions.append(Lead.assigned_user_id == user_id)

    effective_start = start_date or from_date
    effective_end = end_date or to_date
    if effective_start:
        try:
            s_d = date.fromisoformat(str(effective_start).strip()[:10])
            s_dt = datetime.combine(s_d, time.min).replace(tzinfo=APP_TZ)
            conditions.append(Lead.created_at >= s_dt)
        except Exception:
            pass

    if effective_end:
        try:
            e_d = date.fromisoformat(str(effective_end).strip()[:10])
            e_dt = datetime.combine(e_d, time.max).replace(tzinfo=APP_TZ)
            conditions.append(Lead.created_at <= e_dt)
        except Exception:
            pass

    summary_stmt = (
        select(Lead.stage_id, func.count(Lead.id))
        .where(and_(*conditions))
        .group_by(Lead.stage_id)
    )
    res = await tenant_db.execute(summary_stmt)
    counts = {row[0]: row[1] for row in res.all()}

    data = []
    for s in stages:
        data.append({
            "stage_id": s.id,
            "stage_name": s.name,
            "color": s.color_hex,
            "behavior": s.behavior,
            "count": counts.get(s.id, 0),
        })

    # Unassigned stage leads
    unassigned_count = counts.get(None, 0)
    if unassigned_count > 0:
        data.append({
            "stage_id": None,
            "stage_name": "No Stage",
            "color": "#94A3B8",
            "behavior": "none",
            "count": unassigned_count,
        })

    return {"success": True, "campaign_id": id, "stages": data}


# ==========================================
# 4. CRM APIS: KANBAN & LEAD STAGE TRANSITIONS
# ==========================================

@router.get(
    "/api/v1/crm/lead-stages",
    response_model=LeadStagesListResponse,
    summary="Get Configured Stages for CRM UI / Mobile App",
    tags=["CRM Lead Stages"],
)
async def get_crm_stages_endpoint(
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    stages = await LeadStageService.get_stages(tenant_db, active_only=True)
    return LeadStagesListResponse(success=True, data=stages)


@router.get(
    "/api/v1/crm/leads/kanban",
    response_model=DynamicLeadKanbanResponse,
    summary="Dynamic Multi-Column Kanban Board Grouped by Configured Stages",
    tags=["CRM Lead Stages"],
)
async def get_dynamic_kanban_endpoint(
    campaign_id: Optional[int] = Query(None, description="Optional campaign filter"),
    limit_per_stage: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    return await LeadStageService.get_dynamic_kanban(
        db=tenant_db,
        campaign_id=campaign_id,
        current_user=current_user,
        limit_per_stage=limit_per_stage,
    )


@router.patch(
    "/api/v1/crm/leads/{id}/stage",
    response_model=LeadStageTransitionResponse,
    summary="Move Lead to New Stage (Drag-and-Drop on Kanban)",
    tags=["CRM Lead Stages"],
)
async def transition_lead_stage_endpoint(
    id: int,
    payload: LeadStageTransitionRequest,
    current_user: User = Depends(get_current_tenant_user),
    tenant_db: AsyncSession = Depends(get_tenant_db),
):
    return await LeadStageService.transition_lead(
        db=tenant_db,
        lead_id=id,
        target_stage_id=payload.stage_id,
        notes=payload.notes,
        remark=payload.remark,
        callback_at=payload.callback_at,
        actor_user=current_user,
    )
