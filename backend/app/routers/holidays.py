# File: backend/app/routers/holidays.py
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.auth.jwt import get_current_user, require_role
from app.models.user import User
from app.schemas.holiday import HolidayCreate, HolidayUpdate, HolidayResponse
from app.services.holiday import HolidayService

router = APIRouter()


@router.post("/", response_model=HolidayResponse)
async def create_holiday(
    data: HolidayCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = HolidayService(db)
    return await service.create(data)


@router.get("/", response_model=list[HolidayResponse])
async def list_holidays(
    year: int | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = HolidayService(db)
    return await service.get_all(year=year)


@router.patch("/{holiday_id}", response_model=HolidayResponse)
async def update_holiday(
    holiday_id: int,
    data: HolidayUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = HolidayService(db)
    return await service.update(holiday_id, data)


@router.delete("/{holiday_id}")
async def delete_holiday(
    holiday_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = HolidayService(db)
    await service.delete(holiday_id)
    return {"detail": "Holiday deleted"}
