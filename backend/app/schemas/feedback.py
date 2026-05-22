# File: backend/app/schemas/feedback.py
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field
from app.models.feedback import FeedbackCategory, FeedbackPriority, FeedbackStatus


class FeedbackCreate(BaseModel):
    category: FeedbackCategory
    priority: FeedbackPriority = FeedbackPriority.Medium
    subject: str = Field(..., min_length=1, max_length=255)
    description: str = Field(..., min_length=1)


class FeedbackStatusUpdate(BaseModel):
    status: FeedbackStatus
    admin_response: Optional[str] = None


class FeedbackResponse(BaseModel):
    id: int
    user_id: int
    category: FeedbackCategory
    priority: FeedbackPriority
    subject: str
    description: str
    status: FeedbackStatus
    admin_response: Optional[str] = None
    resolved_by: Optional[int] = None
    resolved_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
