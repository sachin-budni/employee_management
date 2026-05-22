# File: backend/app/schemas/attendance.py
from datetime import date as DateType, datetime
from typing import Optional
from pydantic import BaseModel, Field
from app.models.attendance import AttendanceStatus
from app.models.user import WorkLocation


class CheckInRequest(BaseModel):
    employee_id: str = Field(..., min_length=1)
    notes: Optional[str] = None


class CheckOutRequest(BaseModel):
    employee_id: str = Field(..., min_length=1)
    notes: Optional[str] = None


class AttendanceResponse(BaseModel):
    id: int
    user_id: int
    date: DateType
    check_in: Optional[datetime] = None
    check_out: Optional[datetime] = None
    status: AttendanceStatus
    work_location: Optional[WorkLocation] = None
    work_hours: Optional[float] = None
    notes: Optional[str] = None
    marked_by: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class AttendanceFilter(BaseModel):
    user_id: Optional[int] = None
    start_date: Optional[DateType] = None
    end_date: Optional[DateType] = None
    status: Optional[AttendanceStatus] = None
    department: Optional[str] = None


class AttendanceReport(BaseModel):
    total_employees: int
    present: int
    absent: int
    half_day: int
    late: int
    on_leave: int
    date: DateType
    wfh_hours: float = 0.0
    leave_hours: float = 0.0
    total_hours: float = 0.0
    leakage_hours: float = 0.0


class AttendanceAnalyticsSummary(BaseModel):
    wfh_hours: float
    wfh_count: int = 0
    leave_hours: float
    leave_count: int = 0
    leakage_hours: float
    expected_hours: float
    actual_hours: float
    office_hours_per_day: float = 9.0
    period_start: DateType
    period_end: DateType


class DashboardStatusResponse(BaseModel):
    not_checked_in: int
    checked_in: int
    checked_out: int


class LocationHoursEntry(BaseModel):
    location: str
    hours: float


class MyAttendanceStatusResponse(BaseModel):
    status: str
    check_in_time: Optional[datetime] = None
    check_out_time: Optional[datetime] = None
    work_location: Optional[WorkLocation] = None
    location_hours: list[LocationHoursEntry] = []
