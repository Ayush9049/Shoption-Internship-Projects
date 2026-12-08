from typing import Optional
from fastapi import APIRouter, Depends, Query, Response, status

from app.modules.employee_insights.dependencies import (
    employee_access,
    ensure_employee_visible,
    EmployeeAccessContext,
)
from app.modules.employee_insights.schemas import (
    EmployeeDirectoryResponse,
    EmployeeDetailsResponse,
    EmployeeOverviewResponse,
    EmployeePerformanceResponse,
    EmployeeCallLogsResponse,
    RecordingResponse,
)
from app.modules.employee_insights import service

router = APIRouter(tags=["Admin Employee Insights"])


# ==============================================================================
# ROUTE 1: GET /admin/employees
# ==============================================================================
@router.get(
    "/admin/employees",
    response_model=EmployeeDirectoryResponse,
    status_code=status.HTTP_200_OK,
    summary="List Employee Directory",
)
async def list_employees_directory(
    search: Optional[str] = Query(None, description="Search name, email, or exact numeric ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    manager_id: Optional[int] = Query(None, description="Filter by reporting manager subtree"),
    plan_id: Optional[int] = Query(None, description="Filter by subscription plan ID"),
    status: Optional[str] = Query(None, description="Filter by user status: active, invited, disabled"),
    call_tracking: Optional[str] = Query(None, pattern="^(enabled|disabled)$", description="Filter call tracking status"),
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    page_size: int = Query(10, ge=1, le=100, description="Page size (max 100)"),
    ctx: EmployeeAccessContext = Depends(employee_access("directory")),
):
    return await service.get_employee_directory(
        db=ctx.db,
        master_db=ctx.master_db,
        allowed_user_ids=ctx.allowed_user_ids,
        search=search,
        designation_id=designation_id,
        manager_id=manager_id,
        plan_id=plan_id,
        status=status,
        call_tracking=call_tracking,
        page=page,
        page_size=page_size,
    )


# ==============================================================================
# ROUTE 2: GET /admin/employees/export (Declared BEFORE /admin/employees/{employee_id})
# ==============================================================================
@router.get(
    "/admin/employees/export",
    status_code=status.HTTP_200_OK,
    summary="Export Employee Directory as CSV or XLSX",
)
async def export_employees_directory(
    format: str = Query("csv", pattern="^(csv|xlsx)$", description="Export file format"),
    search: Optional[str] = Query(None, description="Search name, email, or exact numeric ID"),
    designation_id: Optional[int] = Query(None, description="Filter by designation ID"),
    manager_id: Optional[int] = Query(None, description="Filter by reporting manager subtree"),
    plan_id: Optional[int] = Query(None, description="Filter by subscription plan ID"),
    status: Optional[str] = Query(None, description="Filter by user status"),
    call_tracking: Optional[str] = Query(None, pattern="^(enabled|disabled)$", description="Filter call tracking status"),
    ctx: EmployeeAccessContext = Depends(employee_access("directory", require_export=True)),
):
    content, headers = await service.export_employees(
        db=ctx.db,
        master_db=ctx.master_db,
        current_user_id=ctx.user.id,
        allowed_user_ids=ctx.allowed_user_ids,
        fmt=format,
        search=search,
        designation_id=designation_id,
        manager_id=manager_id,
        plan_id=plan_id,
        status=status,
        call_tracking=call_tracking,
    )
    return Response(content=content, headers=headers, media_type=headers.get("Content-Type"))


# ==============================================================================
# ROUTE 3: GET /admin/employees/{employee_id}
# ==============================================================================
@router.get(
    "/admin/employees/{employee_id}",
    response_model=EmployeeDetailsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get Employee Profile Details",
)
async def get_employee_details(
    employee_id: int,
    ctx: EmployeeAccessContext = Depends(employee_access("directory")),
):
    target_user = await ensure_employee_visible(ctx, employee_id)
    return await service.get_employee_details(
        db=ctx.db,
        master_db=ctx.master_db,
        target_user=target_user,
    )


# ==============================================================================
# ROUTE 4: GET /admin/employees/{employee_id}/overview
# ==============================================================================
@router.get(
    "/admin/employees/{employee_id}/overview",
    response_model=EmployeeOverviewResponse,
    status_code=status.HTTP_200_OK,
    summary="Get Employee Call Overview & KPIs",
)
async def get_employee_overview(
    employee_id: int,
    range: str = Query("30d", description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    ctx: EmployeeAccessContext = Depends(employee_access("calls")),
):
    await ensure_employee_visible(ctx, employee_id)
    return await service.get_employee_overview(
        db=ctx.db,
        employee_id=employee_id,
        preset=range,
        from_str=from_date,
        to_str=to_date,
    )


# ==============================================================================
# ROUTE 5: GET /admin/employees/{employee_id}/performance
# ==============================================================================
@router.get(
    "/admin/employees/{employee_id}/performance",
    response_model=EmployeePerformanceResponse,
    status_code=status.HTTP_200_OK,
    summary="Get Employee Call Performance Breakdown",
)
async def get_employee_performance(
    employee_id: int,
    range: str = Query("30d", description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    interval: str = Query("day", pattern="^(day|week)$", description="Trend interval: day or week"),
    ctx: EmployeeAccessContext = Depends(employee_access("calls")),
):
    await ensure_employee_visible(ctx, employee_id)
    return await service.get_employee_performance(
        db=ctx.db,
        employee_id=employee_id,
        preset=range,
        from_str=from_date,
        to_str=to_date,
        interval=interval,
    )


# ==============================================================================
# ROUTE 6: GET /admin/employees/{employee_id}/call-logs
# ==============================================================================
@router.get(
    "/admin/employees/{employee_id}/call-logs",
    response_model=EmployeeCallLogsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get Paginated Call Logs for an Employee",
)
async def get_employee_call_logs(
    employee_id: int,
    range: str = Query("30d", description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    direction: Optional[str] = Query(None, pattern="^(incoming|outgoing)$", description="Filter direction"),
    status: Optional[str] = Query(None, pattern="^(completed|missed|no_answer|dropped|failed)$", description="Filter call status"),
    call_source: Optional[str] = Query(None, pattern="^(manual|auto_dialer)$", description="Filter source"),
    response_status: Optional[str] = Query(None, pattern="^(responded|unresponded)$", description="Filter missed calls by response status"),
    search: Optional[str] = Query(None, description="Search phone digits or lead name (min 3 chars)"),
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    page_size: int = Query(10, ge=1, le=100, description="Page size (max 100)"),
    include_summary: bool = Query(True, description="Whether to include range summary badge stats"),
    ctx: EmployeeAccessContext = Depends(employee_access("calls")),
):
    await ensure_employee_visible(ctx, employee_id)
    return await service.get_employee_call_logs(
        db=ctx.db,
        employee_id=employee_id,
        preset=range,
        from_str=from_date,
        to_str=to_date,
        direction=direction,
        status=status,
        call_source=call_source,
        response_status=response_status,
        search=search,
        page=page,
        page_size=page_size,
        include_summary=include_summary,
    )


# ==============================================================================
# ROUTE 7: GET /admin/employees/{employee_id}/call-logs/export
# ==============================================================================
@router.get(
    "/admin/employees/{employee_id}/call-logs/export",
    status_code=status.HTTP_200_OK,
    summary="Export Employee Call Logs as CSV, XLSX, or PDF",
)
async def export_employee_call_logs(
    employee_id: int,
    format: str = Query("csv", pattern="^(csv|xlsx|pdf)$", description="Export file format"),
    range: str = Query("30d", description="Range preset: today, yesterday, 7d, 30d, custom"),
    from_date: Optional[str] = Query(None, alias="from", description="Custom range start date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Custom range end date (YYYY-MM-DD)"),
    direction: Optional[str] = Query(None, pattern="^(incoming|outgoing)$", description="Filter direction"),
    status: Optional[str] = Query(None, pattern="^(completed|missed|no_answer|dropped|failed)$", description="Filter call status"),
    call_source: Optional[str] = Query(None, pattern="^(manual|auto_dialer)$", description="Filter source"),
    response_status: Optional[str] = Query(None, pattern="^(responded|unresponded)$", description="Filter missed calls by response status"),
    search: Optional[str] = Query(None, description="Search phone digits or lead name (min 3 chars)"),
    ctx: EmployeeAccessContext = Depends(employee_access("calls", require_export=True)),
):
    await ensure_employee_visible(ctx, employee_id)
    content, headers = await service.export_employee_call_logs(
        db=ctx.db,
        current_user_id=ctx.user.id,
        employee_id=employee_id,
        fmt=format,
        preset=range,
        from_str=from_date,
        to_str=to_date,
        direction=direction,
        status=status,
        call_source=call_source,
        response_status=response_status,
        search=search,
    )
    return Response(content=content, headers=headers, media_type=headers.get("Content-Type"))


# ==============================================================================
# ROUTE 8: GET /admin/call-logs/{call_log_id}/recording
# ==============================================================================
@router.get(
    "/admin/call-logs/{call_log_id}/recording",
    response_model=RecordingResponse,
    status_code=status.HTTP_200_OK,
    summary="Get Temporary Signed Read URL for Call Recording Playback or Download",
)
async def get_call_recording(
    call_log_id: int,
    download: bool = Query(False, description="Whether requesting download SAS with attachment header"),
    ctx: EmployeeAccessContext = Depends(employee_access("recording")),
):
    return await service.get_call_recording(
        db=ctx.db,
        current_user_id=ctx.user.id,
        allowed_user_ids=ctx.allowed_user_ids,
        call_log_id=call_log_id,
        download=download,
    )
