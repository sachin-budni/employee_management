# File: backend/app/repositories/holiday.py
from datetime import date
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.holiday import Holiday


class HolidayRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, holiday_id: int) -> Holiday | None:
        result = await self.db.execute(select(Holiday).where(Holiday.id == holiday_id))
        return result.scalar_one_or_none()

    async def get_all(self, year: int | None = None) -> list[Holiday]:
        query = select(Holiday)
        if year is not None:
            from sqlalchemy import extract
            query = query.where(extract("year", Holiday.date) == year)
        query = query.order_by(Holiday.date.asc())
        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def get_range(self, start_date: date, end_date: date) -> list[Holiday]:
        query = select(Holiday).where(Holiday.date.between(start_date, end_date))
        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def get_by_date(self, holiday_date: date) -> Holiday | None:
        result = await self.db.execute(select(Holiday).where(Holiday.date == holiday_date))
        return result.scalar_one_or_none()

    async def create(self, holiday: Holiday) -> Holiday:
        self.db.add(holiday)
        await self.db.flush()
        await self.db.refresh(holiday)
        return holiday

    async def update(self, holiday: Holiday, data: dict) -> Holiday:
        for key, value in data.items():
            if value is not None:
                setattr(holiday, key, value)
        await self.db.flush()
        await self.db.refresh(holiday)
        return holiday

    async def delete(self, holiday: Holiday) -> None:
        await self.db.delete(holiday)
        await self.db.flush()
