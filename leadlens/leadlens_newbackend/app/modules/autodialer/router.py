import logging
from datetime import date
from typing import Optional, List, Dict, Any, Union
from fastapi import APIRouter, Depends, UploadFile, File, Form, Query, status, Response
from sqlalchemy.ext.asyncio import AsyncSession

from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select, func, and_, or_
from app.core.security import decode_access_token
from app.core.database import get_master_db, tenant_db_manager
from app.modules.owner_portal.models import OwnerUser, OwnerRole
from app.modules.auth.dependencies import require_full_access_token
from app.modules.hierarchy.dependencies import get_current_tenant_user, get_tenant_db
from app.modules.hierarchy.service import check_permission
from app.modules.tenant_users.models import User, UserRole
from app.shared.exceptions import ForbiddenError, BadRequestError, UnauthorizedError

from app.modules.autodialer.dependencies import (
    DialerUserContext,
    require_dialer_manager,
    require_dialer_agent,
)
from app.modules.autodialer.schemas import (
    MasterConfigUpdate,
    MasterConfigResponse,
    CampaignCreate,
    CampaignUpdate,
    CampaignResponse,
    CampaignDeleteRequest,
    AgentGroupCreate,
    AgentGroupUpdate,
    AgentGroupResponse,
    AgentGroupsListResponse,
    AgentGroupSingleResponse,
    AssignGroupToCampaignRequest,
    AssignGroupToCampaignResponse,
    CampaignReassignStageLeadsRequest,
    CampaignReassignStageLeadsResponse,
    CampaignDeleteResponse,
    SuperAdminCampaignItem,
    SuperAdminCampaignStatusCounts,
    SuperAdminCampaignsResponse,
    OrganizationShortInfo,
    DetectColumnsResponse,
    ConfirmUploadRequest,
    UploadSummaryResponse,
    UserPermissionsUpdate,
    UserPermissionsResponse,
    CampaignKanbanResponse,
    AgentCampaignsListResponse,
    AgentCampaignItem,
    CampaignAgentsResponse,
    AdminLeadsListResponse,
    AdminLeadKanbanResponse,
    LeadKanbanResponse,
    LeadsListResponse,
    SessionCreateRequest,
    SessionCreateResponse,
    SessionActionRequest,
    SessionActionResponse,
    ActiveSessionSyncResponse,
    NextLeadResponse,
    CallLogCreateRequest,
    CallLogResponse,
    LeadManualCallRequest,
    LeadManualCallResponse,
    AutodialerMeResponse,
    HeartbeatRequest,
    HeartbeatResponse,
    PendingDispositionsResponse,
    SetDispositionRequest,
    ScheduleResponse,
    AutodialerReportResponse,
    WarriorPerformanceReportResponse,
    SessionsPausesReportResponse,
    LeadOutcomesReportResponse,
    CampaignFieldCreate,
    CampaignFieldResponse,
    CampaignFieldsBulkUpdate,
    CampaignFieldTemplateResponse,
    CampaignFieldTemplateCreate,
    CopyFieldsRequest,
    CampaignRecommendationsResponse,
    ExcelValidationResponse,
    ImportLeadsResponse,
    PauseReasonCreate,
    PauseReasonUpdate,
    PauseReasonResponse,
    PauseReasonsListResponse,
    AppPauseReasonsResponse,
    PauseReasonReorderRequest,
)
from app.modules.autodialer.service import AutodialerService
from app.modules.autodialer.models import Lead, Campaign, CampaignStatus
from app.modules.crm_stages.schemas import (
    LeadStagesListResponse,
    LeadStageTransitionRequest,
    LeadStageTransitionResponse,
    LeadTagAttachRequest,
    LeadRemarkCreate,
    LeadRemarkResponse,
    LeadRemarksListResponse,
    LeadTimelineResponse,
    LeadViewResponse,
)
from app.modules.crm_stages.service import LeadStageService

logger = logging.getLogger("leadlens.autodialer")
router = APIRouter()
security_bearer = HTTPBearer(auto_error=True)


# ==========================================
# ADMIN ROUTE DEPENDENCIES
# ==========================================

async def require_admin_campaigns_access(
    credentials: HTTPAuthorizationCredentials = Depends(security_bearer),
    master_db: AsyncSession = Depends(get_master_db),
) -> Dict[str, Any]:
    """
    Authorization dependency for Centralized Campaign views.
    Permits:
    - Platform Owners & Reviewers
    - Tenant Super Admins & Admins
    - Tenant Employees with 'manage_campaigns' or 'view_leads' permission
    """
    token = credentials.credentials
    try:
        payload = decode_access_token(token)
    except Exception as e:
        raise UnauthorizedError(f"Could not validate credentials: {str(e)}")

    if payload.get("scope") == "password_reset_only":
        raise ForbiddenError("Password change required. Please complete password change first via /auth/change-password.")

    role = payload.get("role")
    role_str = (role.value if hasattr(role, "value") else str(role or "")).lower()

    if role_str in ["owner", "reviewer", OwnerRole.OWNER.value.lower(), OwnerRole.REVIEWER.value.lower()]:
        return payload

    if role_str in [UserRole.SUPER_ADMIN.value.lower(), "super_admin", "superadmin", UserRole.ADMIN.value.lower(), "admin"]:
        return payload

    # Check tenant database for designation permissions
    sub = payload.get("sub")
    org_id = payload.get("tenant_id") or payload.get("org_id")
    if sub and org_id:
        try:
            t_session = await tenant_db_manager.get_tenant_session_by_org_id(int(org_id), master_db)
            async with t_session:
                u_stmt = select(User).where(User.id == int(sub))
                u_res = await t_session.execute(u_stmt)
                t_user = u_res.scalar_one_or_none()
                if t_user:
                    u_r = (t_user.role.value if hasattr(t_user.role, "value") else str(t_user.role or "")).lower()
                    if u_r in ["super_admin", "superadmin", "admin"]:
                        return payload
                    perm_scope = await check_permission(t_session, t_user, "manage_campaigns")
                    if perm_scope is None:
                        perm_scope = await check_permission(t_session, t_user, "view_leads")
                    if perm_scope is not None:
                        payload["scope"] = perm_scope
                        return payload
        except Exception:
            pass

    raise ForbiddenError("You don't have permission to perform this action.", code="PERMISSION_DENIED")


async def require_super_admin_dashboard_access(
    credentials: HTTPAuthorizationCredentials = Depends(security_bearer),
    master_db: AsyncSession = Depends(get_master_db),
) -> Dict[str, Any]:
    token = credentials.credentials
    try:
        payload = decode_access_token(token)
    except Exception as e:
        raise UnauthorizedError(f"Could not validate credentials: {str(e)}")

    if payload.get("scope") == "password_reset_only":
        raise ForbiddenError("Password change required. Please complete password change first via /auth/change-password.")

    role = payload.get("role")
    role_str = (role.value if hasattr(role, "value") else str(role or "")).lower()

    if role_str in ["owner", "reviewer", OwnerRole.OWNER.value.lower(), OwnerRole.REVIEWER.value.lower()]:
        return payload

    if role_str in [UserRole.SUPER_ADMIN.value.lower(), "super_admin", "superadmin"]:
        return payload

    if role_str in [UserRole.EMPLOYEE.value.lower(), UserRole.ADMIN.value.lower(), "employee", "admin"]:
        raise ForbiddenError("Access denied. Only Super Administrators can view campaigns across organizations.")

    # Check database if subject matches owner user or tenant super admin
    sub = payload.get("sub")
    if sub:
        try:
            owner_stmt = select(OwnerUser).where(OwnerUser.id == int(sub))
            owner_res = await master_db.execute(owner_stmt)
            owner_user = owner_res.scalar_one_or_none()
            if owner_user and owner_user.role in [OwnerRole.OWNER, OwnerRole.REVIEWER]:
                return payload
        except Exception:
            pass

        org_id = payload.get("tenant_id") or payload.get("org_id")
        if org_id:
            try:
                t_session = await tenant_db_manager.get_tenant_session_by_org_id(int(org_id), master_db)
                async with t_session:
                    u_stmt = select(User).where(User.id == int(sub))
                    u_res = await t_session.execute(u_stmt)
                    t_user = u_res.scalar_one_or_none()
                    if t_user and t_user.role == UserRole.SUPER_ADMIN:
                        return payload
            except Exception:
                pass

    raise ForbiddenError("Access denied. Only Super Administrators can view campaigns across organizations.")


