# File: backend/app/routers/data_export.py
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.auth.jwt import get_current_user
from app.models.user import User
from app.services.data_export import DataExportService

router = APIRouter()


@router.get("/me")
async def export_my_data(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = DataExportService(db)
    return await service.export_user_data(current_user.id)
