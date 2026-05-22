# File: backend/app/routers/feedback.py
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.auth.jwt import get_current_user, require_role
from app.models.user import User
from app.models.feedback import FeedbackCategory, FeedbackStatus
from app.schemas.feedback import FeedbackCreate, FeedbackStatusUpdate, FeedbackResponse
from app.services.feedback import FeedbackService

router = APIRouter()


@router.post("/", response_model=FeedbackResponse)
async def submit_feedback(
    data: FeedbackCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = FeedbackService(db)
    return await service.create(current_user.id, data)


@router.get("/me", response_model=list[FeedbackResponse])
async def my_feedback(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = FeedbackService(db)
    return await service.get_my_feedback(current_user.id, skip=skip, limit=limit)


@router.get("/", response_model=list[FeedbackResponse])
async def list_all_feedback(
    category: FeedbackCategory | None = None,
    status: FeedbackStatus | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = FeedbackService(db)
    return await service.get_all(skip=skip, limit=limit, category=category, fb_status=status)


@router.patch("/{feedback_id}", response_model=FeedbackResponse)
async def update_feedback_status(
    feedback_id: int,
    data: FeedbackStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = FeedbackService(db)
    return await service.update_status(feedback_id, current_user.id, data)
