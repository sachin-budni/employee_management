# File: backend/app/routers/office_settings.py
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.auth.jwt import require_role, get_current_user
from app.models.user import User
from app.schemas.office_settings import (
    OfficeSettingsResponse,
    OfficeSettingsUpdate,
    RouteAccessResponse,
    RouteAccessUpdate,
)
from app.services.office_settings import OfficeSettingsService

router = APIRouter()


@router.get("/", response_model=OfficeSettingsResponse)
async def get_office_settings(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = OfficeSettingsService(db)
    return await service.get()


@router.patch("/", response_model=OfficeSettingsResponse)
async def update_office_settings(
    data: OfficeSettingsUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = OfficeSettingsService(db)
    return await service.update(data)


@router.get("/route-access", response_model=RouteAccessResponse)
async def get_route_access(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = OfficeSettingsService(db)
    return await service.get_route_access()


@router.patch("/route-access", response_model=RouteAccessResponse)
async def update_route_access(
    data: RouteAccessUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Admin"])),
):
    service = OfficeSettingsService(db)
    return await service.update_route_access(data)
