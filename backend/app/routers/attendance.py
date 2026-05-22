# File: backend/app/routers/attendance.py
from datetime import date
from io import BytesIO
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.auth.jwt import get_current_user, require_role
from app.models.user import User
from app.models.attendance import AttendanceStatus
from app.schemas.attendance import CheckInRequest, CheckOutRequest, AttendanceResponse, AttendanceReport, DashboardStatusResponse, MyAttendanceStatusResponse, AttendanceAnalyticsSummary
from app.services.attendance import AttendanceService
from app.services.report_scope import assert_user_in_scope

router = APIRouter()


@router.post("/check-in", response_model=AttendanceResponse)
async def check_in(
    request: CheckInRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Reception", "Admin", "HR"])),
):
    service = AttendanceService(db)
    return await service.check_in(request.employee_id, current_user, request.notes)


@router.post("/check-out", response_model=AttendanceResponse)
async def check_out(
    request: CheckOutRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Reception", "Admin", "HR"])),
):
    service = AttendanceService(db)
    return await service.check_out(request.employee_id, current_user, request.notes)


@router.get("/", response_model=list[AttendanceResponse])
async def list_attendance(
    user_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    status: AttendanceStatus | None = None,
    department: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    target_user_id = user_id
    manager_id = None

    # Employee: only own records
    if current_user.role == "Employee":
        target_user_id = current_user.id
    # Manager: only their team's records (Super Manager sees all)
    elif current_user.role == "Manager":
        if not target_user_id:
            manager_id = current_user.id
        else:
            await assert_user_in_scope(db, current_user, target_user_id)

    service = AttendanceService(db)
    return await service.get_filtered(
        user_id=target_user_id, start_date=start_date, end_date=end_date,
        attendance_status=status, department=department, skip=skip, limit=limit,
        manager_id=manager_id,
    )


@router.get("/dashboard-status", response_model=DashboardStatusResponse)
async def dashboard_status(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Employee", "Super Manager", "Manager", "HR", "Admin"])),
):
    service = AttendanceService(db)
    return await service.get_dashboard_status()


@router.get("/my-status", response_model=MyAttendanceStatusResponse)
async def my_attendance_status(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Employee", "Super Manager", "Manager", "HR"])),
):
    service = AttendanceService(db)
    return await service.get_my_status(current_user.id)


@router.get("/me", response_model=list[AttendanceResponse])
async def my_attendance(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = AttendanceService(db)
    return await service.get_my_attendance(current_user.id, skip=skip, limit=limit)


@router.get("/export")
async def export_attendance_excel(
    user_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    status: AttendanceStatus | None = None,
    department: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Super Manager", "Manager", "Admin", "Reception"])),
):
    target_user_id = user_id
    manager_id = None
    if current_user.role == "Manager":
        if target_user_id:
            await assert_user_in_scope(db, current_user, target_user_id)
        else:
            manager_id = current_user.id

    service = AttendanceService(db)
    data = await service.export_excel(
        user_id=target_user_id,
        start_date=start_date,
        end_date=end_date,
        attendance_status=status,
        department=department,
        manager_id=manager_id,
    )
    filename = f"attendance_{date.today().strftime('%Y-%m-%d')}.xlsx"
    return StreamingResponse(
        BytesIO(data),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/report", response_model=list[AttendanceReport])
async def attendance_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Super Manager", "Manager", "Admin", "Reception"])),
):
    today = date.today()
    first_of_month = today.replace(day=1)
    
    manager_id = None
    if current_user.role == "Manager":
        manager_id = current_user.id
    
    service = AttendanceService(db)
    return await service.get_report_range(first_of_month, today, manager_id=manager_id)


@router.get("/analytics/summary", response_model=AttendanceAnalyticsSummary)
async def attendance_analytics_summary(
    start_date: date | None = None,
    end_date: date | None = None,
    user_id: int | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = date.today()
    start = start_date or today.replace(day=1)
    end = end_date or today
    
    manager_id = None
    target_user_id = user_id
    
    # Employee: always scoped to self
    if current_user.role == "Employee":
        target_user_id = current_user.id
    # Manager: see their team's summary (Super Manager sees all)
    elif current_user.role == "Manager":
        if not target_user_id:
            manager_id = current_user.id
    # HR/Admin/Reception: see organization-wide (or specific user if requested)
    # manager_id stays None → no team filter
        
    service = AttendanceService(db)
    return await service.get_analytics_summary(start, end, user_id=target_user_id, manager_id=manager_id)
