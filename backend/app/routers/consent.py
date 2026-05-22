# File: backend/app/routers/consent.py
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.auth.jwt import get_current_user
from app.models.user import User
from app.schemas.consent import ConsentUpdate, ConsentSummary
from app.services.consent import ConsentService

router = APIRouter()


@router.get("/me", response_model=ConsentSummary)
async def get_my_consents(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ConsentService(db)
    return await service.get_my_consents(current_user.id)


@router.put("/me", response_model=ConsentSummary)
async def update_my_consents(
    data: ConsentUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ConsentService(db)
    return await service.update_consents(current_user.id, data)
