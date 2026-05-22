# File: backend/app/routers/leaves.py
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.auth.jwt import get_current_user, require_role
from app.models.user import User
from app.schemas.leave import LeaveCreate, LeaveResponse
from app.services.leave import LeaveService

router = APIRouter()


@router.post("/", response_model=LeaveResponse)
async def apply_leave(
    data: LeaveCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = LeaveService(db)
    return await service.create(current_user.id, data)


@router.get("/", response_model=list[LeaveResponse])
async def list_leaves(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Super Manager", "Manager", "Admin"])),
):
    # Managers only see their team's leave/WFH requests (Super Managers see all)
    manager_id = None
    if current_user.role == "Manager":
        manager_id = current_user.id

    service = LeaveService(db)
    return await service.get_all(skip=skip, limit=limit, manager_id=manager_id)


@router.get("/me", response_model=list[LeaveResponse])
async def my_leaves(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = LeaveService(db)
    return await service.get_my_leaves(current_user.id, skip=skip, limit=limit)


@router.delete("/{leave_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_leave(
    leave_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Super Manager", "Manager", "Admin"])),
):
    service = LeaveService(db)
    await service.delete(leave_id)


#
# Leave approval flow removed:
# - new leave requests are auto-approved on creation
# - no /{leave_id}/status endpoint
#
