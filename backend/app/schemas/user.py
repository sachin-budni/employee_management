# File: backend/app/schemas/user.py
from datetime import date as DateType, datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field
from app.models.user import UserRole, WorkLocation


class UserBase(BaseModel):
    employee_id: str = Field(..., min_length=1, max_length=20)
    email: EmailStr
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: Optional[str] = Field(None, max_length=100)
    role: UserRole = UserRole.Employee
    department: Optional[str] = None
    designation: Optional[str] = None
    phone: Optional[str] = None
    work_location: Optional[WorkLocation] = None
    date_of_birth: Optional[DateType] = None
    date_of_joining: Optional[DateType] = None
    manager_id: Optional[int] = None


class UserCreate(UserBase):
    pass


class UserUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[EmailStr] = None
    role: Optional[UserRole] = None
    department: Optional[str] = None
    designation: Optional[str] = None
    phone: Optional[str] = None
    work_location: Optional[WorkLocation] = None
    is_active: Optional[bool] = None
    date_of_birth: Optional[DateType] = None
    date_of_joining: Optional[DateType] = None
    manager_id: Optional[int] = None


class ManagerBrief(BaseModel):
    id: int
    employee_id: str
    first_name: str
    last_name: Optional[str] = None

    model_config = {"from_attributes": True}


class UserResponse(UserBase):
    id: int
    is_active: bool
    avatar_url: Optional[str] = None
    manager: Optional[ManagerBrief] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class UserBrief(BaseModel):
    id: int
    employee_id: str
    first_name: str
    last_name: Optional[str] = None
    role: UserRole
    department: Optional[str] = None

    model_config = {"from_attributes": True}


class UserPasswordResetResponse(BaseModel):
    detail: str
    temporary_password: str
    must_reset_password: bool


class PaginatedUsersResponse(BaseModel):
    items: list[UserResponse]
    total: int
    skip: int
    limit: int
