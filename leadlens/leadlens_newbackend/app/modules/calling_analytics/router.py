from typing import Optional
from fastapi import APIRouter, Depends, Query, Response, status
from fastapi.responses import StreamingResponse

from app.modules.calling_analytics.dependencies import (
    call_log_access,
    CallLogAccessContext,
)
from app.modules.calling_analytics.schemas import (
    CallLogFiltersResponse,
    CallLogsPageResponse,
    BulkRecordingLinksResponse,
    AnalysisTicketResponse,
)
from app.modules.autodialer.schemas import (
    AutodialerReportResponse,
    WarriorPerformanceReportResponse,
    SessionsPausesReportResponse,
    LeadOutcomesReportResponse,
)
from app.modules.autodialer.service import AutodialerService
from app.modules.calling_analytics import service

router = APIRouter(tags=["Admin Calling Analytics - Call Log"])


# ==============================================================================
# ROUTE 1: GET /admin/call-logs/filters (Static route)
# ==============================================================================
@router.get(
    "/admin/call-logs/filters",
    response_model=CallLogFiltersResponse,
    status_code=status.HTTP_200_OK,
    summary="Get Available Call Log Filter Options",
)
async def get_call_logs_filters(
    ctx: CallLogAccessContext = Depends(call_log_access("page")),
):
    return await service.get_call_log_filters(
        db=ctx.db,
        allowed_user_ids=ctx.allowed_user_ids,
    )


