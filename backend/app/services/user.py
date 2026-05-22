# File: backend/app/services/user.py
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import User, UserRole
from app.repositories.user import UserRepository
from app.schemas.user import UserCreate, UserUpdate
from app.auth.jwt import hash_password


class UserService:
    def __init__(self, db: AsyncSession):
        self.repo = UserRepository(db)

    async def get_all(
        self,
        skip: int = 0,
        limit: int = 500,
        search: str | None = None,
        manager_id: int | None = None,
    ) -> list[User]:
        return await self.repo.get_all(skip=skip, limit=limit, search=search, manager_id=manager_id)

    async def list_paginated(
        self,
        skip: int = 0,
        limit: int = 20,
        search: str | None = None,
        manager_id: int | None = None,
    ) -> tuple[list[User], int]:
        items = await self.repo.get_all(skip=skip, limit=limit, search=search, manager_id=manager_id)
        total = await self.repo.count(search=search, manager_id=manager_id)
        return items, total

    async def get_by_id(self, user_id: int) -> User:
        user = await self.repo.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        return user

    async def create(self, data: UserCreate) -> User:
        existing = await self.repo.get_by_email(data.email)
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

        existing_emp = await self.repo.get_by_employee_id(data.employee_id)
        if existing_emp:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Employee ID already exists")

        user = User(
            employee_id=data.employee_id,
            email=data.email,
            password_hash=hash_password(f"{data.employee_id}@123"),
            first_name=data.first_name,
            last_name=data.last_name,
            role=data.role,
            department=data.department,
            designation=data.designation,
            phone=data.phone,
            work_location=data.work_location,
            date_of_birth=data.date_of_birth,
            date_of_joining=data.date_of_joining,
            manager_id=data.manager_id,
        )
        return await self.repo.create(user)

    async def update(self, user_id: int, data: UserUpdate) -> User:
        user = await self.get_by_id(user_id)
        update_data = data.model_dump(exclude_unset=True)
        return await self.repo.update(user, update_data)

    async def delete(self, user_id: int) -> None:
        user = await self.get_by_id(user_id)
        await self.repo.delete(user)

    async def reset_password(self, user_id: int, current_user: User) -> dict[str, str | bool]:
        user = await self.get_by_id(user_id)

        if current_user.id == user.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Use the regular reset password flow for your own account",
            )

        temporary_password = f"{user.employee_id}@123"
        await self.repo.update(
            user,
            {
                "password_hash": hash_password(temporary_password),
                "must_reset_password": True,
            },
        )

        return {
            "detail": "Password reset successfully",
            "temporary_password": temporary_password,
            "must_reset_password": True,
        }
