from dataclasses import dataclass

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserRole


ORG_REPORT_ROLES = {UserRole.Admin, UserRole.HR, UserRole.SuperManager}
REPORT_ACCESS_ROLES = ORG_REPORT_ROLES | {UserRole.Manager, UserRole.Employee}


@dataclass(frozen=True)
class ReportScope:
    user_id: int | None = None
    user_ids: tuple[int, ...] | None = None
    manager_id: int | None = None


def role_of(user: User) -> UserRole:
    if isinstance(user.role, UserRole):
        return user.role
    return UserRole(str(user.role))


def owner_in_scope(current_user: User, owner: User) -> bool:
    role = role_of(current_user)
    if role in ORG_REPORT_ROLES:
        return True
    if role == UserRole.Employee:
        return owner.id == current_user.id
    if role == UserRole.Manager:
        return owner.id == current_user.id or owner.manager_id == current_user.id
    return False


def assert_owner_in_scope(current_user: User, owner: User) -> None:
    if not owner_in_scope(current_user, owner):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Requested employee is outside your reporting scope",
        )


async def assert_user_in_scope(db: AsyncSession, current_user: User, user_id: int) -> None:
    role = role_of(current_user)
    if role in ORG_REPORT_ROLES:
        return
    if role == UserRole.Employee and user_id == current_user.id:
        return
    if role == UserRole.Manager:
        if user_id == current_user.id:
            return
        result = await db.execute(
            select(User.id).where(
                User.id == user_id,
                User.manager_id == current_user.id,
            )
        )
        if result.scalar_one_or_none() is not None:
            return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Requested employee is outside your reporting scope",
    )


async def resolve_report_scope(
    db: AsyncSession,
    current_user: User,
    requested_user_id: int | None = None,
    requested_user_ids: list[int] | None = None,
) -> ReportScope:
    role = role_of(current_user)
    if role not in REPORT_ACCESS_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Reports are not available for your role",
        )

    requested_ids = _dedupe_requested_ids(requested_user_id, requested_user_ids)

    if role in ORG_REPORT_ROLES:
        return ReportScope(user_ids=tuple(requested_ids) if requested_ids else None)

    if role == UserRole.Employee:
        if requested_ids:
            for user_id in requested_ids:
                await assert_user_in_scope(db, current_user, user_id)
        return ReportScope(user_id=current_user.id)

    if requested_ids:
        for user_id in requested_ids:
            await assert_user_in_scope(db, current_user, user_id)
        return ReportScope(user_ids=tuple(requested_ids))

    return ReportScope(manager_id=current_user.id)


def _dedupe_requested_ids(
    requested_user_id: int | None,
    requested_user_ids: list[int] | None,
) -> list[int]:
    seen: set[int] = set()
    values: list[int] = []
    for value in [requested_user_id, *(requested_user_ids or [])]:
        if value is not None and value not in seen:
            seen.add(value)
            values.append(value)
    return values