# ==============================================================================
# ROUTE 2: GET /admin/call-logs/export (Static route before parameterized)
# ==============================================================================
@router.get(
    "/admin/call-logs/export",
    status_code=status.HTTP_200_OK,
    summary="Export Call Logs as CSV, XLSX, or PDF",
)
async def export_call_logs(
    format: str = Query("csv", pattern="^(csv|xlsx|pdf)$", description="Export file format"),
    range: str = Query("7d", description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    search: Optional[str] = Query(None, description="Search phone digits, employee name, or lead name"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    employee_id: Optional[int] = Query(None, description="Filter by employee user ID"),
    status: Optional[str] = Query(None, pattern="^(completed|dropped|missed|no_answer|failed)$", description="Filter call status"),
    disposition: Optional[str] = Query(None, description="Filter dialer disposition"),
    response_status: Optional[str] = Query(None, pattern="^(responded|unresponded)$", description="Filter missed calls by response status"),
    sort: str = Query("call_timestamp", pattern="^(call_timestamp|duration_seconds)$", description="Sort field"),
    order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    call_id: Optional[int] = Query(None, description="Single call ID override"),
    ctx: CallLogAccessContext = Depends(call_log_access("page", require_export=True)),
):
    content_or_gen, headers = await service.export_call_logs(
        db=ctx.db,
        current_user_id=ctx.user.id,
        allowed_user_ids=ctx.allowed_user_ids,
        fmt=format,
        preset=range,
        from_str=from_date,
        to_str=to_date,
        search=search,
        campaign_id=campaign_id,
        employee_id=employee_id,
        status=status,
        disposition=disposition,
        response_status=response_status,
        sort=sort,
        order=order,
        call_id=call_id,
    )

    if format.lower() == "csv":
        return StreamingResponse(
            content_or_gen,
            headers=headers,
            media_type="text/csv; charset=utf-8",
        )
    return Response(
        content=content_or_gen,
        headers=headers,
        media_type=headers.get("Content-Type"),
    )


# ==============================================================================
# ROUTE 3: GET /admin/call-logs/recordings/links (Static route before parameterized)
# ==============================================================================
@router.get(
    "/admin/call-logs/recordings/links",
    response_model=BulkRecordingLinksResponse,
    status_code=status.HTTP_200_OK,
    summary="Get Bulk Time-Limited Recording Download Links (Max 20)",
)
async def get_bulk_recording_links(
    ids: str = Query(..., description="Comma-separated call log IDs (max 20)"),
    ctx: CallLogAccessContext = Depends(call_log_access("recording")),
):
    return await service.get_bulk_recording_links(
        db=ctx.db,
        current_user_id=ctx.user.id,
        allowed_user_ids=ctx.allowed_user_ids,
        ids_str=ids,
    )


# ==============================================================================
# ROUTE 4: GET /admin/call-logs
# ==============================================================================
@router.get(
    "/admin/call-logs",
    response_model=CallLogsPageResponse,
    status_code=status.HTTP_200_OK,
    summary="Get Filtered Call Logs with Summary Badges and Pagination",
)
async def list_call_logs(
    range: str = Query("7d", description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    search: Optional[str] = Query(None, description="Search phone digits, employee name, or lead name"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    employee_id: Optional[int] = Query(None, description="Filter by employee user ID"),
    status: Optional[str] = Query(None, pattern="^(completed|dropped|missed|no_answer|failed)$", description="Filter call status"),
    disposition: Optional[str] = Query(None, description="Filter dialer disposition"),
    response_status: Optional[str] = Query(None, pattern="^(responded|unresponded)$", description="Filter missed calls by response status"),
    sort: str = Query("call_timestamp", pattern="^(call_timestamp|duration_seconds)$", description="Sort field"),
    order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    page_size: int = Query(25, description="Page size: 10, 25, 50, or 100"),
    include_summary: bool = Query(True, description="Whether to include range summary badge stats"),
    call_id: Optional[int] = Query(None, description="Single call ID override"),
    ctx: CallLogAccessContext = Depends(call_log_access("page")),
):
    # Validate page_size in (10, 25, 50, 100) or ge=1, le=100
    if page_size not in (10, 25, 50, 100):
        # Allow standard page_size gracefully or default to 25
        if page_size < 1 or page_size > 100:
            page_size = 25

    return await service.get_call_logs_page(
        db=ctx.db,
        master_db=ctx.master_db,
        current_user=ctx.user,
        allowed_user_ids=ctx.allowed_user_ids,
        org_id=ctx.org_id,
        preset=range,
        from_str=from_date,
        to_str=to_date,
        search=search,
        campaign_id=campaign_id,
        employee_id=employee_id,
        status=status,
        disposition=disposition,
        response_status=response_status,
        sort=sort,
        order=order,
        page=page,
        page_size=page_size,
        include_summary=include_summary,
        call_id=call_id,
    )


# ==============================================================================
# ROUTE 5: GET /admin/call-logs/{call_log_id}/analysis-ticket (Parameterized route)
# ==============================================================================
@router.get(
    "/admin/call-logs/{call_log_id}/analysis-ticket",
    response_model=AnalysisTicketResponse,
    status_code=status.HTTP_200_OK,
    summary="Get Analysis Ticket and Signed Read URL for Browser Audio Analysis",
)
async def get_call_log_analysis_ticket(
    call_log_id: int,
    ctx: CallLogAccessContext = Depends(call_log_access("recording", require_sentiment=True)),
):
    return await service.get_analysis_ticket(
        db=ctx.db,
        current_user_id=ctx.user.id,
        allowed_user_ids=ctx.allowed_user_ids,
        org_id=ctx.org_id,
        call_log_id=call_log_id,
    )


# ==============================================================================
# ROUTE 6: GET /admin/calling-analytics/autodialer/report
# ==============================================================================
@router.get(
    "/admin/calling-analytics/autodialer/report",
    response_model=AutodialerReportResponse,
    status_code=status.HTTP_200_OK,
    summary="Auto Dialer Overview Report for Calling Analytics",
    tags=["Admin Calling Analytics - Auto Dialer"],
)
@router.get(
    "/admin/calling-analytics/autodialer/overview",
    response_model=AutodialerReportResponse,
    include_in_schema=False,
)
@router.get(
    "/admin/calling-analytics/autodialer",
    response_model=AutodialerReportResponse,
    include_in_schema=False,
)
@router.get(
    "/admin/autodialer-report",
    response_model=AutodialerReportResponse,
    include_in_schema=False,
)
async def get_calling_analytics_autodialer_report(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    employee_id: Optional[int] = Query(None, description="Filter by employee user ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    ctx: CallLogAccessContext = Depends(call_log_access("page", analytics_type="autodialer")),
):
    return await AutodialerService.get_autodialer_report(
        db=ctx.db,
        agent=ctx.user,
        from_date=from_date,
        to_date=to_date,
        preset=range,
        campaign_id=campaign_id,
        employee_id=employee_id,
        designation_id=designation_id,
        allowed_user_ids=ctx.allowed_user_ids,
        is_admin=True,
    )


# ==============================================================================
# ROUTE 7: GET /admin/calling-analytics/autodialer/warrior-performance
# ==============================================================================
@router.get(
    "/admin/calling-analytics/autodialer/warrior-performance",
    response_model=WarriorPerformanceReportResponse,
    status_code=status.HTTP_200_OK,
    summary="Warrior Performance Report for Calling Analytics",
    tags=["Admin Calling Analytics - Auto Dialer"],
)
@router.get(
    "/admin/calling-analytics/autodialer/warriors",
    response_model=WarriorPerformanceReportResponse,
    include_in_schema=False,
)
@router.get(
    "/admin/calling-analytics/warrior-performance",
    response_model=WarriorPerformanceReportResponse,
    include_in_schema=False,
)
async def get_calling_analytics_warrior_performance(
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
    ctx: CallLogAccessContext = Depends(call_log_access("page", analytics_type="autodialer")),
):
    return await AutodialerService.get_warrior_performance_report(
        db=ctx.db,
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
        allowed_user_ids=ctx.allowed_user_ids,
    )


# ==============================================================================
# ROUTE 8: GET /admin/calling-analytics/autodialer/warrior-performance/export
# ==============================================================================
@router.get(
    "/admin/calling-analytics/autodialer/warrior-performance/export",
    status_code=status.HTTP_200_OK,
    summary="Export Warrior Performance Report as CSV",
    tags=["Admin Calling Analytics - Auto Dialer"],
)
@router.get(
    "/admin/calling-analytics/autodialer/warriors/export",
    include_in_schema=False,
)
async def export_calling_analytics_warrior_performance(
    range: Optional[str] = Query(None, description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    campaign_id: Optional[int] = Query(None, description="Filter by campaign ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    status: Optional[str] = Query(None, description="Filter by status: all, active, inactive"),
    search: Optional[str] = Query(None, description="Search employee name, email, or phone"),
    sort_by: str = Query("connected_calls", description="Sort by field"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction"),
    ctx: CallLogAccessContext = Depends(call_log_access("page", require_export=True, analytics_type="autodialer")),
):
    content_io, headers = await AutodialerService.export_warrior_performance_report(
        db=ctx.db,
        from_date=from_date,
        to_date=to_date,
        preset=range,
        campaign_id=campaign_id,
        designation_id=designation_id,
        status=status,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        allowed_user_ids=ctx.allowed_user_ids,
    )
    return StreamingResponse(
        content_io,
        headers=headers,
        media_type="text/csv; charset=utf-8",
    )


# ==============================================================================
# ROUTE 9: GET /admin/calling-analytics/autodialer/sessions-pauses
# ==============================================================================
@router.get(
    "/admin/calling-analytics/autodialer/sessions-pauses",
    response_model=SessionsPausesReportResponse,
    status_code=status.HTTP_200_OK,
    summary="Sessions & Pauses Report for Calling Analytics (Tab 3)",
    tags=["Admin Calling Analytics - Auto Dialer"],
)
@router.get(
    "/admin/calling-analytics/autodialer/sessions",
    response_model=SessionsPausesReportResponse,
    include_in_schema=False,
)
@router.get(
    "/admin/calling-analytics/sessions-pauses",
    response_model=SessionsPausesReportResponse,
    include_in_schema=False,
)
async def get_calling_analytics_sessions_pauses(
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
    ctx: CallLogAccessContext = Depends(call_log_access("page", analytics_type="autodialer")),
):
    return await AutodialerService.get_sessions_pauses_report(
        db=ctx.db,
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
        allowed_user_ids=ctx.allowed_user_ids,
    )


# ==============================================================================
# ROUTE 10: GET /admin/calling-analytics/autodialer/sessions-pauses/export
# ==============================================================================
@router.get(
    "/admin/calling-analytics/autodialer/sessions-pauses/export",
    status_code=status.HTTP_200_OK,
    summary="Export Sessions & Pauses Report as CSV",
    tags=["Admin Calling Analytics - Auto Dialer"],
)
@router.get(
    "/admin/calling-analytics/autodialer/sessions/export",
    include_in_schema=False,
)
@router.get(
    "/admin/calling-analytics/sessions-pauses/export",
    include_in_schema=False,
)
async def export_calling_analytics_sessions_pauses(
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
    ctx: CallLogAccessContext = Depends(call_log_access("page", require_export=True, analytics_type="autodialer")),
):
    content_io, headers = await AutodialerService.export_sessions_pauses_report(
        db=ctx.db,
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
        allowed_user_ids=ctx.allowed_user_ids,
    )
    return StreamingResponse(
        content_io,
        headers=headers,
        media_type="text/csv; charset=utf-8",
    )


# ==============================================================================
# ROUTE 11: GET /admin/calling-analytics/autodialer/lead-outcomes
# ==============================================================================
@router.get(
    "/admin/calling-analytics/autodialer/lead-outcomes",
    response_model=LeadOutcomesReportResponse,
    status_code=status.HTTP_200_OK,
    summary="Lead Outcomes Report for Calling Analytics (Tab 4)",
    tags=["Admin Calling Analytics - Auto Dialer"],
)
@router.get(
    "/admin/calling-analytics/autodialer/outcomes",
    response_model=LeadOutcomesReportResponse,
    include_in_schema=False,
)
@router.get(
    "/admin/calling-analytics/lead-outcomes",
    response_model=LeadOutcomesReportResponse,
    include_in_schema=False,
)
async def get_calling_analytics_lead_outcomes(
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
    ctx: CallLogAccessContext = Depends(call_log_access("page", analytics_type="autodialer")),
):
    target_user_id = user_id if user_id is not None else employee_id
    return await AutodialerService.get_lead_outcomes_report(
        db=ctx.db,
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
        allowed_user_ids=ctx.allowed_user_ids,
    )


# ==============================================================================
# ROUTE 12: GET /admin/calling-analytics/autodialer/lead-outcomes/export
# ==============================================================================
@router.get(
    "/admin/calling-analytics/autodialer/lead-outcomes/export",
    status_code=status.HTTP_200_OK,
    summary="Export Lead Outcomes Report as CSV",
    tags=["Admin Calling Analytics - Auto Dialer"],
)
@router.get(
    "/admin/calling-analytics/autodialer/outcomes/export",
    include_in_schema=False,
)
@router.get(
    "/admin/calling-analytics/lead-outcomes/export",
    include_in_schema=False,
)
async def export_calling_analytics_lead_outcomes(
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
    ctx: CallLogAccessContext = Depends(call_log_access("page", require_export=True, analytics_type="autodialer")),
):
    target_user_id = user_id if user_id is not None else employee_id
    content_io, headers = await AutodialerService.export_lead_outcomes_report(
        db=ctx.db,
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
        allowed_user_ids=ctx.allowed_user_ids,
    )
    return StreamingResponse(
        content_io,
        headers=headers,
        media_type="text/csv; charset=utf-8",
    )



