from datetime import date
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.jwt import require_role
from app.database import get_db
from app.models.attendance import AttendanceStatus
from app.models.timesheet import TimesheetStatus
from app.models.user import User
from app.schemas.reports import (
    PaginatedAttendanceReportResponse,
    PaginatedTimesheetReportResponse,
    ReportEmployeeOption,
)
from app.services.reports import ReportsService

router = APIRouter()

REPORT_ROLES = ["Admin", "HR", "Super Manager", "Manager", "Employee"]


def _default_range(start_date: date | None, end_date: date | None) -> tuple[date, date]:
    today = date.today()
    start = start_date or today.replace(day=1)
    end = end_date or today
    if start > end:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="start_date must be before or equal to end_date",
        )
    return start, end


@router.get("/employees", response_model=list[ReportEmployeeOption])
async def visible_report_employees(
    search: str | None = None,
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(REPORT_ROLES)),
):
    service = ReportsService(db)
    return await service.list_visible_employees(
        current_user=current_user,
        search=search,
        limit=limit,
    )


@router.get("/attendance", response_model=PaginatedAttendanceReportResponse)
async def attendance_report(
    start_date: date | None = None,
    end_date: date | None = None,
    user_id: int | None = None,
    user_ids: list[int] | None = Query(None),
    status_filter: list[AttendanceStatus] | None = Query(None, alias="status"),
    department: str | None = None,
    search: str | None = None,
    check_in: str | None = None,
    check_out: str | None = None,
    location: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(REPORT_ROLES)),
):
    start, end = _default_range(start_date, end_date)
    service = ReportsService(db)
    return await service.get_attendance_report(
        current_user=current_user,
        start_date=start,
        end_date=end,
        user_id=user_id,
        user_ids=user_ids,
        attendance_statuses=status_filter,
        department=department,
        search=search,
        check_in=check_in,
        check_out=check_out,
        location=location,
        skip=skip,
        limit=limit,
    )


@router.get("/attendance/export")
async def export_attendance_report(
    start_date: date | None = None,
    end_date: date | None = None,
    user_id: int | None = None,
    user_ids: list[int] | None = Query(None),
    status_filter: list[AttendanceStatus] | None = Query(None, alias="status"),
    department: str | None = None,
    search: str | None = None,
    check_in: str | None = None,
    check_out: str | None = None,
    location: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(REPORT_ROLES)),
):
    start, end = _default_range(start_date, end_date)
    service = ReportsService(db)
    data = await service.export_attendance_excel(
        current_user=current_user,
        start_date=start,
        end_date=end,
        user_id=user_id,
        user_ids=user_ids,
        attendance_statuses=status_filter,
        department=department,
        search=search,
        check_in=check_in,
        check_out=check_out,
        location=location,
    )
    filename = f"attendance_report_{start}_{end}.xlsx"
    return StreamingResponse(
        BytesIO(data),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/timesheets", response_model=PaginatedTimesheetReportResponse)
async def timesheets_report(
    start_date: date | None = None,
    end_date: date | None = None,
    user_id: int | None = None,
    user_ids: list[int] | None = Query(None),
    status_filter: list[TimesheetStatus] | None = Query(None, alias="status"),
    department: str | None = None,
    search: str | None = None,
    project_ids: list[int] | None = Query(None),
    task_ids: list[int] | None = Query(None),
    activities: list[str] | None = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(REPORT_ROLES)),
):
    start, end = _default_range(start_date, end_date)
    service = ReportsService(db)
    return await service.get_timesheets_report(
        current_user=current_user,
        start_date=start,
        end_date=end,
        user_id=user_id,
        user_ids=user_ids,
        timesheet_statuses=status_filter,
        department=department,
        search=search,
        project_ids=project_ids,
        task_ids=task_ids,
        activities=activities,
        skip=skip,
        limit=limit,
    )


@router.get("/timesheets/export")
async def export_timesheets_report(
    start_date: date | None = None,
    end_date: date | None = None,
    user_id: int | None = None,
    user_ids: list[int] | None = Query(None),
    status_filter: list[TimesheetStatus] | None = Query(None, alias="status"),
    department: str | None = None,
    search: str | None = None,
    project_ids: list[int] | None = Query(None),
    task_ids: list[int] | None = Query(None),
    activities: list[str] | None = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(REPORT_ROLES)),
):
    start, end = _default_range(start_date, end_date)
    service = ReportsService(db)
    data = await service.export_timesheets_excel(
        current_user=current_user,
        start_date=start,
        end_date=end,
        user_id=user_id,
        user_ids=user_ids,
        timesheet_statuses=status_filter,
        department=department,
        search=search,
        project_ids=project_ids,
        task_ids=task_ids,
        activities=activities,
    )
    filename = f"timesheets_report_{start}_{end}.xlsx"
    return StreamingResponse(
        BytesIO(data),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