# ==========================================
# 1. ADMIN APIS: MASTER CONFIG
# ==========================================

@router.get(
    "/api/v1/admin/autodialer/config",
    response_model=MasterConfigResponse,
    summary="Get Master Autodialer Settings",
    tags=["Autodialer Admin"],
)
async def get_master_config_endpoint(
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_autodialer_settings")),
):
    return await AutodialerService.get_master_config(admin_ctx.db)


@router.put(
    "/api/v1/admin/autodialer/config",
    response_model=MasterConfigResponse,
    summary="Update Master Autodialer Settings",
    tags=["Autodialer Admin"],
)
async def update_master_config_endpoint(
    payload: MasterConfigUpdate,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_autodialer_settings")),
):
    updates = payload.model_dump(exclude_unset=True)
    return await AutodialerService.update_master_config(
        admin_ctx.db, updates, caller_role=admin_ctx.user.role.value
    )


# ==========================================
# 2. ADMIN APIS: CAMPAIGNS
# ==========================================

@router.get(
    "/api/v1/super-admin/campaigns",
    response_model=SuperAdminCampaignsResponse,
    summary="Super Admin Centralized Campaigns Across All Statuses",
    tags=["Autodialer Super Admin"],
)
async def get_super_admin_campaigns_endpoint(
    status: Optional[str] = Query(None, description="Filter by status (upcoming, ongoing, completed, deleted, all)"),
    search: Optional[str] = Query(None, description="Search by campaign name or description"),
    start_date: Optional[str] = Query(None, description="Filter campaigns from date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="Filter campaigns to date (YYYY-MM-DD)"),
    from_date: Optional[str] = Query(None, description="Alias for start_date"),
    to_date: Optional[str] = Query(None, description="Alias for end_date"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    auth_payload: Dict[str, Any] = Depends(require_super_admin_dashboard_access),
    master_db: AsyncSession = Depends(get_master_db),
):
    user_role = auth_payload.get("role")
    role_str = (user_role.value if hasattr(user_role, "value") else str(user_role or "")).lower()
    token_org_id = auth_payload.get("tenant_id") or auth_payload.get("org_id")

    if role_str in ["owner", "reviewer", OwnerRole.OWNER.value.lower(), OwnerRole.REVIEWER.value.lower()]:
        effective_org_id = int(token_org_id) if token_org_id else None
    else:
        if not token_org_id:
            raise UnauthorizedError("Missing organization identifier in token")
        effective_org_id = int(token_org_id)

    effective_start = start_date or from_date
    effective_end = end_date or to_date

    return await AutodialerService.get_super_admin_campaigns(
        master_db=master_db,
        status_filter=status,
        organization_id=effective_org_id,
        search=search,
        start_date=effective_start,
        end_date=effective_end,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/api/v1/admin/campaigns",
    response_model=SuperAdminCampaignsResponse,
    summary="Admin Centralized Campaigns View",
    tags=["Autodialer Admin"],
)
async def get_admin_campaigns_endpoint(
    status: Optional[str] = Query(None, description="Filter by status (upcoming, ongoing, completed, deleted, all)"),
    search: Optional[str] = Query(None, description="Search by campaign name or description"),
    start_date: Optional[str] = Query(None, description="Filter campaigns from date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="Filter campaigns to date (YYYY-MM-DD)"),
    from_date: Optional[str] = Query(None, description="Alias for start_date"),
    to_date: Optional[str] = Query(None, description="Alias for end_date"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    auth_payload: Dict[str, Any] = Depends(require_admin_campaigns_access),
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Centralized campaign retrieval endpoint for tenant admins and authorized users.
    Isolates campaigns to the user's organization.
    """
    user_role = auth_payload.get("role")
    role_str = (user_role.value if hasattr(user_role, "value") else str(user_role or "")).lower()
    token_org_id = auth_payload.get("tenant_id") or auth_payload.get("org_id")

    if role_str in ["owner", "reviewer", OwnerRole.OWNER.value.lower(), OwnerRole.REVIEWER.value.lower()]:
        effective_org_id = int(token_org_id) if token_org_id else None
    else:
        if not token_org_id:
            raise UnauthorizedError("Missing organization identifier in token")
        effective_org_id = int(token_org_id)

    effective_start = start_date or from_date
    effective_end = end_date or to_date

    return await AutodialerService.get_super_admin_campaigns(
        master_db=master_db,
        status_filter=status,
        organization_id=effective_org_id,
        search=search,
        start_date=effective_start,
        end_date=effective_end,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/api/v1/admin/campaigns",
    response_model=CampaignResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create New Campaign",
    tags=["Autodialer Admin"],
)
async def create_campaign_endpoint(
    payload: CampaignCreate,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
    master_db: AsyncSession = Depends(get_master_db),
):
    return await AutodialerService.create_campaign(
        db=admin_ctx.db,
        name=payload.name,
        description=payload.description,
        campaign_type=payload.campaign_type,
        start_date=payload.start_date,
        end_date=payload.end_date,
        calling_hours_start=payload.calling_hours_start,
        calling_hours_end=payload.calling_hours_end,
        call_gap_seconds=payload.call_gap_seconds,
        assigned_user_ids=payload.assigned_user_ids,
        created_by=admin_ctx.user.id,
        group_id=payload.group_id,
        master_db=master_db,
        scope=admin_ctx.scope or "all",
        caller_user=admin_ctx.user,
        auto_dial_delay_seconds=payload.auto_dial_delay_seconds if payload.auto_dial_delay_seconds is not None else 5,
        wrap_up_timeout_seconds=payload.wrap_up_timeout_seconds if payload.wrap_up_timeout_seconds is not None else 30,
        allow_manual_skip=payload.allow_manual_skip if payload.allow_manual_skip is not None else True,
        send_whatsapp_templates=payload.send_whatsapp_templates,
        whatsapp_template_name=payload.whatsapp_template_name,
        whatsapp_language_code=payload.whatsapp_language_code,
        whatsapp_header_media_url=payload.whatsapp_header_media_url,
        whatsapp_meta_account_id=payload.whatsapp_meta_account_id,
        whatsapp_phone_number_id=payload.whatsapp_phone_number_id,
        whatsapp_access_token=payload.whatsapp_access_token,
        whatsapp_waba_id=payload.whatsapp_waba_id,
        whatsapp_api_version=payload.whatsapp_api_version,
        whatsapp_body_parameters=payload.whatsapp_body_parameters,
    )


# ==========================================
# CAMPAIGN FIELD TEMPLATES (STATIC ROUTES)
# ==========================================

@router.get(
    "/api/v1/admin/campaigns/field-templates",
    response_model=List[CampaignFieldTemplateResponse],
    summary="List Saved Column Templates",
    tags=["Autodialer Admin"],
)
async def get_campaign_field_templates_endpoint(
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    return await AutodialerService.get_campaign_field_templates(admin_ctx.db)


@router.post(
    "/api/v1/admin/campaigns/field-templates",
    response_model=CampaignFieldTemplateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create New Column Template",
    tags=["Autodialer Admin"],
)
async def create_campaign_field_template_endpoint(
    payload: CampaignFieldTemplateCreate,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    schema_data = [f.model_dump() for f in payload.fields_schema]
    return await AutodialerService.create_campaign_field_template(
        db=admin_ctx.db,
        name=payload.name,
        category=payload.category,
        fields_schema=schema_data,
    )


@router.get(
    "/api/v1/admin/campaigns/{id}",
    response_model=CampaignResponse,
    summary="Get Single Campaign Details",
    tags=["Autodialer Admin"],
)
async def get_campaign_endpoint(
    id: int,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    return await AutodialerService.get_campaign(admin_ctx.db, id)


@router.put(
    "/api/v1/admin/campaigns/{id}",
    response_model=CampaignResponse,
    summary="Update Campaign",
    tags=["Autodialer Admin"],
)
async def update_campaign_endpoint(
    id: int,
    payload: CampaignUpdate,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
    master_db: AsyncSession = Depends(get_master_db),
):
    updates = payload.model_dump(exclude_unset=True)
    return await AutodialerService.update_campaign(
        db=admin_ctx.db,
        campaign_id=id,
        updates=updates,
        master_db=master_db,
        scope=admin_ctx.scope or "all",
        caller_user=admin_ctx.user,
    )


@router.delete(
    "/api/v1/admin/campaigns/{id}",
    response_model=CampaignDeleteResponse,
    summary="Soft-Delete Campaign",
    tags=["Autodialer Admin"],
)
async def delete_campaign_endpoint(
    id: int,
    payload: CampaignDeleteRequest,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    return await AutodialerService.delete_campaign(
        db=admin_ctx.db,
        campaign_id=id,
        admin_user=admin_ctx.user,
        reason=payload.reason,
        notify_agents=payload.notify_agents,
    )





# ==========================================
# 2B. AGENT GROUPS APIS
# ==========================================

@router.post(
    "/api/v1/admin/agent-groups",
    response_model=AgentGroupSingleResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create Reusable Agent Group for Lead & Campaign Assignments",
    tags=["Autodialer Admin"],
)
async def create_agent_group_endpoint(
    payload: AgentGroupCreate,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
    master_db: AsyncSession = Depends(get_master_db),
):
    group_data = await AutodialerService.create_agent_group(
        db=admin_ctx.db,
        master_db=master_db,
        name=payload.name,
        description=payload.description,
        user_ids=payload.user_ids,
        caller_user=admin_ctx.user,
        scope=admin_ctx.scope or "all",
    )
    return AgentGroupSingleResponse(success=True, data=group_data)


@router.get(
    "/api/v1/admin/agent-groups",
    response_model=AgentGroupsListResponse,
    summary="List All Agent Groups",
    tags=["Autodialer Admin"],
)
async def list_agent_groups_endpoint(
    is_active: Optional[bool] = Query(None, description="Filter by active status"),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    groups = await AutodialerService.list_agent_groups(
        db=admin_ctx.db,
        scope=admin_ctx.scope or "all",
        caller_user=admin_ctx.user,
        is_active=is_active,
    )
    return AgentGroupsListResponse(success=True, total=len(groups), data=groups)


@router.get(
    "/api/v1/admin/agent-groups/{id}",
    response_model=AgentGroupSingleResponse,
    summary="Get Agent Group Details and Members",
    tags=["Autodialer Admin"],
)
async def get_agent_group_endpoint(
    id: int,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    group_data = await AutodialerService.get_agent_group(
        db=admin_ctx.db,
        group_id=id,
        scope=admin_ctx.scope or "all",
        caller_user=admin_ctx.user,
    )
    return AgentGroupSingleResponse(success=True, data=group_data)


@router.put(
    "/api/v1/admin/agent-groups/{id}",
    response_model=AgentGroupSingleResponse,
    summary="Update Agent Group and/or Members",
    tags=["Autodialer Admin"],
)
async def update_agent_group_endpoint(
    id: int,
    payload: AgentGroupUpdate,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
    master_db: AsyncSession = Depends(get_master_db),
):
    updates = payload.model_dump(exclude_unset=True)
    user_ids = updates.pop("user_ids", None)
    group_data = await AutodialerService.update_agent_group(
        db=admin_ctx.db,
        master_db=master_db,
        group_id=id,
        updates=updates,
        user_ids=user_ids,
        caller_user=admin_ctx.user,
        scope=admin_ctx.scope or "all",
    )
    return AgentGroupSingleResponse(success=True, data=group_data)


@router.delete(
    "/api/v1/admin/agent-groups/{id}",
    status_code=status.HTTP_200_OK,
    summary="Delete Agent Group",
    tags=["Autodialer Admin"],
)
async def delete_agent_group_endpoint(
    id: int,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    await AutodialerService.delete_agent_group(
        db=admin_ctx.db,
        group_id=id,
        caller_user=admin_ctx.user,
        scope=admin_ctx.scope or "all",
    )
    return {"success": True, "message": f"Agent group {id} deleted successfully"}


@router.post(
    "/api/v1/admin/campaigns/{id}/assign-group",
    response_model=AssignGroupToCampaignResponse,
    summary="Assign Agent Group to Campaign (and Optionally Reassign Leads)",
    tags=["Autodialer Admin"],
)
async def assign_group_to_campaign_endpoint(
    id: int,
    payload: AssignGroupToCampaignRequest,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
    master_db: AsyncSession = Depends(get_master_db),
):
    res = await AutodialerService.assign_group_to_campaign(
        db=admin_ctx.db,
        master_db=master_db,
        campaign_id=id,
        group_id=payload.group_id,
        reassign_existing_leads=payload.reassign_existing_leads,
        caller_user=admin_ctx.user,
        scope=admin_ctx.scope or "all",
    )
    return AssignGroupToCampaignResponse(**res)

@router.post(
    "/api/v1/admin/campaigns/{id}/reassign-stage-leads",
    response_model=CampaignReassignStageLeadsResponse,
    summary="Reassign Campaign Stage Leads to Employees",
    tags=["Autodialer Admin"],
)
async def reassign_campaign_stage_leads_endpoint(
    id: int,
    payload: CampaignReassignStageLeadsRequest,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
    master_db: AsyncSession = Depends(get_master_db),
):
    return await AutodialerService.reassign_campaign_stage_leads(
        db=admin_ctx.db,
        master_db=master_db,
        campaign_id=id,
        from_user_id=payload.from_user_id,
        to_user_id=payload.to_user_id,
        to_user_ids=payload.to_user_ids,
        stage_id=payload.stage_id,
        stage_ids=payload.stage_ids,
        target_stage_id=payload.target_stage_id,
        to_stage_id=payload.to_stage_id,
        target_status=payload.target_status,
        status=payload.status,
        lead_ids=payload.lead_ids,
        limit=payload.limit,
        release_reservations=payload.release_reservations,
        caller_user=admin_ctx.user,
        scope=admin_ctx.scope or "all",
    )


@router.post(
    "/api/v1/admin/campaigns/{id}/reassign-leads",
    response_model=CampaignReassignStageLeadsResponse,
    summary="Reassign Campaign Leads Between Agents (Alias)",
    tags=["Autodialer Admin"],
)
async def reassign_campaign_leads_endpoint(
    id: int,
    payload: CampaignReassignStageLeadsRequest,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
    master_db: AsyncSession = Depends(get_master_db),
):
    return await AutodialerService.reassign_campaign_stage_leads(
        db=admin_ctx.db,
        master_db=master_db,
        campaign_id=id,
        from_user_id=payload.from_user_id,
        to_user_id=payload.to_user_id,
        to_user_ids=payload.to_user_ids,
        stage_id=payload.stage_id,
        stage_ids=payload.stage_ids,
        target_stage_id=payload.target_stage_id,
        to_stage_id=payload.to_stage_id,
        target_status=payload.target_status,
        status=payload.status,
        lead_ids=payload.lead_ids,
        limit=payload.limit,
        release_reservations=payload.release_reservations,
        caller_user=admin_ctx.user,
        scope=admin_ctx.scope or "all",
    )


@router.get(
    "/api/v1/admin/campaigns/{id}/agents",
    response_model=CampaignAgentsResponse,
    summary="View All Agents Assigned to Campaign with Progress Stats",
    tags=["Autodialer Admin"],
)
async def get_campaign_agents_endpoint(
    id: int,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    return await AutodialerService.get_campaign_agents(
        db=admin_ctx.db,
        campaign_id=id,
        scope=admin_ctx.scope or "all",
        caller_user=admin_ctx.user,
    )


@router.get(
    "/api/v1/admin/campaigns/{id}/leads",
    response_model=Union[AdminLeadKanbanResponse, AdminLeadsListResponse],
    summary="Admin Views Leads in Campaign (Filter by Agent or Status)",
    tags=["Autodialer Admin"],
)
async def get_admin_campaign_leads_endpoint(
    id: int,
    user_id: Optional[int] = Query(None, description="Filter leads assigned to a specific user"),
    status: Optional[str] = Query(None, description="Filter by lead status"),
    view: str = Query("list", pattern=r"^(list|kanban)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    stage_id: Optional[int] = Query(None, description="Filter by lead stage ID"),
    tag_id: Optional[int] = Query(None, description="Filter by lead tag ID"),
    start_date: Optional[str] = Query(None, description="Filter leads from upload date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="Filter leads to upload date (YYYY-MM-DD)"),
    from_date: Optional[str] = Query(None, description="Alias for start_date"),
    to_date: Optional[str] = Query(None, description="Alias for end_date"),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("view_leads")),
):
    effective_start = start_date or from_date
    effective_end = end_date or to_date
    return await AutodialerService.get_admin_campaign_leads(
        db=admin_ctx.db,
        campaign_id=id,
        user_id=user_id,
        status_filter=status,
        view=view,
        page=page,
        page_size=page_size,
        scope=admin_ctx.scope or "all",
        caller_user=admin_ctx.user,
        stage_id=stage_id,
        tag_id=tag_id,
        start_date=effective_start,
        end_date=effective_end,
    )


# ==========================================
# 3. ADMIN APIS: LEAD UPLOAD & ROUND-ROBIN
# ==========================================

@router.post(
    "/api/v1/admin/campaigns/{id}/leads/detect-columns",
    response_model=DetectColumnsResponse,
    summary="Step 1: Scan & Suggest Column Mapping",
    tags=["Autodialer Admin"],
)
async def detect_columns_endpoint(
    id: int,
    file: UploadFile = File(...),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    file_bytes = await file.read()
    return await AutodialerService.stage_upload(
        campaign_id=id,
        filename=file.filename or "upload.csv",
        file_bytes=file_bytes,
        user_id=admin_ctx.user.id,
    )


@router.post(
    "/api/v1/admin/campaigns/{id}/leads/confirm-upload",
    response_model=UploadSummaryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Step 2: Confirm Mapping & Round-Robin Distribute Leads",
    tags=["Autodialer Admin"],
)
async def confirm_upload_endpoint(
    id: int,
    payload: ConfirmUploadRequest,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
    master_db: AsyncSession = Depends(get_master_db),
):
    return await AutodialerService.confirm_upload(
        db=admin_ctx.db,
        campaign_id=id,
        upload_token=payload.upload_token,
        confirmed_mapping=payload.confirmed_mapping,
        skip_duplicates=payload.skip_duplicates,
        master_db=master_db,
        scope=admin_ctx.scope or "all",
        caller_user=admin_ctx.user,
    )


# ==========================================
# CAMPAIGN CUSTOM FIELDS & CONFIGURATION
# ==========================================

@router.get(
    "/api/v1/admin/campaigns/{id}/fields",
    response_model=List[CampaignFieldResponse],
    summary="Get Custom Columns Configured for Campaign",
    tags=["Autodialer Admin"],
)
async def get_campaign_fields_endpoint(
    id: int,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    return await AutodialerService.get_campaign_fields(admin_ctx.db, id)


@router.put(
    "/api/v1/admin/campaigns/{id}/fields",
    response_model=List[CampaignFieldResponse],
    summary="Define/Update Custom Columns for Campaign",
    tags=["Autodialer Admin"],
)
async def update_campaign_fields_endpoint(
    id: int,
    payload: CampaignFieldsBulkUpdate,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    fields_data = [f.model_dump() for f in payload.fields]
    return await AutodialerService.update_campaign_fields(admin_ctx.db, id, fields_data)


@router.get(
    "/api/v1/admin/campaigns/{id}/fields/recommendations",
    response_model=CampaignRecommendationsResponse,
    summary="Get Recommended Column Schemas from Past Campaigns and Templates",
    tags=["Autodialer Admin"],
)
async def get_field_recommendations_endpoint(
    id: int,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    return await AutodialerService.get_field_recommendations(admin_ctx.db, current_campaign_id=id)


@router.post(
    "/api/v1/admin/campaigns/{id}/fields/copy",
    response_model=List[CampaignFieldResponse],
    summary="Copy Columns from another Campaign or Template",
    tags=["Autodialer Admin"],
)
async def copy_campaign_fields_endpoint(
    id: int,
    payload: CopyFieldsRequest,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    return await AutodialerService.copy_campaign_fields(
        db=admin_ctx.db,
        target_campaign_id=id,
        source_campaign_id=payload.source_campaign_id,
        template_id=payload.template_id,
    )


# ==========================================
# CAMPAIGN EXCEL TEMPLATE & DATA IMPORT
# ==========================================

@router.get(
    "/api/v1/admin/campaigns/{id}/leads/template",
    summary="Download Dynamic Excel Template for Campaign (.xlsx)",
    tags=["Autodialer Admin"],
)
async def download_leads_template_endpoint(
    id: int,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    excel_bytes = await AutodialerService.generate_leads_excel_template(admin_ctx.db, id)
    return Response(
        content=excel_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": f'attachment; filename="leads_template_campaign_{id}.xlsx"',
        },
    )


@router.post(
    "/api/v1/admin/campaigns/{id}/leads/validate-excel",
    response_model=ExcelValidationResponse,
    summary="Dry-Run: Validate Uploaded Excel Columns & Rows Against Campaign Schema",
    tags=["Autodialer Admin"],
)
async def validate_leads_excel_endpoint(
    id: int,
    file: UploadFile = File(...),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
):
    file_bytes = await file.read()
    return await AutodialerService.validate_leads_excel(
        db=admin_ctx.db,
        campaign_id=id,
        file_bytes=file_bytes,
        filename=file.filename or "leads.xlsx",
    )


@router.post(
    "/api/v1/admin/campaigns/{id}/leads/import-excel",
    response_model=ImportLeadsResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Import Leads from Excel/CSV with Dynamic Custom Columns & Round-Robin",
    tags=["Autodialer Admin"],
)
async def import_leads_excel_endpoint(
    id: int,
    file: UploadFile = File(...),
    skip_duplicates: bool = Form(True),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_campaigns")),
    master_db: AsyncSession = Depends(get_master_db),
):
    file_bytes = await file.read()
    return await AutodialerService.import_leads_excel(
        db=admin_ctx.db,
        campaign_id=id,
        file_bytes=file_bytes,
        filename=file.filename or "leads.xlsx",
        skip_duplicates=skip_duplicates,
        master_db=master_db,
        scope=admin_ctx.scope or "all",
        caller_user=admin_ctx.user,
    )


# ==========================================
# 4. ADMIN APIS: USER PERMISSIONS
# ==========================================

@router.get(
    "/api/v1/admin/autodialer/users/{id}/permissions",
    response_model=UserPermissionsResponse,
    summary="Get User Autodialer Permissions",
    tags=["Autodialer Admin"],
)
async def get_user_permissions_endpoint(
    id: int,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_autodialer_settings")),
):
    return await AutodialerService.get_user_permissions(admin_ctx.db, id)


@router.put(
    "/api/v1/admin/autodialer/users/{id}/permissions",
    response_model=UserPermissionsResponse,
    summary="Update User Autodialer Permissions",
    tags=["Autodialer Admin"],
)
async def update_user_permissions_endpoint(
    id: int,
    payload: UserPermissionsUpdate,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_autodialer_settings")),
):
    updates = payload.model_dump(exclude_unset=True)
    return await AutodialerService.update_user_permissions(
        admin_ctx.db, id, updates, caller_user=admin_ctx.user
    )


# ==========================================
# 5. AGENT APIS: STATUS & CONFIGURATION (/ME)
# ==========================================

@router.get(
    "/api/v1/autodialer/me",
    response_model=AutodialerMeResponse,
    summary="Agent Eligibility, Dialer Permissions & Effective Config",
    tags=["Autodialer Agent"],
)
async def get_me_endpoint(
    campaign_id: Optional[int] = Query(None, description="Optional campaign ID to include campaign-level overrides"),
    payload: dict = Depends(require_full_access_token),
    master_db: AsyncSession = Depends(get_master_db),
    tenant_db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    org_id = int(payload.get("tenant_id") or payload.get("org_id") or 0)
    return await AutodialerService.get_me(
        tenant_db=tenant_db,
        master_db=master_db,
        user=current_user,
        campaign_id=campaign_id,
        org_id=org_id,
    )


# ==========================================
# 6. AGENT APIS: CAMPAIGNS & LEADS
# ==========================================

@router.get(
    "/api/v1/autodialer/campaigns",
    response_model=Union[CampaignKanbanResponse, AgentCampaignsListResponse],
    summary="Agent Views Assigned Campaigns (Supports Kanban)",
    tags=["Autodialer Agent"],
)
async def get_agent_campaigns_endpoint(
    view: str = Query("list", pattern=r"^(list|kanban)$"),
    campaign_type: Optional[str] = Query(None),
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await AutodialerService.get_agent_campaigns(
        agent_ctx.db, agent_ctx.user, view=view, campaign_type=campaign_type
    )


@router.get(
    "/api/v1/autodialer/campaigns/{id}",
    response_model=AgentCampaignItem,
    summary="Agent Views Single Assigned Campaign Details & Pacing Policies",
    tags=["Autodialer Agent"],
)
async def get_agent_campaign_by_id_endpoint(
    id: int,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await AutodialerService.get_agent_campaign_by_id(agent_ctx.db, agent_ctx.user, id)


@router.get(
    "/api/v1/autodialer/leads",
    response_model=Union[LeadKanbanResponse, LeadsListResponse],
    summary="Agent Views Assigned Leads Campaign-Wise or Across All Campaigns (Supports Kanban)",
    tags=["Autodialer Agent"],
)
async def get_agent_leads_endpoint(
    campaign_id: Optional[int] = Query(None),
    campaign_type: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    stage_id: Optional[str] = Query(None),
    tag_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    view: str = Query("list", pattern=r"^(list|kanban)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await AutodialerService.get_agent_leads(
        db=agent_ctx.db,
        agent=agent_ctx.user,
        campaign_id=campaign_id,
        campaign_type=campaign_type,
        status_filter=status,
        stage_id=stage_id,
        tag_id=tag_id,
        search=search,
        view=view,
        page=page,
        page_size=page_size,
    )


# ==========================================
# 7. AGENT APIS: SESSION MANAGEMENT
# ==========================================

@router.post(
    "/api/v1/autodialer/sessions",
    response_model=SessionCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Auto-start Dialing Session (Idempotent per user and campaign)",
    tags=["Autodialer Agent"],
)
async def start_session_endpoint(
    payload: SessionCreateRequest,
    response: Response,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    res = await AutodialerService.start_session(
        db=agent_ctx.db, agent=agent_ctx.user, campaign_id=payload.campaign_id
    )
    if res.get("already_running"):
        response.status_code = status.HTTP_200_OK
    return res


@router.post(
    "/api/v1/autodialer/sessions/{id}/heartbeat",
    response_model=HeartbeatResponse,
    summary="Extension Heartbeat",
    tags=["Autodialer Agent"],
)
async def session_heartbeat_endpoint(
    id: int,
    payload: Optional[HeartbeatRequest] = None,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    dev_info = payload.model_dump(exclude_none=True) if payload else {}
    return await AutodialerService.heartbeat(
        db=agent_ctx.db,
        session_id=id,
        agent=agent_ctx.user,
        device_info=dev_info,
    )


@router.get(
    "/api/v1/autodialer/sessions/active",
    response_model=ActiveSessionSyncResponse,
    summary="Sync / Restore Active Session State",
    tags=["Autodialer Agent"],
)
async def get_active_session_endpoint(
    campaign_id: Optional[int] = Query(None),
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await AutodialerService.sync_active_session(
        db=agent_ctx.db, agent=agent_ctx.user, campaign_id=campaign_id
    )


@router.post(
    "/api/v1/autodialer/sessions/{id}/action",
    response_model=SessionActionResponse,
    summary="Pause / Resume / Stop Session",
    tags=["Autodialer Agent"],
)
async def session_action_endpoint(
    id: int,
    payload: SessionActionRequest,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await AutodialerService.handle_session_action(
        db=agent_ctx.db,
        session_id=id,
        agent=agent_ctx.user,
        action=payload.action,
        reason=payload.reason,
        notes=payload.notes,
    )


# ==========================================
# 8. AGENT APIS: LEAD CHECKOUT & CALL LOG
# ==========================================

@router.post(
    "/api/v1/autodialer/sessions/{id}/next-lead",
    response_model=NextLeadResponse,
    summary="Checkout Next Lead (FOR UPDATE SKIP LOCKED)",
    tags=["Autodialer Agent"],
)
async def get_next_lead_endpoint(
    id: int,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await AutodialerService.get_next_lead(
        db=agent_ctx.db, session_id=id, agent=agent_ctx.user
    )


@router.post(
    "/api/v1/autodialer/sessions/{id}/call-log",
    response_model=CallLogResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Log Call Attempt Outcome (10s Rule & Sub-Reasons)",
    tags=["Autodialer Agent"],
)
async def log_call_endpoint(
    id: int,
    payload: CallLogCreateRequest,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await AutodialerService.log_call_outcome(
        db=agent_ctx.db,
        session_id=id,
        agent=agent_ctx.user,
        lead_id=payload.lead_id,
        reservation_id=payload.reservation_id,
        system_call_id=payload.system_call_id,
        call_category=payload.call_category,
        call_sub_reason=payload.call_sub_reason,
        system_detected_outcome=payload.system_detected_outcome,
        duration_seconds=payload.duration_seconds,
        disposition=payload.disposition,
        notes=payload.notes,
        callback_requested_at=payload.callback_requested_at,
        call_started_at=payload.call_started_at,
        call_ended_at=payload.call_ended_at,
        duration_source=payload.duration_source,
        not_placed_reason=payload.not_placed_reason,
        ring_seconds=payload.ring_seconds,
        operator_name=payload.operator_name,
        signals=payload.signals,
        outcome_source=payload.outcome_source,
    )


# ==========================================
# 9. PENDING OUTCOMES & DISPOSITIONS
# ==========================================

@router.get(
    "/api/v1/autodialer/me/pending-dispositions",
    response_model=PendingDispositionsResponse,
    summary="List connected calls awaiting disposition for current agent",
    tags=["Autodialer Agent"],
)
async def get_pending_dispositions_endpoint(
    campaign_id: Optional[int] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await AutodialerService.get_pending_dispositions(
        db=agent_ctx.db,
        agent=agent_ctx.user,
        campaign_id=campaign_id,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/api/v1/autodialer/call-logs/{id}/disposition",
    summary="Set outcome/disposition for pending connected call",
    tags=["Autodialer Agent"],
)
async def set_disposition_endpoint(
    id: int,
    payload: SetDispositionRequest,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await AutodialerService.set_call_disposition(
        db=agent_ctx.db,
        call_log_id=id,
        agent=agent_ctx.user,
        disposition=payload.disposition,
        notes=payload.notes,
        callback_requested_at=payload.callback_requested_at,
    )


# ==========================================
# 9B. AGENT APIS: LEAD STAGES, TAGS, REMARKS & TIMELINE
# ==========================================

@router.get(
    "/api/v1/autodialer/lead-stages",
    response_model=LeadStagesListResponse,
    summary="Get Active Lead Stages for Agent Dropdown",
    tags=["Autodialer Agent"],
)
async def get_agent_lead_stages_endpoint(
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    stages = await LeadStageService.get_active_stages(agent_ctx.db)
    return LeadStagesListResponse(success=True, data=stages)


@router.get(
    "/api/v1/autodialer/campaigns/{id}/lead-stage-counts",
    summary="Get Agent Lead Counts per Stage for Campaign",
    tags=["Autodialer Agent"],
)
async def get_agent_campaign_lead_stage_counts_endpoint(
    id: int,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    stages = await LeadStageService.get_active_stages(agent_ctx.db)
    stmt = (
        select(Lead.stage_id, func.count(Lead.id))
        .where(Lead.campaign_id == id, Lead.assigned_user_id == agent_ctx.user.id)
        .group_by(Lead.stage_id)
    )
    res = await agent_ctx.db.execute(stmt)
    counts = {row[0]: row[1] for row in res.all()}
    data = [
        {
            "stage_id": s.id,
            "stage_name": s.name,
            "color": s.color_hex,
            "behavior": s.behavior,
            "count": counts.get(s.id, 0),
        }
        for s in stages
    ]
    total_leads = sum(counts.values())
    return {"success": True, "campaign_id": id, "total": total_leads, "stages": data}


@router.get(
    "/api/v1/autodialer/lead-stage-counts",
    summary="Get Agent Lead Counts per Stage (Query Param Endpoint)",
    tags=["Autodialer Agent"],
)
async def get_agent_lead_stage_counts_query_endpoint(
    campaign_id: Optional[int] = Query(None),
    campaign_type: Optional[str] = Query(None),
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    stages = await LeadStageService.get_active_stages(agent_ctx.db)
    stmt = (
        select(Lead.stage_id, func.count(Lead.id))
        .join(Campaign, Lead.campaign_id == Campaign.id)
        .where(Lead.assigned_user_id == agent_ctx.user.id)
    )
    if campaign_id is not None:
        stmt = stmt.where(Lead.campaign_id == campaign_id)
    else:
        stmt = stmt.where(
            Campaign.deleted_at.is_(None),
            Campaign.status != CampaignStatus.DELETED.value,
        )
    if campaign_type and campaign_type.strip():
        stmt = stmt.where(Campaign.campaign_type == campaign_type.strip().lower())
    stmt = stmt.group_by(Lead.stage_id)
    res = await agent_ctx.db.execute(stmt)
    counts = {row[0]: row[1] for row in res.all()}
    data = [
        {
            "stage_id": s.id,
            "stage_name": s.name,
            "color": s.color_hex,
            "behavior": s.behavior,
            "count": counts.get(s.id, 0),
        }
        for s in stages
    ]
    total_leads = sum(counts.values())
    return {"success": True, "campaign_id": campaign_id, "total": total_leads, "stages": data}


@router.get(
    "/api/v1/autodialer/leads/{id}",
    response_model=LeadViewResponse,
    summary="Get Detailed Lead View for Agent",
    tags=["Autodialer Agent"],
)
async def get_agent_lead_detail_endpoint(
    id: int,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    lead_view = await LeadStageService.get_unified_lead_view(agent_ctx.db, id, is_agent=True)
    if agent_ctx.user.role == UserRole.EMPLOYEE and lead_view.assigned_user_id != agent_ctx.user.id:
        raise ForbiddenError("You do not have access to view this lead.", code="FORBIDDEN")
    return LeadViewResponse(success=True, data=lead_view)


@router.post(
    "/api/v1/autodialer/leads/{id}/log-call",
    response_model=LeadManualCallResponse,
    summary="Log Manual / On-Demand Call on Lead (General Campaigns & Direct Calling)",
    tags=["Autodialer Agent"],
)
@router.post(
    "/api/v1/autodialer/leads/{id}/call",
    response_model=LeadManualCallResponse,
    summary="Log Manual / On-Demand Call on Lead (Alias)",
    tags=["Autodialer Agent"],
)
async def log_manual_lead_call_endpoint(
    id: int,
    payload: Optional[LeadManualCallRequest] = None,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    p = payload or LeadManualCallRequest()
    return await AutodialerService.log_manual_lead_call(
        db=agent_ctx.db,
        lead_id=id,
        agent=agent_ctx.user,
        call_category=p.call_category,
        call_sub_reason=p.call_sub_reason,
        duration_seconds=p.duration_seconds,
        disposition=p.disposition,
        notes=p.notes,
        callback_requested_at=p.callback_requested_at,
        stage_id=p.stage_id,
    )


@router.patch(
    "/api/v1/autodialer/leads/{id}/stage",
    response_model=LeadStageTransitionResponse,
    summary="Transition Lead to New Stage (Agent)",
    tags=["Autodialer Agent"],
)
async def agent_transition_lead_stage_endpoint(
    id: int,
    payload: LeadStageTransitionRequest,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await LeadStageService.transition_lead(
        db=agent_ctx.db,
        lead_id=id,
        target_stage_id=payload.stage_id,
        notes=payload.notes,
        remark=payload.remark,
        callback_at=payload.callback_at,
        actor_user=agent_ctx.user,
    )


@router.post(
    "/api/v1/autodialer/leads/{id}/tags",
    summary="Attach Tags to Lead (Agent)",
    tags=["Autodialer Agent"],
)
async def agent_attach_tags_endpoint(
    id: int,
    payload: LeadTagAttachRequest,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    tags = await LeadStageService.attach_tags_to_lead(
        db=agent_ctx.db,
        lead_id=id,
        tag_names=payload.tag_names,
        tag_ids=payload.tag_ids,
        user=agent_ctx.user,
    )
    return {"success": True, "lead_id": id, "tags": tags}


@router.delete(
    "/api/v1/autodialer/leads/{id}/tags/{tag_id}",
    summary="Detach Tag from Lead (Agent)",
    tags=["Autodialer Agent"],
)
async def agent_detach_tag_endpoint(
    id: int,
    tag_id: int,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    detached = await LeadStageService.detach_tag_from_lead(
        db=agent_ctx.db,
        lead_id=id,
        tag_id=tag_id,
        user=agent_ctx.user,
    )
    return {"success": True, "lead_id": id, "detached": detached}


@router.get(
    "/api/v1/autodialer/leads/{id}/remarks",
    response_model=LeadRemarksListResponse,
    summary="Get Lead Remarks (Agent)",
    tags=["Autodialer Agent"],
)
async def agent_get_lead_remarks_endpoint(
    id: int,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    lead = await agent_ctx.db.scalar(select(Lead).where(Lead.id == id))
    if not lead:
        raise NotFoundError(f"Lead with ID {id} not found.", code="LEAD_NOT_FOUND")
    if agent_ctx.user.role == UserRole.EMPLOYEE and lead.assigned_user_id != agent_ctx.user.id:
        raise ForbiddenError("You do not have access to view remarks for this lead.", code="FORBIDDEN")
    remarks = await LeadStageService.get_lead_remarks(agent_ctx.db, id)
    return LeadRemarksListResponse(success=True, data=remarks)


@router.post(
    "/api/v1/autodialer/leads/{id}/remarks",
    response_model=LeadRemarkResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add Remark to Lead (Agent)",
    tags=["Autodialer Agent"],
)
async def agent_add_lead_remark_endpoint(
    id: int,
    payload: LeadRemarkCreate,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await LeadStageService.add_remark(
        db=agent_ctx.db,
        lead_id=id,
        remark=payload.remark,
        user=agent_ctx.user,
    )


@router.get(
    "/api/v1/autodialer/leads/{id}/timeline",
    response_model=LeadTimelineResponse,
    summary="Get Unified Activity Timeline for Lead (Agent)",
    tags=["Autodialer Agent"],
)
async def agent_get_lead_timeline_endpoint(
    id: int,
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    lead = await agent_ctx.db.scalar(select(Lead).where(Lead.id == id))
    if not lead:
        raise NotFoundError(f"Lead with ID {id} not found.", code="LEAD_NOT_FOUND")
    if agent_ctx.user.role == UserRole.EMPLOYEE and lead.assigned_user_id != agent_ctx.user.id:
        raise ForbiddenError("You do not have access to view this lead's timeline.", code="FORBIDDEN")
    return await LeadStageService.get_lead_timeline(agent_ctx.db, id)


# ==========================================
# 10. SCHEDULE FOR EXTENSION
# ==========================================

@router.get(
    "/api/v1/autodialer/schedule",
    response_model=ScheduleResponse,
    summary="Calling schedule for LeadLens Extension",
    tags=["Autodialer Agent"],
)
async def get_schedule_endpoint(
    days: int = Query(7, ge=1, le=14),
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await AutodialerService.get_schedule(
        db=agent_ctx.db,
        agent=agent_ctx.user,
        days=days,
    )


# ==========================================
# 11. REPORTS FOR LEADLENS APP & WEB PORTAL
# ==========================================

@router.get(
    "/api/v1/admin/autodialer/report",
    response_model=AutodialerReportResponse,
    summary="Admin Auto-dialer Overview Report",
    tags=["Autodialer Admin"],
)
@router.get(
    "/api/v1/autodialer/report",
    response_model=AutodialerReportResponse,
    summary="Auto-dialer Overview Report",
    tags=["Autodialer Admin"],
)
@router.get(
    "/api/v1/autodialer/reports",
    response_model=AutodialerReportResponse,
    include_in_schema=False,
)
async def get_admin_autodialer_report_endpoint(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[date] = Query(None, alias="from", description="Start date (YYYY-MM-DD)"),
    to_date: Optional[date] = Query(None, alias="to", description="End date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    employee_id: Optional[int] = Query(None, description="Filter by employee user ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("view_dialer_activity")),
):
    return await AutodialerService.get_autodialer_report(
        db=admin_ctx.db,
        agent=admin_ctx.user,
        from_date=from_date,
        to_date=to_date,
        preset=range,
        campaign_id=campaign_id,
        employee_id=employee_id,
        designation_id=designation_id,
        allowed_user_ids=admin_ctx.allowed_user_ids,
        is_admin=True,
    )


@router.get(
    "/api/v1/autodialer/me/report",
    response_model=AutodialerReportResponse,
    summary="Agent Auto-dialer Report for LeadLens App",
    tags=["Autodialer Agent"],
)
async def get_autodialer_report_endpoint(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[date] = Query(None, alias="from"),
    to_date: Optional[date] = Query(None, alias="to"),
    campaign_id: Optional[int] = Query(None, description="Optional campaign ID filter"),
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    return await AutodialerService.get_autodialer_report(
        db=agent_ctx.db,
        agent=agent_ctx.user,
        from_date=from_date,
        to_date=to_date,
        preset=range,
        campaign_id=campaign_id,
        is_admin=False,
    )


@router.get(
    "/api/v1/admin/autodialer/warrior-performance",
    response_model=WarriorPerformanceReportResponse,
    summary="Admin Warrior Performance Report",
    tags=["Autodialer Admin"],
)
@router.get(
    "/api/v1/admin/autodialer/warriors",
    response_model=WarriorPerformanceReportResponse,
    include_in_schema=False,
)
async def get_admin_warrior_performance_endpoint(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[date] = Query(None, alias="from", description="Start date (YYYY-MM-DD)"),
    to_date: Optional[date] = Query(None, alias="to", description="End date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    status: Optional[str] = Query(None, description="Filter by status: all, active, inactive"),
    search: Optional[str] = Query(None, description="Search employee name, email, or phone"),
    sort_by: str = Query("connected_calls", description="Sort by field"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("view_dialer_activity")),
):
    return await AutodialerService.get_warrior_performance_report(
        db=admin_ctx.db,
        from_date=from_date,
        to_date=to_date,
        preset=range,
        campaign_id=campaign_id,
        designation_id=designation_id,
        status=status,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
        allowed_user_ids=admin_ctx.allowed_user_ids,
    )


@router.get(
    "/api/v1/admin/autodialer/warrior-performance/export",
    summary="Export Admin Warrior Performance Report as CSV",
    tags=["Autodialer Admin"],
)
@router.get(
    "/api/v1/admin/autodialer/warriors/export",
    include_in_schema=False,
)
async def export_admin_warrior_performance_endpoint(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[date] = Query(None, alias="from", description="Start date (YYYY-MM-DD)"),
    to_date: Optional[date] = Query(None, alias="to", description="End date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    status: Optional[str] = Query(None, description="Filter by status: all, active, inactive"),
    search: Optional[str] = Query(None, description="Search employee name, email, or phone"),
    sort_by: str = Query("connected_calls", description="Sort by field"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("view_dialer_activity")),
):
    content_io, headers = await AutodialerService.export_warrior_performance_report(
        db=admin_ctx.db,
        from_date=from_date,
        to_date=to_date,
        preset=range,
        campaign_id=campaign_id,
        designation_id=designation_id,
        status=status,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        allowed_user_ids=admin_ctx.allowed_user_ids,
    )
    return StreamingResponse(
        content_io,
        headers=headers,
        media_type="text/csv; charset=utf-8",
    )


@router.get(
    "/api/v1/admin/autodialer/sessions-pauses",
    response_model=SessionsPausesReportResponse,
    summary="Get Admin Sessions & Pauses Report (Tab 3)",
    tags=["Autodialer Admin"],
)
@router.get(
    "/api/v1/admin/autodialer/sessions",
    response_model=SessionsPausesReportResponse,
    include_in_schema=False,
)
async def get_admin_sessions_pauses_endpoint(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[date] = Query(None, alias="from", description="Start date (YYYY-MM-DD)"),
    to_date: Optional[date] = Query(None, alias="to", description="End date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    user_id: Optional[int] = Query(None, description="Filter by employee/warrior ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    status: Optional[str] = Query(None, description="Filter by session status: all, completed, paused, in_progress, abandoned"),
    search: Optional[str] = Query(None, description="Search employee name, campaign, pause reason"),
    sort_by: str = Query("date", description="Sort by: date, session_duration, call_attempts, connected_calls, paused_time, pauses"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("view_dialer_activity")),
):
    return await AutodialerService.get_sessions_pauses_report(
        db=admin_ctx.db,
        from_date=from_date,
        to_date=to_date,
        preset=range,
        campaign_id=campaign_id,
        user_id=user_id,
        designation_id=designation_id,
        status=status,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
        allowed_user_ids=admin_ctx.allowed_user_ids,
    )


@router.get(
    "/api/v1/admin/autodialer/sessions-pauses/export",
    summary="Export Admin Sessions & Pauses Report as CSV",
    tags=["Autodialer Admin"],
)
@router.get(
    "/api/v1/admin/autodialer/sessions/export",
    include_in_schema=False,
)
async def export_admin_sessions_pauses_endpoint(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[date] = Query(None, alias="from", description="Start date (YYYY-MM-DD)"),
    to_date: Optional[date] = Query(None, alias="to", description="End date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    user_id: Optional[int] = Query(None, description="Filter by employee/warrior ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    status: Optional[str] = Query(None, description="Filter by session status: all, completed, paused, in_progress, abandoned"),
    search: Optional[str] = Query(None, description="Search employee name, campaign, pause reason"),
    sort_by: str = Query("date", description="Sort by: date, session_duration, call_attempts, connected_calls, paused_time, pauses"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("view_dialer_activity")),
):
    content_io, headers = await AutodialerService.export_sessions_pauses_report(
        db=admin_ctx.db,
        from_date=from_date,
        to_date=to_date,
        preset=range,
        campaign_id=campaign_id,
        user_id=user_id,
        designation_id=designation_id,
        status=status,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        allowed_user_ids=admin_ctx.allowed_user_ids,
    )
    return StreamingResponse(
        content_io,
        headers=headers,
        media_type="text/csv; charset=utf-8",
    )


@router.get(
    "/api/v1/admin/autodialer/lead-outcomes",
    response_model=LeadOutcomesReportResponse,
    summary="Get Admin Lead Outcomes Report (Tab 4)",
    tags=["Autodialer Admin"],
)
@router.get(
    "/api/v1/admin/autodialer/outcomes",
    response_model=LeadOutcomesReportResponse,
    include_in_schema=False,
)
async def get_admin_lead_outcomes_endpoint(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[date] = Query(None, alias="from", description="Start date (YYYY-MM-DD)"),
    to_date: Optional[date] = Query(None, alias="to", description="End date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    user_id: Optional[int] = Query(None, description="Filter by employee/warrior ID"),
    employee_id: Optional[int] = Query(None, description="Filter by employee/warrior ID (alias)"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    outcome: Optional[str] = Query(None, description="Filter by call outcome: all, connected, no_answer, busy, not_interested, callback, invalid_number, other"),
    search: Optional[str] = Query(None, description="Search lead name, phone number, campaign, employee"),
    sort_by: str = Query("date", description="Sort by: date, call_duration, outcome, lead_status, lead_name"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("view_dialer_activity")),
):
    target_user_id = user_id if user_id is not None else employee_id
    return await AutodialerService.get_lead_outcomes_report(
        db=admin_ctx.db,
        from_date=from_date,
        to_date=to_date,
        preset=range,
        campaign_id=campaign_id,
        user_id=target_user_id,
        designation_id=designation_id,
        outcome=outcome,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
        allowed_user_ids=admin_ctx.allowed_user_ids,
    )


@router.get(
    "/api/v1/admin/autodialer/lead-outcomes/export",
    summary="Export Admin Lead Outcomes Report as CSV",
    tags=["Autodialer Admin"],
)
@router.get(
    "/api/v1/admin/autodialer/outcomes/export",
    include_in_schema=False,
)
async def export_admin_lead_outcomes_endpoint(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[date] = Query(None, alias="from", description="Start date (YYYY-MM-DD)"),
    to_date: Optional[date] = Query(None, alias="to", description="End date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    user_id: Optional[int] = Query(None, description="Filter by employee/warrior ID"),
    employee_id: Optional[int] = Query(None, description="Filter by employee/warrior ID (alias)"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    outcome: Optional[str] = Query(None, description="Filter by call outcome: all, connected, no_answer, busy, not_interested, callback, invalid_number, other"),
    search: Optional[str] = Query(None, description="Search lead name, phone number, campaign, employee"),
    sort_by: str = Query("date", description="Sort by: date, call_duration, outcome, lead_status, lead_name"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("view_dialer_activity")),
):
    target_user_id = user_id if user_id is not None else employee_id
    content_io, headers = await AutodialerService.export_lead_outcomes_report(
        db=admin_ctx.db,
        from_date=from_date,
        to_date=to_date,
        preset=range,
        campaign_id=campaign_id,
        user_id=target_user_id,
        designation_id=designation_id,
        outcome=outcome,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        allowed_user_ids=admin_ctx.allowed_user_ids,
    )
    return StreamingResponse(
        content_io,
        headers=headers,
        media_type="text/csv; charset=utf-8",
    )

# ==========================================
# PAUSE REASONS MANAGEMENT (ADMIN & APP)
# ==========================================

@router.get(
    "/api/v1/admin/autodialer/pause-reasons",
    response_model=PauseReasonsListResponse,
    summary="List all pause reasons for the organization",
    tags=["Autodialer Admin"],
)
async def list_admin_pause_reasons_endpoint(
    include_inactive: bool = Query(True, description="Whether to include inactive pause reasons"),
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_autodialer_settings")),
):
    return await AutodialerService.get_pause_reasons(
        admin_ctx.db, include_inactive=include_inactive
    )


@router.post(
    "/api/v1/admin/autodialer/pause-reasons",
    response_model=PauseReasonResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new pause reason",
    tags=["Autodialer Admin"],
)
async def create_pause_reason_endpoint(
    payload: PauseReasonCreate,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_autodialer_settings")),
):
    return await AutodialerService.create_pause_reason(
        admin_ctx.db, payload, current_user_id=admin_ctx.user.id
    )


@router.put(
    "/api/v1/admin/autodialer/pause-reasons/reorder",
    response_model=PauseReasonsListResponse,
    summary="Reorder pause reasons",
    tags=["Autodialer Admin"],
)
async def reorder_pause_reasons_endpoint(
    payload: PauseReasonReorderRequest,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_autodialer_settings")),
):
    return await AutodialerService.reorder_pause_reasons(admin_ctx.db, payload.ordered_ids)


@router.put(
    "/api/v1/admin/autodialer/pause-reasons/{id}",
    response_model=PauseReasonResponse,
    summary="Update a pause reason",
    tags=["Autodialer Admin"],
)
async def update_pause_reason_endpoint(
    id: int,
    payload: PauseReasonUpdate,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_autodialer_settings")),
):
    return await AutodialerService.update_pause_reason(admin_ctx.db, id, payload)


@router.delete(
    "/api/v1/admin/autodialer/pause-reasons/{id}",
    summary="Delete a pause reason",
    tags=["Autodialer Admin"],
)
async def delete_pause_reason_endpoint(
    id: int,
    admin_ctx: DialerUserContext = Depends(require_dialer_manager("manage_autodialer_settings")),
):
    return await AutodialerService.delete_pause_reason(admin_ctx.db, id)


@router.get(
    "/api/v1/autodialer/pause-reasons",
    response_model=AppPauseReasonsResponse,
    summary="Get active pause reasons for mobile and agent app",
    tags=["Autodialer Agent"],
)
async def get_app_pause_reasons_endpoint(
    agent_ctx: DialerUserContext = Depends(require_dialer_agent),
):
    """
    Returns all active pause reasons configured for the agent's organization.
    The mobile app displays these reasons in the Pause Call sheet/modal.
    """
    return await AutodialerService.get_app_pause_reasons(agent_ctx.db)

