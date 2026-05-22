# File: backend/app/routers/governance.py
from datetime import date
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.auth.jwt import require_role
from app.models.user import User
from app.schemas.governance import (
    LeaveFairnessReport,
    ManagerApprovalReport,
    AttendanceConsistencyReport,
    TaskDistributionReport,
    OvertimeReport,
)
from app.services.governance import GovernanceService

router = APIRouter()


@router.get("/leave-fairness", response_model=LeaveFairnessReport)
async def leave_fairness_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = GovernanceService(db)
    return await service.get_leave_fairness()


@router.get("/manager-approvals", response_model=ManagerApprovalReport)
async def manager_approval_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = GovernanceService(db)
    return await service.get_manager_approval_rates()


@router.get("/attendance-consistency", response_model=AttendanceConsistencyReport)
async def attendance_consistency_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = GovernanceService(db)
    return await service.get_attendance_consistency()


@router.get("/task-distribution", response_model=TaskDistributionReport)
async def task_distribution_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = GovernanceService(db)
    return await service.get_task_distribution()


@router.get("/overtime-report", response_model=OvertimeReport)
async def overtime_report(
    period_start: date | None = None,
    period_end: date | None = None,
    threshold_hours: float = Query(9.0, ge=1.0, le=24.0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = GovernanceService(db)
    return await service.get_overtime_report(
        period_start=period_start,
        period_end=period_end,
        threshold_hours=threshold_hours,
    )
