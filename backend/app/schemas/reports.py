from datetime import date as DateType, datetime
from typing import Optional

from pydantic import BaseModel

from app.models.attendance import AttendanceStatus
from app.models.timesheet import TimesheetStatus
from app.models.user import WorkLocation


class AttendanceReportRow(BaseModel):
    id: int
    user_id: int
    employee_id: str
    employee_name: str
    department: Optional[str] = None
    designation: Optional[str] = None
    date: DateType
    check_in: Optional[datetime] = None
    check_out: Optional[datetime] = None
    work_location: Optional[WorkLocation] = None
    status: AttendanceStatus
    work_hours: float = 0.0
    notes: Optional[str] = None


class PaginatedAttendanceReportResponse(BaseModel):
    total: int
    total_hours: float = 0.0
    items: list[AttendanceReportRow]


class TimesheetReportRow(BaseModel):
    id: int
    user_id: int
    employee_id: str
    employee_name: str
    department: Optional[str] = None
    designation: Optional[str] = None
    date: DateType
    project_id: Optional[int] = None
    project_name: Optional[str] = None
    task_id: Optional[int] = None
    task_name: Optional[str] = None
    activity: Optional[str] = None
    description: Optional[str] = None
    hours: float
    status: TimesheetStatus
    approved_by: Optional[int] = None
    approved_by_name: Optional[str] = None
    approved_at: Optional[datetime] = None


class PaginatedTimesheetReportResponse(BaseModel):
    total: int
    total_hours: float = 0.0
    items: list[TimesheetReportRow]


class ReportEmployeeOption(BaseModel):
    id: int
    employee_id: str
    employee_name: str
    email: str
    department: Optional[str] = None
    designation: Optional[str] = None
