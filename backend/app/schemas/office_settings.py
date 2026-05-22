# File: backend/app/schemas/office_settings.py
from typing import Optional
from pydantic import BaseModel, Field
from app.models.user import UserRole


class OfficeSettingsResponse(BaseModel):
    check_in_time: str
    check_out_time: str
    late_threshold_minutes: int

    model_config = {"from_attributes": True}


class OfficeSettingsUpdate(BaseModel):
    check_in_time: Optional[str] = Field(None, pattern=r"^\d{2}:\d{2}$")
    check_out_time: Optional[str] = Field(None, pattern=r"^\d{2}:\d{2}$")
    late_threshold_minutes: Optional[int] = Field(None, ge=0, le=120)


class RouteAccessResponse(BaseModel):
    route_access: dict[str, list[UserRole]]


class RouteAccessUpdate(BaseModel):
    route_access: dict[str, list[UserRole]]
