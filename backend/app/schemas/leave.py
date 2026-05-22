# File: backend/app/schemas/leave.py
from datetime import date as DateType, datetime
from typing import Optional
from pydantic import BaseModel, Field, model_validator
from app.models.leave import LeaveType


class LeaveCreate(BaseModel):
    leave_type: LeaveType
    start_date: DateType
    end_date: DateType
    reason: str = ""

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("end_date must be >= start_date")
        return self


class LeaveResponse(BaseModel):
    id: int
    user_id: int
    employee_id: Optional[str] = None
    employee_name: Optional[str] = None
    leave_type: LeaveType
    start_date: DateType
    end_date: DateType
    reason: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
