# File: backend/app/repositories/consent.py
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.consent import UserConsent


class ConsentRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_user(self, user_id: int) -> list[UserConsent]:
        result = await self.db.execute(
            select(UserConsent).where(UserConsent.user_id == user_id)
        )
        return list(result.scalars().all())

    async def get_by_user_and_type(self, user_id: int, consent_type: str) -> UserConsent | None:
        result = await self.db.execute(
            select(UserConsent).where(
                and_(UserConsent.user_id == user_id, UserConsent.consent_type == consent_type)
            )
        )
        return result.scalar_one_or_none()

    async def create(self, consent: UserConsent) -> UserConsent:
        self.db.add(consent)
        await self.db.flush()
        await self.db.refresh(consent)
        return consent

    async def update(self, consent: UserConsent, data: dict) -> UserConsent:
        for key, value in data.items():
            setattr(consent, key, value)
        await self.db.flush()
        await self.db.refresh(consent)
        return consent
