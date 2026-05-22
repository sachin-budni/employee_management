# File: backend/app/services/holiday.py
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.holiday import Holiday
from app.repositories.holiday import HolidayRepository
from app.schemas.holiday import HolidayCreate, HolidayUpdate


class HolidayService:
    def __init__(self, db: AsyncSession):
        self.repo = HolidayRepository(db)

    async def get_all(self, year: int | None = None) -> list[Holiday]:
        return await self.repo.get_all(year=year)

    async def get_by_id(self, holiday_id: int) -> Holiday:
        holiday = await self.repo.get_by_id(holiday_id)
        if not holiday:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Holiday not found")
        return holiday

    async def create(self, data: HolidayCreate) -> Holiday:
        existing = await self.repo.get_by_date(data.date)
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Holiday already exists for this date")

        holiday = Holiday(
            name=data.name,
            date=data.date,
            description=data.description,
            is_optional=data.is_optional,
        )
        return await self.repo.create(holiday)

    async def update(self, holiday_id: int, data: HolidayUpdate) -> Holiday:
        holiday = await self.get_by_id(holiday_id)
        update_data = data.model_dump(exclude_unset=True)
        return await self.repo.update(holiday, update_data)

    async def delete(self, holiday_id: int) -> None:
        holiday = await self.get_by_id(holiday_id)
        await self.repo.delete(holiday)
