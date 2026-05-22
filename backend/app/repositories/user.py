# File: backend/app/repositories/user.py
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.user import User


class UserRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, user_id: int) -> User | None:
        result = await self.db.execute(
            select(User).where(User.id == user_id).options(selectinload(User.manager))
        )
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> User | None:
        result = await self.db.execute(
            select(User).where(User.email == email).options(selectinload(User.manager))
        )
        return result.scalar_one_or_none()

    async def get_by_employee_id(self, employee_id: str) -> User | None:
        result = await self.db.execute(
            select(User).where(User.employee_id == employee_id).options(selectinload(User.manager))
        )
        return result.scalar_one_or_none()

    def _apply_filters(self, query, is_active: bool | None, search: str | None, manager_id: int | None = None):
        if is_active is not None:
            query = query.where(User.is_active == is_active)
        if manager_id is not None:
            query = query.where(or_(User.manager_id == manager_id, User.id == manager_id))
        if search:
            like = f"%{search.strip()}%"
            query = query.where(
                or_(
                    User.first_name.ilike(like),
                    User.last_name.ilike(like),
                    User.email.ilike(like),
                    User.employee_id.ilike(like),
                    User.department.ilike(like),
                    User.designation.ilike(like),
                )
            )
        return query

    async def get_all(
        self,
        skip: int = 0,
        limit: int = 100,
        is_active: bool | None = None,
        search: str | None = None,
        manager_id: int | None = None,
    ) -> list[User]:
        query = select(User).options(selectinload(User.manager))
        query = self._apply_filters(query, is_active, search, manager_id)
        query = query.order_by(User.created_at.desc()).offset(skip).limit(limit)
        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def count(
        self,
        is_active: bool | None = None,
        search: str | None = None,
        manager_id: int | None = None,
    ) -> int:
        query = select(func.count(User.id))
        query = self._apply_filters(query, is_active, search, manager_id)
        result = await self.db.execute(query)
        return result.scalar_one()

    async def create(self, user: User) -> User:
        self.db.add(user)
        await self.db.flush()
        await self.db.refresh(user, attribute_names=["manager"])
        return user

    async def update(self, user: User, data: dict) -> User:
        for key, value in data.items():
            if value is not None:
                setattr(user, key, value)
        await self.db.flush()
        await self.db.refresh(user, attribute_names=["manager"])
        return user

    async def delete(self, user: User) -> None:
        await self.db.delete(user)
        await self.db.flush()

