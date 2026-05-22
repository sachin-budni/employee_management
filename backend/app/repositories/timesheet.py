# File: backend/app/repositories/timesheet.py
from datetime import date as DateType
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.task import Task
from app.models.timesheet import Timesheet, TimesheetStatus
from app.models.user import User
from sqlalchemy import or_


class TimesheetRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, timesheet_id: int) -> Timesheet | None:
        result = await self.db.execute(
            select(Timesheet)
            .options(selectinload(Timesheet.task).selectinload(Task.project))
            .options(selectinload(Timesheet.user))
            .where(Timesheet.id == timesheet_id)
        )
        return result.scalar_one_or_none()

    async def get_by_ids(self, timesheet_ids: list[int]) -> list[Timesheet]:
        result = await self.db.execute(
            select(Timesheet)
            .options(selectinload(Timesheet.task).selectinload(Task.project))
            .options(selectinload(Timesheet.user))
            .where(Timesheet.id.in_(timesheet_ids))
            .order_by(Timesheet.date.asc())
        )
        return list(result.scalars().all())

    async def get_all(
        self,
        skip: int = 0,
        limit: int = 100,
        status: TimesheetStatus | None = None,
        start_date: DateType | None = None,
        end_date: DateType | None = None,
        name_search: str | None = None,
    ) -> tuple[int, list[Timesheet]]:
        query = (
            select(Timesheet)
            .options(selectinload(Timesheet.task).selectinload(Task.project))
            .options(selectinload(Timesheet.user))
        )
        if status is not None:
            query = query.where(Timesheet.status == status)
        if start_date is not None:
            query = query.where(Timesheet.date >= start_date)
        if end_date is not None:
            query = query.where(Timesheet.date <= end_date)
        if name_search:
            search_pattern = f"%{name_search}%"
            query = query.join(User, Timesheet.user_id == User.id).where(
                or_(
                    User.first_name.ilike(search_pattern),
                    User.last_name.ilike(search_pattern),
                    User.employee_id.ilike(search_pattern)
                )
            )
        count_query = select(func.count()).select_from(query.subquery())
        total = await self.db.scalar(count_query)
        
        query = query.order_by(Timesheet.date.desc()).offset(skip).limit(limit)
        result = await self.db.execute(query)
        return total, list(result.scalars().all())

    async def get_for_manager(
        self,
        manager_id: int,
        skip: int = 0,
        limit: int = 100,
        status: TimesheetStatus | None = None,
        start_date: DateType | None = None,
        end_date: DateType | None = None,
        name_search: str | None = None,
    ) -> tuple[int, list[Timesheet]]:
        query = (
            select(Timesheet)
            .join(User, Timesheet.user_id == User.id)
            .options(selectinload(Timesheet.task).selectinload(Task.project))
            .options(selectinload(Timesheet.user))
            .where(or_(User.manager_id == manager_id, Timesheet.user_id == manager_id))
        )
        if status is not None:
            query = query.where(Timesheet.status == status)
        if start_date is not None:
            query = query.where(Timesheet.date >= start_date)
        if end_date is not None:
            query = query.where(Timesheet.date <= end_date)
        if name_search:
            search_pattern = f"%{name_search}%"
            query = query.where(
                or_(
                    User.first_name.ilike(search_pattern),
                    User.last_name.ilike(search_pattern),
                    User.employee_id.ilike(search_pattern)
                )
            )
        count_query = select(func.count()).select_from(query.subquery())
        total = await self.db.scalar(count_query)
        
        query = query.order_by(Timesheet.date.desc()).offset(skip).limit(limit)
        result = await self.db.execute(query)
        return total, list(result.scalars().all())

    async def get_for_super_manager(
        self,
        skip: int = 0,
        limit: int = 100,
        status: TimesheetStatus | None = None,
    ) -> list[Timesheet]:
        # Deprecated: Super Managers now use get_all() visibility.
        return await self.get_all(skip=skip, limit=limit, status=status)

    async def get_by_user(
        self,
        user_id: int,
        skip: int = 0,
        limit: int = 100,
        status: TimesheetStatus | None = None,
        start_date: DateType | None = None,
        end_date: DateType | None = None,
    ) -> tuple[int, list[Timesheet]]:
        query = (
            select(Timesheet)
            .options(selectinload(Timesheet.task).selectinload(Task.project))
            .where(Timesheet.user_id == user_id)
        )
        if status is not None:
            query = query.where(Timesheet.status == status)
        if start_date is not None:
            query = query.where(Timesheet.date >= start_date)
        if end_date is not None:
            query = query.where(Timesheet.date <= end_date)
        
        count_query = select(func.count()).select_from(query.subquery())
        total = await self.db.scalar(count_query)
        
        query = query.order_by(Timesheet.date.desc()).offset(skip).limit(limit)
        result = await self.db.execute(query)
        return total, list(result.scalars().all())

    async def get_all_by_date_range(
        self,
        start_date: DateType,
        end_date: DateType,
    ) -> list[Timesheet]:
        result = await self.db.execute(
            select(Timesheet)
            .options(selectinload(Timesheet.task).selectinload(Task.project))
            .where(
                Timesheet.date >= start_date,
                Timesheet.date <= end_date,
            )
            .order_by(Timesheet.date.asc(), Timesheet.created_at.asc())
        )
        return list(result.scalars().all())

    async def get_by_user_and_date_range(
        self,
        user_id: int,
        start_date: DateType,
        end_date: DateType,
    ) -> list[Timesheet]:
        result = await self.db.execute(
            select(Timesheet)
            .options(selectinload(Timesheet.task).selectinload(Task.project))
            .where(
                Timesheet.user_id == user_id,
                Timesheet.date >= start_date,
                Timesheet.date <= end_date,
            )
            .order_by(Timesheet.date.asc(), Timesheet.created_at.asc())
        )
        return list(result.scalars().all())

    async def create(self, timesheet: Timesheet) -> Timesheet:
        self.db.add(timesheet)
        await self.db.flush()
        await self.db.refresh(timesheet)
        return timesheet

    async def update(self, timesheet: Timesheet, data: dict, include_none: bool = False) -> Timesheet:
        for key, value in data.items():
            if include_none or value is not None:
                setattr(timesheet, key, value)
        await self.db.flush()
        await self.db.refresh(timesheet)
        return timesheet

    async def delete(self, timesheet: Timesheet) -> None:
        await self.db.delete(timesheet)
        await self.db.flush()
