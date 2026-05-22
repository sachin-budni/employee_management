# File: backend/app/schemas/task.py
from datetime import date as DateType, datetime
from typing import Optional
from pydantic import BaseModel, Field
from app.models.task import TaskStatus


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    project_id: int
    assigned_to: list[int] = Field(default_factory=list)
    start_date: Optional[DateType] = None
    end_date: Optional[DateType] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    project_id: Optional[int] = None
    assigned_to: Optional[list[int]] = None
    status: Optional[TaskStatus] = None
    start_date: Optional[DateType] = None
    end_date: Optional[DateType] = None


class TaskStatusUpdate(BaseModel):
    status: TaskStatus


class AssigneeInfo(BaseModel):
    id: int
    name: str
    employee_id: str


class TaskResponse(BaseModel):
    id: int
    title: str
    project_id: int
    project_name: Optional[str] = None
    assignees: list[AssigneeInfo] = []
    assigned_by: int
    status: TaskStatus
    start_date: Optional[DateType] = None
    end_date: Optional[DateType] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
