# File: backend/app/schemas/holiday.py
from datetime import date as DateType, datetime
from typing import Optional
from pydantic import BaseModel, Field


class HolidayCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    date: DateType
    description: Optional[str] = None
    is_optional: bool = False


class HolidayUpdate(BaseModel):
    name: Optional[str] = None
    date: Optional[DateType] = None
    description: Optional[str] = None
    is_optional: Optional[bool] = None


class HolidayResponse(BaseModel):
    id: int
    name: str
    date: DateType
    description: Optional[str] = None
    is_optional: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
