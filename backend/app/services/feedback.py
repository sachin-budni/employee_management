# File: backend/app/services/feedback.py
from app import now_ist
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.feedback import Feedback, FeedbackCategory, FeedbackStatus
from app.repositories.feedback import FeedbackRepository
from app.schemas.feedback import FeedbackCreate, FeedbackStatusUpdate


class FeedbackService:
    def __init__(self, db: AsyncSession):
        self.repo = FeedbackRepository(db)

    async def create(self, user_id: int, data: FeedbackCreate) -> Feedback:
        feedback = Feedback(
            user_id=user_id,
            category=data.category,
            priority=data.priority,
            subject=data.subject,
            description=data.description,
        )
        return await self.repo.create(feedback)

    async def get_all(
        self,
        skip: int = 0,
        limit: int = 100,
        category: FeedbackCategory | None = None,
        fb_status: FeedbackStatus | None = None,
    ) -> list[Feedback]:
        return await self.repo.get_all(skip=skip, limit=limit, category=category, status=fb_status)

    async def get_my_feedback(self, user_id: int, skip: int = 0, limit: int = 100) -> list[Feedback]:
        return await self.repo.get_by_user(user_id, skip=skip, limit=limit)

    async def update_status(self, feedback_id: int, resolver_id: int, data: FeedbackStatusUpdate) -> Feedback:
        feedback = await self.repo.get_by_id(feedback_id)
        if not feedback:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Feedback not found")

        update_data = {"status": data.status}
        if data.admin_response:
            update_data["admin_response"] = data.admin_response
        if data.status in (FeedbackStatus.Resolved, FeedbackStatus.Closed):
            update_data["resolved_by"] = resolver_id
            update_data["resolved_at"] = now_ist()

        return await self.repo.update(feedback, update_data)
