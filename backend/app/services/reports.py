from datetime import date as DateType, datetime
from io import BytesIO

import openpyxl
from openpyxl.utils import get_column_letter
from sqlalchemy import cast, String, func, or_, select
from app.models.project import Project
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.attendance import Attendance, AttendanceStatus
from app.models.task import Task
from app.models.timesheet import Timesheet, TimesheetStatus
from app.models.user import User
from app.schemas.reports import (
    AttendanceReportRow,
    PaginatedAttendanceReportResponse,
    PaginatedTimesheetReportResponse,
    ReportEmployeeOption,
    TimesheetReportRow,
)
from app.services.report_scope import ReportScope, resolve_report_scope


class ReportsService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_attendance_report(
        self,
        current_user: User,
        start_date: DateType,
        end_date: DateType,
        user_id: int | None = None,
        user_ids: list[int] | None = None,
        attendance_statuses: list[AttendanceStatus] | None = None,
        department: str | None = None,
        search: str | None = None,
        check_in: str | None = None,
        check_out: str | None = None,
        location: str | None = None,
        skip: int = 0,
        limit: int | None = 100,
    ) -> PaginatedAttendanceReportResponse:
        scope = await resolve_report_scope(
            self.db,
            current_user,
            requested_user_id=user_id,
            requested_user_ids=user_ids,
        )
        conditions = self._attendance_conditions(
            scope=scope,
            start_date=start_date,
            end_date=end_date,
            attendance_statuses=attendance_statuses,
            department=department,
            search=search,
            check_in=check_in,
            check_out=check_out,
            location=location,
        )

        total = await self.db.scalar(
            select(func.count())
            .select_from(Attendance)
            .join(User, Attendance.user_id == User.id)
            .where(*conditions)
        ) or 0
        total_hours = await self.db.scalar(
            select(func.sum(Attendance.work_hours))
            .select_from(Attendance)
            .join(User, Attendance.user_id == User.id)
            .where(*conditions)
        ) or 0

        query = (
            select(Attendance, User)
            .join(User, Attendance.user_id == User.id)
            .where(*conditions)
            .order_by(Attendance.date.desc(), Attendance.id.desc())
        )
        if limit is not None:
            query = query.offset(skip).limit(limit)

        result = await self.db.execute(query)
        rows = [
            self._attendance_row(attendance, user)
            for attendance, user in result.all()
        ]

        return PaginatedAttendanceReportResponse(
            total=int(total),
            total_hours=float(total_hours),
            items=rows,
        )

    async def export_attendance_excel(
        self,
        current_user: User,
        start_date: DateType,
        end_date: DateType,
        user_id: int | None = None,
        user_ids: list[int] | None = None,
        attendance_statuses: list[AttendanceStatus] | None = None,
        department: str | None = None,
        search: str | None = None,
        check_in: str | None = None,
        check_out: str | None = None,
        location: str | None = None,
    ) -> bytes:
        report = await self.get_attendance_report(
            current_user=current_user,
            start_date=start_date,
            end_date=end_date,
            user_id=user_id,
            user_ids=user_ids,
            attendance_statuses=attendance_statuses,
            department=department,
            search=search,
            check_in=check_in,
            check_out=check_out,
            location=location,
            skip=0,
            limit=None,
        )

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Attendance"
        ws.append([
            "Employee ID",
            "Employee Name",
            "Department",
            "Designation",
            "Date",
            "Check In",
            "Check Out",
            "Location",
            "Status",
            "Work Hours",
            "Notes",
        ])
        for row in report.items:
            ws.append([
                row.employee_id,
                row.employee_name,
                row.department or "-",
                row.designation or "-",
                str(row.date),
                self._format_datetime(row.check_in),
                self._format_datetime(row.check_out),
                row.work_location.value if row.work_location else "-",
                row.status.value,
                row.work_hours,
                row.notes or "-",
            ])

        self._fit_columns(ws, [16, 24, 20, 24, 14, 22, 22, 20, 14, 12, 36])
        stream = BytesIO()
        wb.save(stream)
        return stream.getvalue()

    async def get_timesheets_report(
        self,
        current_user: User,
        start_date: DateType,
        end_date: DateType,
        user_id: int | None = None,
        user_ids: list[int] | None = None,
        timesheet_statuses: list[TimesheetStatus] | None = None,
        department: str | None = None,
        search: str | None = None,
        project_ids: list[int] | None = None,
        task_ids: list[int] | None = None,
        activities: list[str] | None = None,
        skip: int = 0,
        limit: int | None = 100,
    ) -> PaginatedTimesheetReportResponse:
        scope = await resolve_report_scope(
            self.db,
            current_user,
            requested_user_id=user_id,
            requested_user_ids=user_ids,
        )
        conditions = self._timesheet_conditions(
            scope=scope,
            start_date=start_date,
            end_date=end_date,
            timesheet_statuses=timesheet_statuses,
            department=department,
            search=search,
            project_ids=project_ids,
            task_ids=task_ids,
            activities=activities,
        )

        count_query = (
            select(func.count())
            .select_from(Timesheet)
            .join(User, Timesheet.user_id == User.id)
        )
        hours_query = (
            select(func.sum(Timesheet.hours))
            .select_from(Timesheet)
            .join(User, Timesheet.user_id == User.id)
        )
        if project_ids:
            count_query = count_query.join(Task, Timesheet.task_id == Task.id)
            hours_query = hours_query.join(Task, Timesheet.task_id == Task.id)
        total = await self.db.scalar(count_query.where(*conditions)) or 0
        total_hours = await self.db.scalar(hours_query.where(*conditions)) or 0

        query = (
            select(Timesheet)
            .join(User, Timesheet.user_id == User.id)
            .options(selectinload(Timesheet.user))
            .options(selectinload(Timesheet.approver))
            .options(selectinload(Timesheet.task).selectinload(Task.project))
        )
        if project_ids:
            query = query.join(Task, Timesheet.task_id == Task.id)
        query = query.where(*conditions).order_by(Timesheet.date.desc(), Timesheet.id.desc())
        if limit is not None:
            query = query.offset(skip).limit(limit)

        result = await self.db.execute(query)
        rows = [self._timesheet_row(timesheet) for timesheet in result.scalars().all()]

        return PaginatedTimesheetReportResponse(
            total=int(total),
            total_hours=float(total_hours),
            items=rows,
        )

    async def export_timesheets_excel(
        self,
        current_user: User,
        start_date: DateType,
        end_date: DateType,
        user_id: int | None = None,
        user_ids: list[int] | None = None,
        timesheet_statuses: list[TimesheetStatus] | None = None,
        department: str | None = None,
        search: str | None = None,
        project_ids: list[int] | None = None,
        task_ids: list[int] | None = None,
        activities: list[str] | None = None,
    ) -> bytes:
        report = await self.get_timesheets_report(
            current_user=current_user,
            start_date=start_date,
            end_date=end_date,
            user_id=user_id,
            user_ids=user_ids,
            timesheet_statuses=timesheet_statuses,
            department=department,
            search=search,
            project_ids=project_ids,
            task_ids=task_ids,
            activities=activities,
            skip=0,
            limit=None,
        )

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Timesheets"
        ws.append([
            "Employee ID",
            "Employee Name",
            "Department",
            "Designation",
            "Date",
            "Project",
            "Module",
            "Activity",
            "Description",
            "Hours",
            "Status",
            "Approved By",
            "Approved At",
        ])
        for row in report.items:
            ws.append([
                row.employee_id,
                row.employee_name,
                row.department or "-",
                row.designation or "-",
                str(row.date),
                row.project_name or "General Operations",
                row.task_name or "General Operations",
                row.activity or "-",
                row.description or "-",
                row.hours,
                row.status.value,
                row.approved_by_name or "-",
                self._format_datetime(row.approved_at),
            ])

        self._fit_columns(ws, [16, 24, 20, 24, 14, 26, 28, 18, 42, 10, 14, 24, 22])
        stream = BytesIO()
        wb.save(stream)
        return stream.getvalue()

    async def list_visible_employees(
        self,
        current_user: User,
        search: str | None = None,
        limit: int = 50,
    ) -> list[ReportEmployeeOption]:
        scope = await resolve_report_scope(self.db, current_user)
        conditions = self._scope_conditions(User.id, scope)
        conditions.extend(self._employee_filter_conditions(None, search))

        query = (
            select(User)
            .where(*conditions)
            .order_by(User.first_name.asc(), User.last_name.asc(), User.employee_id.asc())
            .limit(limit)
        )
        result = await self.db.execute(query)
        return [self._employee_option(user) for user in result.scalars().all()]

    def _attendance_conditions(
        self,
        scope: ReportScope,
        start_date: DateType,
        end_date: DateType,
        attendance_statuses: list[AttendanceStatus] | None = None,
        department: str | None = None,
        search: str | None = None,
        check_in: str | None = None,
        check_out: str | None = None,
        location: str | None = None,
    ) -> list:
        conditions = [
            Attendance.date >= start_date,
            Attendance.date <= end_date,
        ]
        conditions.extend(self._scope_conditions(Attendance.user_id, scope))
        if attendance_statuses:
            conditions.append(Attendance.status.in_(attendance_statuses))
        if location:
            conditions.append(cast(Attendance.work_location, String).ilike(f"%{location}%"))
        if check_in:
            conditions.append(cast(Attendance.check_in, String).ilike(f"%{check_in}%"))
        if check_out:
            conditions.append(cast(Attendance.check_out, String).ilike(f"%{check_out}%"))
        conditions.extend(self._employee_filter_conditions(department, search))
        return conditions

    def _timesheet_conditions(
        self,
        scope: ReportScope,
        start_date: DateType,
        end_date: DateType,
        timesheet_statuses: list[TimesheetStatus] | None = None,
        department: str | None = None,
        search: str | None = None,
        project_ids: list[int] | None = None,
        task_ids: list[int] | None = None,
        activities: list[str] | None = None,
    ) -> list:
        conditions = [
            Timesheet.date >= start_date,
            Timesheet.date <= end_date,
        ]
        conditions.extend(self._scope_conditions(Timesheet.user_id, scope))
        if timesheet_statuses:
            conditions.append(Timesheet.status.in_(timesheet_statuses))
        if project_ids:
            conditions.append(Task.project_id.in_(project_ids))
        if task_ids:
            conditions.append(Timesheet.task_id.in_(task_ids))
        if activities:
            activity_clauses = [Timesheet.activity.ilike(f"%{a}%") for a in activities]
            conditions.append(or_(*activity_clauses))
        conditions.extend(self._employee_filter_conditions(department, search))
        return conditions

    def _scope_conditions(self, user_id_column, scope: ReportScope) -> list:
        if scope.user_id is not None:
            return [user_id_column == scope.user_id]
        if scope.user_ids is not None:
            return [user_id_column.in_(scope.user_ids)]
        if scope.manager_id is not None:
            return [or_(User.manager_id == scope.manager_id, user_id_column == scope.manager_id)]
        return []

    def _employee_filter_conditions(self, department: str | None, search: str | None) -> list:
        conditions = []
        if department:
            conditions.append(User.department == department)
        if search:
            pattern = f"%{search}%"
            conditions.append(
                or_(
                    User.first_name.ilike(pattern),
                    User.last_name.ilike(pattern),
                    User.employee_id.ilike(pattern),
                    User.email.ilike(pattern),
                )
            )
        return conditions

    def _attendance_row(self, attendance: Attendance, user: User) -> AttendanceReportRow:
        return AttendanceReportRow(
            id=attendance.id,
            user_id=attendance.user_id,
            employee_id=user.employee_id,
            employee_name=self._employee_name(user),
            department=user.department,
            designation=user.designation,
            date=attendance.date,
            check_in=attendance.check_in,
            check_out=attendance.check_out,
            work_location=attendance.work_location,
            status=attendance.status,
            work_hours=float(attendance.work_hours or 0),
            notes=attendance.notes,
        )

    def _timesheet_row(self, timesheet: Timesheet) -> TimesheetReportRow:
        user = timesheet.user
        approver = timesheet.approver
        return TimesheetReportRow(
            id=timesheet.id,
            user_id=timesheet.user_id,
            employee_id=user.employee_id if user else f"#{timesheet.user_id}",
            employee_name=self._employee_name(user) if user else "Unknown Employee",
            department=user.department if user else None,
            designation=user.designation if user else None,
            date=timesheet.date,
            project_id=timesheet.project_id,
            project_name=timesheet.project_name,
            task_id=timesheet.task_id,
            task_name=timesheet.task_name,
            activity=timesheet.activity,
            description=timesheet.description,
            hours=float(timesheet.hours),
            status=timesheet.status,
            approved_by=timesheet.approved_by,
            approved_by_name=self._employee_name(approver) if approver else None,
            approved_at=timesheet.approved_at,
        )

    def _employee_name(self, user: User) -> str:
        return f"{user.first_name} {user.last_name or ''}".strip()

    def _employee_option(self, user: User) -> ReportEmployeeOption:
        return ReportEmployeeOption(
            id=user.id,
            employee_id=user.employee_id,
            employee_name=self._employee_name(user),
            email=user.email,
            department=user.department,
            designation=user.designation,
        )

    def _format_datetime(self, value: datetime | None) -> str:
        return value.strftime("%Y-%m-%d %H:%M") if value else "-"

    def _fit_columns(self, worksheet, widths: list[int]) -> None:
        for index, width in enumerate(widths, 1):
            worksheet.column_dimensions[get_column_letter(index)].width = width
