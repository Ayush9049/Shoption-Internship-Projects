from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.dashboard.dependencies import (
    require_dashboard_access,
    require_autodialer_dashboard_access,
)
from app.modules.dashboard.schemas import (
    SummaryResponse,
    TrendResponse,
    OutcomesResponse,
    HourlyResponse,
    RatioRecoveryResponse,
    FiltersResponse,
    EmployeeRegistryResponse,
    AutodialerAnalyticsResponse,
    AutodialerAgentReportResponse,
    DashboardCallDrilldownResponse,
    ActiveAgentsDrilldownResponse,
    AutodialerCallDrilldownResponse,
    AutodialerWarriorDrilldownResponse,
    AutodialerLeadsDrilldownResponse,
)
from app.modules.autodialer.schemas import (
    WarriorPerformanceReportResponse,
    SessionsPausesReportResponse,
    LeadOutcomesReportResponse,
)
from app.modules.autodialer.service import AutodialerService
from app.modules.dashboard import service

router = APIRouter(prefix="/admin/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=SummaryResponse, summary="Get main dashboard KPI summary and sparkline series")
async def get_summary(
    from_date: str = Query(..., alias="from", description="Start date YYYY-MM-DD (org local)"),
    to_date: str = Query(..., alias="to", description="End date YYYY-MM-DD (org local)"),
    designation_id: Optional[int] = Query(None),
    manager_id: Optional[int] = Query(None),
    user_id: Optional[int] = Query(None),
    ctx=Depends(require_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_dashboard_summary(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        from_str=from_date,
        to_str=to_date,
        designation_id=designation_id,
        manager_id=manager_id,
        user_id=user_id,
    )


@router.get("/trend", response_model=TrendResponse, summary="Get call volume or talk time trend breakdown")
async def get_trend(
    from_date: str = Query(..., alias="from", description="Start date YYYY-MM-DD (org local)"),
    to_date: str = Query(..., alias="to", description="End date YYYY-MM-DD (org local)"),
    metric: str = Query("calls", pattern="^(calls|talk_time)$"),
    designation_id: Optional[int] = Query(None),
    manager_id: Optional[int] = Query(None),
    user_id: Optional[int] = Query(None),
    ctx=Depends(require_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_dashboard_trend(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        from_str=from_date,
        to_str=to_date,
        metric=metric,
        designation_id=designation_id,
        manager_id=manager_id,
        user_id=user_id,
    )


@router.get("/outcomes", response_model=OutcomesResponse, summary="Get call outcomes distribution")
async def get_outcomes(
    from_date: str = Query(..., alias="from", description="Start date YYYY-MM-DD (org local)"),
    to_date: str = Query(..., alias="to", description="End date YYYY-MM-DD (org local)"),
    call_filter: str = Query("all", pattern="^(all|incoming|outgoing|missed|dropped)$"),
    designation_id: Optional[int] = Query(None),
    manager_id: Optional[int] = Query(None),
    user_id: Optional[int] = Query(None),
    ctx=Depends(require_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_dashboard_outcomes(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        from_str=from_date,
        to_str=to_date,
        call_filter=call_filter,
        designation_id=designation_id,
        manager_id=manager_id,
        user_id=user_id,
    )


@router.get("/hourly", response_model=HourlyResponse, summary="Get 24-hour distribution of calls/talk-time/avg-duration")
async def get_hourly(
    from_date: str = Query(..., alias="from", description="Start date YYYY-MM-DD (org local)"),
    to_date: str = Query(..., alias="to", description="End date YYYY-MM-DD (org local)"),
    metric: str = Query("calls", pattern="^(calls|talk_time|avg)$"),
    designation_id: Optional[int] = Query(None),
    manager_id: Optional[int] = Query(None),
    user_id: Optional[int] = Query(None),
    ctx=Depends(require_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_dashboard_hourly(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        from_str=from_date,
        to_str=to_date,
        metric=metric,
        designation_id=designation_id,
        manager_id=manager_id,
        user_id=user_id,
    )


@router.get("/ratio-recovery", response_model=RatioRecoveryResponse, summary="Get call direction ratio and missed call recovery analytics")
async def get_ratio_recovery(
    from_date: str = Query(..., alias="from", description="Start date YYYY-MM-DD (org local)"),
    to_date: str = Query(..., alias="to", description="End date YYYY-MM-DD (org local)"),
    designation_id: Optional[int] = Query(None),
    manager_id: Optional[int] = Query(None),
    user_id: Optional[int] = Query(None),
    ctx=Depends(require_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_dashboard_ratio_recovery(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        from_str=from_date,
        to_str=to_date,
        designation_id=designation_id,
        manager_id=manager_id,
        user_id=user_id,
    )


@router.get("/filters", response_model=FiltersResponse, summary="Get available dashboard scope filter dropdown options")
async def get_filters(
    ctx=Depends(require_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_dashboard_filters(
        db=tenant_db,
        allowed_user_ids=allowed_user_ids,
    )


@router.get(
    "/employee-registry",
    response_model=EmployeeRegistryResponse,
    summary="Get employee registry tabular call performance data",
)
async def get_employee_registry(
    from_date: str = Query(..., alias="from", description="Start date YYYY-MM-DD (org local)"),
    to_date: str = Query(..., alias="to", description="End date YYYY-MM-DD (org local)"),
    search: Optional[str] = Query(None, description="Search employee by name, email, or phone"),
    role: Optional[str] = Query(None, description="Filter by user role: employee, admin, super_admin"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    manager_id: Optional[int] = Query(None, description="Filter by reporting manager ID"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    sort_by: str = Query(
        "total_calls",
        pattern="^(full_name|email|role|total_calls|answered_calls|missed_calls|responded_calls|unresponded_calls|incoming_calls|outgoing_calls|internal_incoming_calls|internal_outgoing_calls|total_talk_time_seconds)$",
        description="Column to sort by",
    ),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction: asc or desc"),
    ctx=Depends(require_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_employee_registry(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        from_str=from_date,
        to_str=to_date,
        search=search,
        role=role,
        designation_id=designation_id,
        manager_id=manager_id,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )


# ==============================================================================
# DRILLDOWN ROUTES (MODAL / SCREEN DRILLDOWNS FOR CARDS)
# ==============================================================================

@router.get(
    "/drilldown/calls",
    response_model=DashboardCallDrilldownResponse,
    summary="Get paginated call records for dashboard card drilldown (total, answered, missed, responded, unresponded, recovery)",
)
@router.get(
    "/calls",
    response_model=DashboardCallDrilldownResponse,
    summary="Alias for /drilldown/calls",
)
async def get_dashboard_calls_drilldown(
    category: str = Query("total", description="total | answered | missed | responded | unresponded | recovery"),
    from_date: Optional[str] = Query(None, alias="from", description="Start date YYYY-MM-DD"),
    to_date: Optional[str] = Query(None, alias="to", description="End date YYYY-MM-DD"),
    range_preset: Optional[str] = Query(None, alias="range", description="7d | today | yesterday | 30d | custom"),
    designation_id: Optional[int] = Query(None),
    manager_id: Optional[int] = Query(None),
    user_id: Optional[int] = Query(None),
    employee_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    call_source: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    ctx=Depends(require_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    eff_user_id = user_id if user_id is not None else employee_id
    return await service.get_dashboard_call_drilldown(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        category=category,
        from_str=from_date,
        to_str=to_date,
        preset=range_preset,
        designation_id=designation_id,
        manager_id=manager_id,
        user_id=eff_user_id,
        search=search,
        call_source=call_source,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/drilldown/agents",
    response_model=ActiveAgentsDrilldownResponse,
    summary="Get active/all agents performance drilldown for dashboard Active Agents card",
)
@router.get(
    "/active-agents",
    response_model=ActiveAgentsDrilldownResponse,
    summary="Alias for /drilldown/agents",
)
async def get_dashboard_agents_drilldown(
    from_date: Optional[str] = Query(None, alias="from", description="Start date YYYY-MM-DD"),
    to_date: Optional[str] = Query(None, alias="to", description="End date YYYY-MM-DD"),
    range_preset: Optional[str] = Query(None, alias="range", description="7d | today | yesterday | 30d | custom"),
    manager_id: Optional[int] = Query(None),
    status: Optional[str] = Query("active", description="active | all"),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    sort_by: str = Query("total_calls"),
    sort_order: str = Query("desc"),
    ctx=Depends(require_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_dashboard_agent_drilldown(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        from_str=from_date,
        to_str=to_date,
        preset=range_preset,
        manager_id=manager_id,
        status=status,
        search=search,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )



@router.get(
    "/autodialer",
    response_model=AutodialerAnalyticsResponse,
    summary="Get Auto Dialing Analytics (Cards & Graphs)",
)
@router.get(
    "/autodialer-analytics",
    response_model=AutodialerAnalyticsResponse,
    include_in_schema=False,
)
async def get_autodialer_analytics(
    from_date: str = Query(..., alias="from", description="Start date YYYY-MM-DD (org local)"),
    to_date: str = Query(..., alias="to", description="End date YYYY-MM-DD (org local)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    manager_id: Optional[int] = Query(None, description="Filter by manager ID"),
    user_id: Optional[int] = Query(None, description="Filter by user ID"),
    ctx=Depends(require_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_dashboard_autodialer(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        from_str=from_date,
        to_str=to_date,
        campaign_id=campaign_id,
        user_id=user_id,
        designation_id=designation_id,
        manager_id=manager_id,
    )


@router.get(
    "/autodialer/agents",
    response_model=AutodialerAgentReportResponse,
    summary="Get Agent Auto-Dialing Performance Report Table",
)
@router.get(
    "/autodialer-agents",
    response_model=AutodialerAgentReportResponse,
    include_in_schema=False,
)
async def get_autodialer_agents_endpoint(
    from_date: str = Query(..., alias="from", description="Start date YYYY-MM-DD (org local)"),
    to_date: str = Query(..., alias="to", description="End date YYYY-MM-DD (org local)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    user_id: Optional[int] = Query(None, description="Filter by agent user ID"),
    search: Optional[str] = Query(None, description="Search agent by name, email, or phone"),
    role: Optional[str] = Query(None, description="Filter by role: employee, admin, super_admin"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    manager_id: Optional[int] = Query(None, description="Filter by reporting manager ID"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    sort_by: str = Query(
        "placed_calls",
        description="Sort by: placed_calls, connected_calls, total_talk_time_seconds, converted_calls, assigned_leads, full_name",
    ),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction: asc or desc"),
    ctx=Depends(require_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_dashboard_autodialer_agents(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        from_str=from_date,
        to_str=to_date,
        campaign_id=campaign_id,
        user_id=user_id,
        search=search,
        role=role,
        designation_id=designation_id,
        manager_id=manager_id,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get(
    "/autodialer/warrior-performance",
    response_model=WarriorPerformanceReportResponse,
    summary="Get Warrior Performance Report for Dashboard",
)
@router.get(
    "/autodialer/warriors",
    response_model=WarriorPerformanceReportResponse,
    include_in_schema=False,
)
@router.get(
    "/autodialer-warriors",
    response_model=WarriorPerformanceReportResponse,
    include_in_schema=False,
)
async def get_dashboard_warrior_performance(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    status: Optional[str] = Query(None, description="Filter by status: all, active, inactive"),
    search: Optional[str] = Query(None, description="Search employee name, email, or phone"),
    sort_by: str = Query("connected_calls", description="Sort by field"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    ctx=Depends(require_autodialer_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await AutodialerService.get_warrior_performance_report(
        db=tenant_db,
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
        allowed_user_ids=allowed_user_ids,
    )


@router.get(
    "/autodialer/warrior-performance/export",
    summary="Export Warrior Performance Report as CSV for Dashboard",
)
@router.get(
    "/autodialer/warriors/export",
    include_in_schema=False,
)
async def export_dashboard_warrior_performance(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    status: Optional[str] = Query(None, description="Filter by status: all, active, inactive"),
    search: Optional[str] = Query(None, description="Search employee name, email, or phone"),
    sort_by: str = Query("connected_calls", description="Sort by field"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    ctx=Depends(require_autodialer_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    content_io, headers = await AutodialerService.export_warrior_performance_report(
        db=tenant_db,
        from_date=from_date,
        to_date=to_date,
        preset=range,
        campaign_id=campaign_id,
        designation_id=designation_id,
        status=status,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        allowed_user_ids=allowed_user_ids,
    )
    return StreamingResponse(
        content_io,
        headers=headers,
        media_type="text/csv; charset=utf-8",
    )


@router.get(
    "/autodialer/sessions-pauses",
    response_model=SessionsPausesReportResponse,
    summary="Get Sessions & Pauses Report for Dashboard (Tab 3)",
)
@router.get(
    "/autodialer/sessions",
    response_model=SessionsPausesReportResponse,
    include_in_schema=False,
)
@router.get(
    "/autodialer-sessions",
    response_model=SessionsPausesReportResponse,
    include_in_schema=False,
)
async def get_dashboard_sessions_pauses(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    user_id: Optional[int] = Query(None, description="Filter by employee/warrior ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    status: Optional[str] = Query(None, description="Filter by session status: all, completed, paused, in_progress, abandoned"),
    search: Optional[str] = Query(None, description="Search employee name, campaign, pause reason"),
    sort_by: str = Query("date", description="Sort by: date, session_duration, call_attempts, connected_calls, paused_time, pauses"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    ctx=Depends(require_autodialer_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await AutodialerService.get_sessions_pauses_report(
        db=tenant_db,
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
        allowed_user_ids=allowed_user_ids,
    )


@router.get(
    "/autodialer/sessions-pauses/export",
    summary="Export Sessions & Pauses Report as CSV for Dashboard",
)
@router.get(
    "/autodialer/sessions/export",
    include_in_schema=False,
)
@router.get(
    "/autodialer-sessions/export",
    include_in_schema=False,
)
async def export_dashboard_sessions_pauses(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    user_id: Optional[int] = Query(None, description="Filter by employee/warrior ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    status: Optional[str] = Query(None, description="Filter by session status: all, completed, paused, in_progress, abandoned"),
    search: Optional[str] = Query(None, description="Search employee name, campaign, pause reason"),
    sort_by: str = Query("date", description="Sort by: date, session_duration, call_attempts, connected_calls, paused_time, pauses"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    ctx=Depends(require_autodialer_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    content_io, headers = await AutodialerService.export_sessions_pauses_report(
        db=tenant_db,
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
        allowed_user_ids=allowed_user_ids,
    )
    return StreamingResponse(
        content_io,
        headers=headers,
        media_type="text/csv; charset=utf-8",
    )


@router.get(
    "/autodialer/lead-outcomes",
    response_model=LeadOutcomesReportResponse,
    summary="Get Lead Outcomes Report for Dashboard (Tab 4)",
)
@router.get(
    "/autodialer/outcomes",
    response_model=LeadOutcomesReportResponse,
    include_in_schema=False,
)
@router.get(
    "/autodialer-outcomes",
    response_model=LeadOutcomesReportResponse,
    include_in_schema=False,
)
async def get_dashboard_lead_outcomes(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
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
    ctx=Depends(require_autodialer_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    target_user_id = user_id if user_id is not None else employee_id
    return await AutodialerService.get_lead_outcomes_report(
        db=tenant_db,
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
        allowed_user_ids=allowed_user_ids,
    )


@router.get(
    "/autodialer/lead-outcomes/export",
    summary="Export Lead Outcomes Report as CSV for Dashboard",
)
@router.get(
    "/autodialer/outcomes/export",
    include_in_schema=False,
)
@router.get(
    "/autodialer-outcomes/export",
    include_in_schema=False,
)
async def export_dashboard_lead_outcomes(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    user_id: Optional[int] = Query(None, description="Filter by employee/warrior ID"),
    employee_id: Optional[int] = Query(None, description="Filter by employee/warrior ID (alias)"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    outcome: Optional[str] = Query(None, description="Filter by call outcome: all, connected, no_answer, busy, not_interested, callback, invalid_number, other"),
    search: Optional[str] = Query(None, description="Search lead name, phone number, campaign, employee"),
    sort_by: str = Query("date", description="Sort by: date, call_duration, outcome, lead_status, lead_name"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    ctx=Depends(require_autodialer_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    target_user_id = user_id if user_id is not None else employee_id
    content_io, headers = await AutodialerService.export_lead_outcomes_report(
        db=tenant_db,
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
        allowed_user_ids=allowed_user_ids,
    )
    return StreamingResponse(
        content_io,
        headers=headers,
        media_type="text/csv; charset=utf-8",
    )


# ==============================================================================
# AUTODIALER DRILLDOWN ROUTES (OVERVIEW, WARRIOR PERFORMANCE, LEAD OUTCOMES)
# ==============================================================================

@router.get(
    "/autodialer/drilldown/calls",
    response_model=AutodialerCallDrilldownResponse,
    summary="Get paginated auto-dialer call attempts drilldown (total, connected, unsuccessful, callbacks)",
)
async def get_autodialer_calls_drilldown_endpoint(
    category: str = Query("all", description="all | connected | unsuccessful | callbacks"),
    from_date: Optional[str] = Query(None, alias="from", description="Start date YYYY-MM-DD"),
    to_date: Optional[str] = Query(None, alias="to", description="End date YYYY-MM-DD"),
    range_preset: Optional[str] = Query(None, alias="range", description="7d | today | yesterday | 30d | custom"),
    campaign_id: Optional[int] = Query(None),
    user_id: Optional[int] = Query(None),
    employee_id: Optional[int] = Query(None),
    designation_id: Optional[int] = Query(None),
    manager_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    ctx=Depends(require_autodialer_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    eff_user_id = user_id if user_id is not None else employee_id
    return await service.get_autodialer_calls_drilldown(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        category=category,
        from_str=from_date,
        to_str=to_date,
        preset=range_preset,
        campaign_id=campaign_id,
        user_id=eff_user_id,
        designation_id=designation_id,
        manager_id=manager_id,
        search=search,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/autodialer/drilldown/warriors",
    response_model=AutodialerWarriorDrilldownResponse,
    summary="Get warriors/dialer users drilldown for Active Dialer Users and Total Warriors cards",
)
async def get_autodialer_warriors_drilldown_endpoint(
    from_date: Optional[str] = Query(None, alias="from", description="Start date YYYY-MM-DD"),
    to_date: Optional[str] = Query(None, alias="to", description="End date YYYY-MM-DD"),
    range_preset: Optional[str] = Query(None, alias="range", description="7d | today | yesterday | 30d | custom"),
    campaign_id: Optional[int] = Query(None),
    manager_id: Optional[int] = Query(None),
    status: Optional[str] = Query("active", description="active | all"),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    sort_by: str = Query("total_attempts"),
    sort_order: str = Query("desc"),
    ctx=Depends(require_autodialer_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_autodialer_warriors_drilldown(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        from_str=from_date,
        to_str=to_date,
        preset=range_preset,
        campaign_id=campaign_id,
        manager_id=manager_id,
        status=status,
        search=search,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get(
    "/autodialer/drilldown/leads",
    response_model=AutodialerLeadsDrilldownResponse,
    summary="Get user-grouped lead pipeline drilldown for Leads Pending and Leads Converted cards",
)
async def get_autodialer_leads_drilldown_endpoint(
    category: str = Query("pending", description="pending | converted"),
    from_date: Optional[str] = Query(None, alias="from", description="Start date YYYY-MM-DD"),
    to_date: Optional[str] = Query(None, alias="to", description="End date YYYY-MM-DD"),
    range_preset: Optional[str] = Query(None, alias="range", description="7d | today | yesterday | 30d | custom"),
    campaign_id: Optional[int] = Query(None),
    manager_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    sort_by: str = Query("pending_leads"),
    sort_order: str = Query("desc"),
    ctx=Depends(require_autodialer_dashboard_access),
):
    current_user, tenant_db, master_db, org_tz, allowed_user_ids = ctx
    return await service.get_autodialer_leads_drilldown(
        db=tenant_db,
        org_tz=org_tz,
        allowed_user_ids=allowed_user_ids,
        category=category,
        from_str=from_date,
        to_str=to_date,
        preset=range_preset,
        campaign_id=campaign_id,
        manager_id=manager_id,
        search=search,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )






