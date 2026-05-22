# File: backend/app/schemas/governance.py
from datetime import date as DateType
from pydantic import BaseModel


class LeaveFairnessEntry(BaseModel):
    department: str | None
    total_requests: int
    approved: int
    rejected: int
    pending: int
    approval_rate: float


class LeaveFairnessReport(BaseModel):
    by_department: list[LeaveFairnessEntry]
    org_average_approval_rate: float


class ManagerApprovalEntry(BaseModel):
    manager_id: int
    manager_name: str
    total_decisions: int
    approved: int
    rejected: int
    approval_rate: float


class ManagerApprovalReport(BaseModel):
    managers: list[ManagerApprovalEntry]
    org_average_approval_rate: float


class AttendanceConsistencyEntry(BaseModel):
    reception_user_id: int
    reception_name: str
    total_markings: int
    present_count: int
    late_count: int
    absent_count: int
    late_rate: float


class AttendanceConsistencyReport(BaseModel):
    reception_staff: list[AttendanceConsistencyEntry]


class TaskDistributionEntry(BaseModel):
    user_id: int
    user_name: str
    department: str | None
    total_tasks: int
    pending: int
    in_progress: int
    completed: int
    overdue: int


class TaskDistributionReport(BaseModel):
    distribution: list[TaskDistributionEntry]
    avg_tasks_per_employee: float


class OvertimeEntry(BaseModel):
    user_id: int
    user_name: str
    department: str | None
    overtime_days: int
    avg_work_hours: float
    max_work_hours: float


class OvertimeReport(BaseModel):
    employees: list[OvertimeEntry]
    threshold_hours: float
    period_start: DateType
    period_end: DateType
