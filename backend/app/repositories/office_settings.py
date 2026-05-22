# File: backend/app/repositories/office_settings.py
from datetime import time
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.office_settings import OfficeSettings


class OfficeSettingsRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get(self) -> OfficeSettings:
        result = await self.db.execute(select(OfficeSettings).where(OfficeSettings.id == 1))
        settings = result.scalar_one_or_none()
        if not settings:
            settings = OfficeSettings(id=1, check_in_time=time(9, 0), check_out_time=time(18, 0), late_threshold_minutes=15)
            self.db.add(settings)
            await self.db.flush()
            await self.db.refresh(settings)
        return settings

    async def update(self, settings: OfficeSettings, data: dict) -> OfficeSettings:
        for key, value in data.items():
            if value is not None:
                setattr(settings, key, value)
        await self.db.flush()
        await self.db.refresh(settings)
        return settings
