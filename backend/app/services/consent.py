# File: backend/app/services/consent.py
from app import now_ist
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.consent import UserConsent
from app.repositories.consent import ConsentRepository
from app.schemas.consent import ConsentUpdate, ConsentSummary, CONSENT_TYPES


class ConsentService:
    def __init__(self, db: AsyncSession):
        self.repo = ConsentRepository(db)

    async def get_my_consents(self, user_id: int) -> ConsentSummary:
        consents = await self.repo.get_by_user(user_id)
        summary = {ct: False for ct in CONSENT_TYPES}
        for c in consents:
            if c.consent_type in summary:
                summary[c.consent_type] = c.is_granted
        return ConsentSummary(**summary)

    async def update_consents(self, user_id: int, data: ConsentUpdate) -> ConsentSummary:
        now = now_ist()
        consent_data = data.model_dump()

        for consent_type, is_granted in consent_data.items():
            existing = await self.repo.get_by_user_and_type(user_id, consent_type)
            if existing:
                update_fields = {"is_granted": is_granted, "updated_at": now}
                if is_granted and not existing.is_granted:
                    update_fields["granted_at"] = now
                    update_fields["withdrawn_at"] = None
                elif not is_granted and existing.is_granted:
                    update_fields["withdrawn_at"] = now
                await self.repo.update(existing, update_fields)
            else:
                consent = UserConsent(
                    user_id=user_id,
                    consent_type=consent_type,
                    is_granted=is_granted,
                    granted_at=now if is_granted else None,
                )
                await self.repo.create(consent)

        return await self.get_my_consents(user_id)

    async def get_all_user_consents(self, user_id: int) -> list[UserConsent]:
        return await self.repo.get_by_user(user_id)
