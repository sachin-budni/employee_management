# File: backend/app/schemas/timesheet.py
from datetime import date as DateType, datetime
from typing import Optional
from pydantic import BaseModel, Field
from app.models.timesheet import TimesheetStatus


class TimesheetCreate(BaseModel):
    task_id: Optional[int] = None
    date: DateType
    hours: float = Field(..., gt=0, le=24)
    activity: Optional[str] = None
    description: Optional[str] = None


class TimesheetApproval(BaseModel):
    status: TimesheetStatus


class WeeklyTimesheetEntry(BaseModel):
    task_id: int
    date: DateType
    hours: float = Field(..., gt=0, le=9)
    activity: str = Field(..., min_length=1, max_length=50)
    description: Optional[str] = None


class WeeklyTimesheetSaveRequest(BaseModel):
    week_start: DateType
    entries: list[WeeklyTimesheetEntry] = Field(default_factory=list)


class TimesheetResponse(BaseModel):
    id: int
    user_id: int
    task_id: Optional[int] = None
    project_id: Optional[int] = None
    task_name: Optional[str] = None
    project_name: Optional[str] = None
    date: DateType
    hours: float
    activity: Optional[str] = None
    description: Optional[str] = None
    status: TimesheetStatus
    approved_by: Optional[int] = None
    approved_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PaginatedTimesheetResponse(BaseModel):
    total: int
    total_hours: float = 0.0
    items: list[TimesheetResponse]


class WeeklyTimesheetResponse(BaseModel):
    week_start: DateType
    week_end: DateType
    entries: list[TimesheetResponse]
