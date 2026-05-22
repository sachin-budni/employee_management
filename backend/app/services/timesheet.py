# File: backend/app/services/timesheet.py
from app import now_ist
from collections import defaultdict
from datetime import date as DateType, datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.task import Task
from app.models.timesheet import Timesheet, TimesheetStatus
from app.models.user import User, UserRole
from app.repositories.timesheet import TimesheetRepository
from app.schemas.timesheet import (
    TimesheetApproval,
    TimesheetCreate,
    WeeklyTimesheetEntry,
    WeeklyTimesheetResponse,
    WeeklyTimesheetSaveRequest,
)
from app.services.report_scope import assert_owner_in_scope


class TimesheetService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = TimesheetRepository(db)

    async def get_all(
        self,
        current_user: User,
        skip: int = 0,
        limit: int = 100,
        ts_status: TimesheetStatus | None = None,
        start_date: DateType | None = None,
        end_date: DateType | None = None,
        name_search: str | None = None,
    ) -> tuple[int, list[Timesheet]]:
        # Visibility rules:
        # - Managers can see their own timesheets and employee timesheets of their direct reports.
        # - Super Managers can see all timesheets.
        # - Admin/HR fall back to all (but approval is still restricted in _assert_approval_allowed).
        if current_user.role == UserRole.Manager:
            return await self.repo.get_for_manager(
                current_user.id,
                skip=skip,
                limit=limit,
                status=ts_status,
                start_date=start_date,
                end_date=end_date,
                name_search=name_search,
            )
        if current_user.role == UserRole.SuperManager:
            return await self.repo.get_all(skip=skip, limit=limit, status=ts_status, start_date=start_date, end_date=end_date, name_search=name_search)
        return await self.repo.get_all(skip=skip, limit=limit, status=ts_status, start_date=start_date, end_date=end_date, name_search=name_search)

    async def get_my_timesheets(
        self,
        user_id: int,
        skip: int = 0,
        limit: int = 100,
        ts_status: TimesheetStatus | None = None,
        start_date: DateType | None = None,
        end_date: DateType | None = None,
    ) -> tuple[int, list[Timesheet]]:
        return await self.repo.get_by_user(
            user_id, skip=skip, limit=limit, status=ts_status, start_date=start_date, end_date=end_date
        )

    async def get_by_ids(self, ids: list[int]) -> list[Timesheet]:
        return await self.repo.get_by_ids(ids)

    async def get_by_ids_visible_to(self, ids: list[int], current_user: User) -> list[Timesheet]:
        timesheets = await self.repo.get_by_ids(ids)
        for timesheet in timesheets:
            if timesheet.user is None:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Timesheet owner not loaded")
            assert_owner_in_scope(current_user, timesheet.user)
        return timesheets

    async def get_all_week_timesheets(self, week_start: DateType) -> WeeklyTimesheetResponse:
        start_date, end_date = self._week_bounds(week_start)
        entries = await self.repo.get_all_by_date_range(start_date, end_date)
        return WeeklyTimesheetResponse(
            week_start=start_date,
            week_end=end_date,
            entries=entries,
        )

    async def get_my_week_timesheets(self, user_id: int, week_start: DateType) -> WeeklyTimesheetResponse:
        start_date, end_date = self._week_bounds(week_start)
        entries = await self.repo.get_by_user_and_date_range(user_id, start_date, end_date)
        week_entries = [entry for entry in entries if entry.task_id is not None]
        return WeeklyTimesheetResponse(
            week_start=start_date,
            week_end=end_date,
            entries=week_entries,
        )

    async def create(self, user_id: int, data: TimesheetCreate) -> Timesheet:
        timesheet = Timesheet(
            user_id=user_id,
            task_id=data.task_id,
            date=data.date,
            hours=data.hours,
            activity=data.activity,
            description=data.description,
        )
        return await self.repo.create(timesheet)

    async def save_my_week_timesheets(
        self,
        user_id: int,
        data: WeeklyTimesheetSaveRequest,
    ) -> WeeklyTimesheetResponse:
        start_date, end_date = self._week_bounds(data.week_start)
        normalized_entries = await self._normalize_week_entries(
            user_id=user_id,
            entries=data.entries,
            week_start=start_date,
            week_end=end_date,
        )

        existing_entries = await self.repo.get_by_user_and_date_range(user_id, start_date, end_date)
        existing_by_key: dict[str, list[Timesheet]] = defaultdict(list)
        for entry in existing_entries:
            if entry.task_id is None:
                continue
            existing_by_key[self._entry_key(entry.task_id, entry.date, entry.activity)].append(entry)

        for entry in normalized_entries:
            entry_key = self._entry_key(entry.task_id, entry.date, entry.activity)
            matching_entries = existing_by_key.pop(entry_key, [])

            if matching_entries:
                primary_entry = matching_entries[0]
                await self.repo.update(
                    primary_entry,
                    {
                        "task_id": entry.task_id,
                        "date": entry.date,
                        "hours": entry.hours,
                        "activity": entry.activity,
                        "description": entry.description,
                        "status": TimesheetStatus.Pending,
                        "approved_by": None,
                        "approved_at": None,
                    },
                    include_none=True,
                )
                for duplicate_entry in matching_entries[1:]:
                    await self.repo.delete(duplicate_entry)
                continue

            await self.repo.create(
                Timesheet(
                    user_id=user_id,
                    task_id=entry.task_id,
                    date=entry.date,
                    hours=entry.hours,
                    activity=entry.activity,
                    description=entry.description,
                )
            )

        for stale_entries in existing_by_key.values():
            for stale_entry in stale_entries:
                await self.repo.delete(stale_entry)

        return await self.get_my_week_timesheets(user_id, start_date)

    async def approve(self, timesheet_id: int, approver_id: int, data: TimesheetApproval) -> Timesheet:
        timesheet = await self.repo.get_by_id(timesheet_id)
        if not timesheet:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Timesheet not found")
        if timesheet.status != TimesheetStatus.Pending:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Timesheet already processed")

        approver = await self.db.get(User, approver_id)
        if not approver:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approver not found")

        self._assert_approval_allowed(timesheet, approver)

        update_data = {
            "status": data.status,
            "approved_by": approver_id,
            "approved_at": now_ist(),
        }
        return await self.repo.update(timesheet, update_data)

    async def reject(self, timesheet_id: int, rejector_id: int) -> None:
        timesheet = await self.repo.get_by_id(timesheet_id)
        if not timesheet:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Timesheet not found")
        if timesheet.status != TimesheetStatus.Pending:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Timesheet already processed")

        rejector = await self.db.get(User, rejector_id)
        if not rejector:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rejector not found")

        self._assert_approval_allowed(timesheet, rejector)
        await self.repo.update(
            timesheet,
            {
                "status": TimesheetStatus.Rejected,
                "approved_by": rejector_id,
                "approved_at": now_ist(),
            },
        )

    async def reject_bulk(self, timesheet_ids: list[int], rejector_id: int) -> int:
        rejector = await self.db.get(User, rejector_id)
        if not rejector:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rejector not found")
        timesheets = await self.repo.get_by_ids(timesheet_ids)
        rejected = 0
        for ts in timesheets:
            if ts.status == TimesheetStatus.Pending:
                self._assert_approval_allowed(ts, rejector)
                await self.repo.update(
                    ts,
                    {
                        "status": TimesheetStatus.Rejected,
                        "approved_by": rejector_id,
                        "approved_at": now_ist(),
                    },
                )
                rejected += 1
        return rejected

    async def approve_bulk(self, timesheet_ids: list[int], approver_id: int) -> int:
        approver = await self.db.get(User, approver_id)
        if not approver:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approver not found")
        timesheets = await self.repo.get_by_ids(timesheet_ids)
        approved = 0
        for ts in timesheets:
            if ts.status == TimesheetStatus.Pending:
                self._assert_approval_allowed(ts, approver)
                await self.repo.update(
                    ts,
                    {
                        "status": TimesheetStatus.Approved,
                        "approved_by": approver_id,
                        "approved_at": now_ist(),
                    },
                )
                approved += 1
        return approved

    def _assert_approval_allowed(self, timesheet: Timesheet, approver: User) -> None:
        """
        Rule:
        - If the timesheet owner is a Manager, only a Super Manager (or Admin) can approve/reject it.
        - If the timesheet owner is an Employee, only their assigned manager can approve/reject it.
        """
        owner = getattr(timesheet, "user", None)
        if not owner:
            # Should be loaded by repository; fail closed.
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Timesheet owner not loaded")

        # Super Manager (and Admin) can approve/reject any timesheet.
        if approver.role in {UserRole.SuperManager, UserRole.Admin}:
            return

        if owner.role == UserRole.Employee:
            if owner.manager_id is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Employee has no manager assigned for timesheet approval",
                )
            if approver.id != owner.manager_id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Employee timesheets can only be approved by their manager",
                )

        if owner.role == UserRole.Manager and approver.role not in {UserRole.SuperManager, UserRole.Admin}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Manager timesheets can only be approved by a Super Manager",
            )

    async def _normalize_week_entries(
        self,
        user_id: int,
        entries: list[WeeklyTimesheetEntry],
        week_start: DateType,
        week_end: DateType,
    ) -> list[WeeklyTimesheetEntry]:
        aggregated_entries: dict[str, WeeklyTimesheetEntry] = {}

        for entry in entries:
            entry_date = entry.date
            if entry_date < week_start or entry_date > week_end:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Timesheet date {entry_date.isoformat()} is outside the selected week.",
                )
            if entry_date.weekday() >= 5:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Weekend entries are not allowed in weekly timesheets.",
                )

            normalized_activity = entry.activity.strip()
            normalized_description = entry.description.strip() if entry.description else None
            entry_key = self._entry_key(entry.task_id, entry_date, normalized_activity)

            if entry_key in aggregated_entries:
                current_entry = aggregated_entries[entry_key]
                current_entry.hours = round(current_entry.hours + entry.hours, 2)
                if normalized_description is not None:
                    current_entry.description = normalized_description
                continue

            aggregated_entries[entry_key] = WeeklyTimesheetEntry(
                task_id=entry.task_id,
                date=entry_date,
                hours=round(entry.hours, 2),
                activity=normalized_activity,
                description=normalized_description,
            )

        self._validate_daily_totals(list(aggregated_entries.values()))
        await self._ensure_tasks_are_assigned_to_user(
            user_id,
            [entry.task_id for entry in aggregated_entries.values()],
        )

        return sorted(
            aggregated_entries.values(),
            key=lambda entry: (entry.date, entry.task_id, entry.activity.lower()),
        )

    def _validate_daily_totals(self, entries: list[WeeklyTimesheetEntry]) -> None:
        daily_totals: dict[DateType, float] = defaultdict(float)

        for entry in entries:
            daily_totals[entry.date] += entry.hours

        for entry_date, total_hours in daily_totals.items():
            if total_hours > 9:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Total hours for {entry_date.isoformat()} cannot exceed 9.",
                )

    async def _ensure_tasks_are_assigned_to_user(self, user_id: int, task_ids: list[int]) -> None:
        unique_task_ids = sorted(set(task_ids))
        if not unique_task_ids:
            return

        result = await self.db.execute(
            select(Task)
            .where(
                Task.id.in_(unique_task_ids),
                Task.assignees.any(User.id == user_id),
            )
        )
        allowed_tasks = list(result.scalars().all())
        allowed_task_ids = {task.id for task in allowed_tasks}
        missing_task_ids = [task_id for task_id in unique_task_ids if task_id not in allowed_task_ids]

        if missing_task_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Not allowed to log weekly time for tasks: {missing_task_ids}",
            )

    def _week_bounds(self, value: DateType) -> tuple[DateType, DateType]:
        start_date = value - timedelta(days=value.weekday())
        end_date = start_date + timedelta(days=6)
        return start_date, end_date

    def _entry_key(self, task_id: int, entry_date: DateType, activity: str | None) -> str:
        normalized_activity = (activity or "").strip().lower()
        return f"{task_id}|{entry_date.isoformat()}|{normalized_activity}"
