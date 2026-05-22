import io
import calendar
from datetime import date as DateType
from fastapi import APIRouter, Body, Depends, Query
from fastapi.responses import StreamingResponse
import openpyxl
from openpyxl.utils import get_column_letter
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from app.database import get_db
from app.auth.jwt import get_current_user, require_role
from app.models.user import User, UserRole
from app.models.timesheet import Timesheet, TimesheetStatus
from app.schemas.timesheet import (
    TimesheetApproval,
    TimesheetCreate,
    TimesheetResponse,
    WeeklyTimesheetResponse,
    WeeklyTimesheetSaveRequest,
    PaginatedTimesheetResponse,
)
from app.services.timesheet import TimesheetService

router = APIRouter()


@router.post("/", response_model=TimesheetResponse)
async def log_hours(
    data: TimesheetCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = TimesheetService(db)
    return await service.create(current_user.id, data)


@router.get("/", response_model=PaginatedTimesheetResponse)
async def list_timesheets(
    status: TimesheetStatus | None = None,
    start_date: DateType | None = None,
    end_date: DateType | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin", "HR"])),
):
    service = TimesheetService(db)
    total, items = await service.get_all(
        current_user,
        skip=skip,
        limit=limit,
        ts_status=status,
        start_date=start_date,
        end_date=end_date,
    )
    return PaginatedTimesheetResponse(total=total, items=items)


def _get_current_month_bounds() -> tuple[DateType, DateType]:
    today = DateType.today()
    _, last_day = calendar.monthrange(today.year, today.month)
    return today.replace(day=1), today.replace(day=last_day)


@router.get("/approval", response_model=PaginatedTimesheetResponse)
async def approval_timesheets(
    start_date: DateType | None = None,
    end_date: DateType | None = None,
    name_search: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin", "HR"])),
):
    if not start_date or not end_date:
        start_date, end_date = _get_current_month_bounds()
    service = TimesheetService(db)
    total, items = await service.get_all(
        current_user, skip=skip, limit=limit, ts_status=TimesheetStatus.Pending, start_date=start_date, end_date=end_date, name_search=name_search
    )
    return PaginatedTimesheetResponse(total=total, items=items)


@router.get("/approved", response_model=PaginatedTimesheetResponse)
async def approved_timesheets(
    start_date: DateType | None = None,
    end_date: DateType | None = None,
    name_search: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin", "HR"])),
):
    if not start_date or not end_date:
        start_date, end_date = _get_current_month_bounds()
    service = TimesheetService(db)
    total, items = await service.get_all(
        current_user, skip=skip, limit=limit, ts_status=TimesheetStatus.Approved, start_date=start_date, end_date=end_date, name_search=name_search
    )
    
    query = select(func.sum(Timesheet.hours)).where(Timesheet.status == TimesheetStatus.Approved)
    if start_date: query = query.where(Timesheet.date >= start_date)
    if end_date: query = query.where(Timesheet.date <= end_date)
    if current_user.role == UserRole.Manager:
        query = query.join(User, Timesheet.user_id == User.id).where(or_(User.manager_id == current_user.id, Timesheet.user_id == current_user.id))
    elif name_search:
        query = query.join(User, Timesheet.user_id == User.id)
    if name_search:
        search_pattern = f"%{name_search}%"
        query = query.where(or_(User.first_name.ilike(search_pattern), User.last_name.ilike(search_pattern), User.employee_id.ilike(search_pattern)))
    total_hours = float(await db.scalar(query) or 0.0)

    return PaginatedTimesheetResponse(total=total, total_hours=total_hours, items=items)


@router.get("/rejected", response_model=PaginatedTimesheetResponse)
async def rejected_timesheets(
    start_date: DateType | None = None,
    end_date: DateType | None = None,
    name_search: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin", "HR"])),
):
    if not start_date or not end_date:
        start_date, end_date = _get_current_month_bounds()
    service = TimesheetService(db)
    total, items = await service.get_all(
        current_user, skip=skip, limit=limit, ts_status=TimesheetStatus.Rejected, start_date=start_date, end_date=end_date, name_search=name_search
    )
    return PaginatedTimesheetResponse(total=total, items=items)



@router.get("/week", response_model=WeeklyTimesheetResponse)
async def all_week_timesheets(
    week_start: DateType = Query(..., description="Any date inside the requested week"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin", "HR"])),
):
    service = TimesheetService(db)
    return await service.get_all_week_timesheets(week_start)


@router.get("/me", response_model=PaginatedTimesheetResponse)
async def my_timesheets(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = TimesheetService(db)
    total, items = await service.get_my_timesheets(current_user.id, skip=skip, limit=limit)
    return PaginatedTimesheetResponse(total=total, items=items)


@router.get("/me/approval", response_model=PaginatedTimesheetResponse)
async def my_approval_timesheets(
    start_date: DateType | None = None,
    end_date: DateType | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not start_date or not end_date:
        start_date, end_date = _get_current_month_bounds()
    service = TimesheetService(db)
    total, items = await service.get_my_timesheets(
        current_user.id, skip=skip, limit=limit, ts_status=TimesheetStatus.Pending, start_date=start_date, end_date=end_date
    )
    return PaginatedTimesheetResponse(total=total, items=items)


@router.get("/me/approved", response_model=PaginatedTimesheetResponse)
async def my_approved_timesheets(
    start_date: DateType | None = None,
    end_date: DateType | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not start_date or not end_date:
        start_date, end_date = _get_current_month_bounds()
    service = TimesheetService(db)
    total, items = await service.get_my_timesheets(
        current_user.id, skip=skip, limit=limit, ts_status=TimesheetStatus.Approved, start_date=start_date, end_date=end_date
    )
    
    query = select(func.sum(Timesheet.hours)).where(
        Timesheet.user_id == current_user.id,
        Timesheet.status == TimesheetStatus.Approved
    )
    if start_date: query = query.where(Timesheet.date >= start_date)
    if end_date: query = query.where(Timesheet.date <= end_date)
    total_hours = float(await db.scalar(query) or 0.0)

    return PaginatedTimesheetResponse(total=total, total_hours=total_hours, items=items)


@router.get("/me/rejected", response_model=PaginatedTimesheetResponse)
async def my_rejected_timesheets(
    start_date: DateType | None = None,
    end_date: DateType | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not start_date or not end_date:
        start_date, end_date = _get_current_month_bounds()
    service = TimesheetService(db)
    total, items = await service.get_my_timesheets(
        current_user.id, skip=skip, limit=limit, ts_status=TimesheetStatus.Rejected, start_date=start_date, end_date=end_date
    )
    return PaginatedTimesheetResponse(total=total, items=items)


@router.get("/me/week", response_model=WeeklyTimesheetResponse)
async def my_week_timesheets(
    week_start: DateType = Query(..., description="Any date inside the requested week"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Employee", "Super Manager", "Manager", "Admin"])),
):
    service = TimesheetService(db)
    return await service.get_my_week_timesheets(current_user.id, week_start)


@router.put("/me/week", response_model=WeeklyTimesheetResponse)
async def save_my_week_timesheets(
    data: WeeklyTimesheetSaveRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Employee", "Super Manager", "Manager", "Admin"])),
):
    service = TimesheetService(db)
    return await service.save_my_week_timesheets(current_user.id, data)


@router.patch("/{timesheet_id}/approve", response_model=TimesheetResponse)
async def approve_timesheet(
    timesheet_id: int,
    data: TimesheetApproval,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin", "HR"])),
):
    service = TimesheetService(db)
    return await service.approve(timesheet_id, current_user.id, data)


@router.delete("/{timesheet_id}/reject", status_code=204)
async def reject_timesheet(
    timesheet_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin", "HR"])),
):
    service = TimesheetService(db)
    await service.reject(timesheet_id, current_user.id)


@router.post("/approve")
async def approve_timesheets_bulk(
    timesheet_ids: list[int] = Body(..., embed=True),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin", "HR"])),
):
    service = TimesheetService(db)
    approved = await service.approve_bulk(timesheet_ids, current_user.id)
    return {"approved": approved}


@router.post("/reject")
async def reject_timesheets_bulk(
    timesheet_ids: list[int] = Body(..., embed=True),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin", "HR"])),
):
    service = TimesheetService(db)
    deleted = await service.reject_bulk(timesheet_ids, current_user.id)
    return {"deleted": deleted}


@router.get("/export/approved/excel")
async def export_approved_timesheets_excel(
    start_date: DateType | None = None,
    end_date: DateType | None = None,
    name_search: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin", "HR"])),
):
    if not start_date or not end_date:
        start_date, end_date = _get_current_month_bounds()
    service = TimesheetService(db)
    
    _, timesheets = await service.get_all(
        current_user, skip=0, limit=1000000, ts_status=TimesheetStatus.Approved, start_date=start_date, end_date=end_date, name_search=name_search
    )

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Approved Timesheets"
    headers = ["Employee Id", "Employee Name", "Date", "Project", "Module", "Activity", "Hours", "Status"]
    ws.append(headers)

    for ts in timesheets:
        project_name = ts.task.project.name if ts.task and ts.task.project else getattr(ts, 'project_name', "General Operations")
        task_name = ts.task.title if ts.task else getattr(ts, 'task_name', "General Operations")
        employee_id = ts.user.employee_id if getattr(ts, 'user', None) else "-"
        employee_name = f"{ts.user.first_name} {ts.user.last_name or ''}".strip() if getattr(ts, 'user', None) else "-"

        ws.append([
            employee_id, employee_name, str(ts.date), project_name, task_name,
            ts.activity or "-", float(ts.hours), ts.status.value.upper()
        ])

    from app import now_ist
    timestamp = now_ist().strftime("%Y-%m-%d")
    stream = io.BytesIO()
    wb.save(stream)
    stream.seek(0)
    return StreamingResponse(
        stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=approved_timesheets_{timestamp}.xlsx"}
    )


@router.get("/me/export/approved/excel")
async def export_my_approved_timesheets_excel(
    start_date: DateType | None = None,
    end_date: DateType | None = None,
    name_search: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not start_date or not end_date:
        start_date, end_date = _get_current_month_bounds()
    service = TimesheetService(db)
    
    _, timesheets = await service.get_my_timesheets(
        current_user.id, skip=0, limit=1000000, ts_status=TimesheetStatus.Approved, start_date=start_date, end_date=end_date
    )

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Approved Timesheets"
    headers = ["Employee Id", "Employee Name", "Date", "Project", "Module", "Activity", "Hours", "Status"]
    ws.append(headers)

    for ts in timesheets:
        project_name = ts.task.project.name if ts.task and ts.task.project else getattr(ts, 'project_name', "General Operations")
        task_name = ts.task.title if ts.task else getattr(ts, 'task_name', "General Operations")
        employee_id = current_user.employee_id
        employee_name = f"{current_user.first_name} {current_user.last_name or ''}".strip()

        ws.append([
            employee_id, employee_name, str(ts.date), project_name, task_name,
            ts.activity or "-", float(ts.hours), ts.status.value.upper()
        ])

    from app import now_ist
    timestamp = now_ist().strftime("%Y-%m-%d")
    stream = io.BytesIO()
    wb.save(stream)
    stream.seek(0)
    return StreamingResponse(
        stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=my_approved_timesheets_{timestamp}.xlsx"}
    )


@router.post("/export/excel")
async def export_timesheets_excel(
    timesheet_ids: list[int] = Body(..., embed=True),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin", "HR"])),
):
    service = TimesheetService(db)
    timesheets = await service.get_by_ids_visible_to(timesheet_ids, current_user)

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Time Entries"

    headers = ["Date", "Project", "Task", "Activity", "Description", "Hours", "Status"]
    ws.append(headers)

    for ts in timesheets:
        project_name = ts.task.project.name if ts.task and ts.task.project else (ts.project_name if getattr(ts, 'project_name', None) else "General Operations")
        task_name = ts.task.title if ts.task else (ts.task_name if getattr(ts, 'task_name', None) else "General Operations")

        ws.append([
            str(ts.date),
            project_name,
            task_name,
            ts.activity or "-",
            ts.description or "-",
            float(ts.hours),
            ts.status.value.upper()
        ])

    column_widths = [14, 25, 25, 20, 45, 10, 15]
    for i, column_width in enumerate(column_widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = column_width

    stream = io.BytesIO()
    wb.save(stream)
    stream.seek(0)

    return StreamingResponse(
        stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=TimeEntries.xlsx"}
    )
