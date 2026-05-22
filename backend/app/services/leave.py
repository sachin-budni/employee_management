# File: backend/app/services/leave.py
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.leave import Leave, LeaveType
from app.repositories.leave import LeaveRepository
from app.repositories.attendance import AttendanceRepository
from app.repositories.holiday import HolidayRepository
from app.schemas.leave import LeaveCreate, LeaveResponse


class LeaveService:
    def __init__(self, db: AsyncSession):
        self.repo = LeaveRepository(db)
        self.attendance_repo = AttendanceRepository(db)
        self.holiday_repo = HolidayRepository(db)

    @staticmethod
    def _to_response(leave: Leave) -> LeaveResponse:
        user = leave.user
        return LeaveResponse(
            id=leave.id,
            user_id=leave.user_id,
            employee_id=user.employee_id if user else None,
            employee_name=f"{user.first_name} {user.last_name}" if user else None,
            leave_type=leave.leave_type,
            start_date=leave.start_date,
            end_date=leave.end_date,
            reason=leave.reason,
            created_at=leave.created_at,
            updated_at=leave.updated_at,
        )

    async def get_all(self, skip: int = 0, limit: int = 100, manager_id: int | None = None) -> list[LeaveResponse]:
        leaves = await self.repo.get_all(skip=skip, limit=limit, manager_id=manager_id)
        return [self._to_response(l) for l in leaves]

    async def get_my_leaves(self, user_id: int, skip: int = 0, limit: int = 100) -> list[LeaveResponse]:
        leaves = await self.repo.get_by_user(user_id, skip=skip, limit=limit)
        return [self._to_response(l) for l in leaves]

    async def create(self, user_id: int, data: LeaveCreate) -> Leave:
        # Validate that start and end dates are not on weekends
        if data.start_date.weekday() >= 5:
            day_name = "Saturday" if data.start_date.weekday() == 5 else "Sunday"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Start date ({data.start_date}) falls on {day_name}. Leave/WFH cannot be applied on weekends."
            )
        if data.end_date.weekday() >= 5:
            day_name = "Saturday" if data.end_date.weekday() == 5 else "Sunday"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"End date ({data.end_date}) falls on {day_name}. Leave/WFH cannot be applied on weekends."
            )

        # Validate that start and end dates are not on holidays
        holidays = await self.holiday_repo.get_range(data.start_date, data.end_date)
        holiday_dates = {h.date: h.name for h in holidays}

        if data.start_date in holiday_dates:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Start date ({data.start_date}) is a holiday ({holiday_dates[data.start_date]}). Leave/WFH cannot be applied on holidays."
            )
        if data.end_date in holiday_dates:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"End date ({data.end_date}) is a holiday ({holiday_dates[data.end_date]}). Leave/WFH cannot be applied on holidays."
            )

        # Validate the range contains at least one working day
        working_days = 0
        current = data.start_date
        while current <= data.end_date:
            if current.weekday() < 5 and current not in holiday_dates:
                working_days += 1
            current += timedelta(days=1)
        if working_days == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The selected date range does not contain any working days."
            )

        # Check for overlapping leaves/WFH
        existing = await self.repo.get_overlapping_leave(user_id, data.start_date, data.end_date)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Conflict: A '{existing.leave_type.value}' is already applied for an overlapping period ({existing.start_date} to {existing.end_date})."
            )

        # Block leave/WFH if the employee has already checked in on any day in the range
        checked_in_dates = await self.attendance_repo.get_checked_in_dates_in_range(
            user_id, data.start_date, data.end_date
        )
        if checked_in_dates:
            dates_str = ", ".join(d.strftime("%Y-%m-%d") for d in checked_in_dates)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot apply {data.leave_type.value}: You have already checked in on the following date(s): {dates_str}. Please cancel your attendance first."
            )

        leave = Leave(
            user_id=user_id,
            leave_type=data.leave_type,
            start_date=data.start_date,
            end_date=data.end_date,
            reason=data.reason,
        )
        return await self.repo.create(leave)

    async def delete(self, leave_id: int) -> None:
        leave = await self.repo.get_by_id(leave_id)
        if not leave:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Leave record not found"
            )
        await self.repo.delete(leave)
