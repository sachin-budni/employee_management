# File: backend/app/repositories/feedback.py
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.feedback import Feedback, FeedbackCategory, FeedbackStatus


class FeedbackRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, feedback_id: int) -> Feedback | None:
        result = await self.db.execute(select(Feedback).where(Feedback.id == feedback_id))
        return result.scalar_one_or_none()

    async def get_all(
        self,
        skip: int = 0,
        limit: int = 100,
        category: FeedbackCategory | None = None,
        status: FeedbackStatus | None = None,
    ) -> list[Feedback]:
        query = select(Feedback)
        if category is not None:
            query = query.where(Feedback.category == category)
        if status is not None:
            query = query.where(Feedback.status == status)
        query = query.order_by(Feedback.created_at.desc()).offset(skip).limit(limit)
        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def get_by_user(self, user_id: int, skip: int = 0, limit: int = 100) -> list[Feedback]:
        result = await self.db.execute(
            select(Feedback)
            .where(Feedback.user_id == user_id)
            .order_by(Feedback.created_at.desc())
            .offset(skip).limit(limit)
        )
        return list(result.scalars().all())

    async def create(self, feedback: Feedback) -> Feedback:
        self.db.add(feedback)
        await self.db.flush()
        await self.db.refresh(feedback)
        return feedback

    async def update(self, feedback: Feedback, data: dict) -> Feedback:
        for key, value in data.items():
            if value is not None:
                setattr(feedback, key, value)
        await self.db.flush()
        await self.db.refresh(feedback)
        return feedback
