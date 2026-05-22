# File: backend/app/repositories/leave.py
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload
from app.models.leave import Leave


class LeaveRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, leave_id: int) -> Leave | None:
        result = await self.db.execute(select(Leave).where(Leave.id == leave_id))
        return result.scalar_one_or_none()

    async def get_all(self, skip: int = 0, limit: int = 100, manager_id: int | None = None) -> list[Leave]:
        query = select(Leave).options(joinedload(Leave.user))
        if manager_id is not None:
            from sqlalchemy import or_
            from app.models.user import User
            query = query.join(User, Leave.user_id == User.id).where(
                or_(User.manager_id == manager_id, Leave.user_id == manager_id)
            )
        query = query.order_by(Leave.created_at.desc()).offset(skip).limit(limit)
        result = await self.db.execute(query)
        return list(result.unique().scalars().all())

    async def get_by_user(self, user_id: int, skip: int = 0, limit: int = 100) -> list[Leave]:
        result = await self.db.execute(
            select(Leave)
            .options(joinedload(Leave.user))
            .where(Leave.user_id == user_id)
            .order_by(Leave.created_at.desc())
            .offset(skip).limit(limit)
        )
        return list(result.unique().scalars().all())

    async def create(self, leave: Leave) -> Leave:
        self.db.add(leave)
        await self.db.flush()
        await self.db.refresh(leave)
        return leave

    async def get_overlapping_leave(self, user_id: int, start_date, end_date) -> Leave | None:
        from sqlalchemy import and_
        query = select(Leave).where(
            and_(
                Leave.user_id == user_id,
                Leave.start_date <= end_date,
                Leave.end_date >= start_date,
            )
        )
        result = await self.db.execute(query)
        return result.scalars().first()

    async def update(self, leave: Leave, data: dict) -> Leave:
        for key, value in data.items():
            if value is not None:
                setattr(leave, key, value)
        await self.db.flush()
        await self.db.refresh(leave)
        return leave

    async def delete(self, leave: Leave) -> None:
        await self.db.delete(leave)
        await self.db.flush()
