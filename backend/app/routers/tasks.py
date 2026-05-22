# File: backend/app/routers/tasks.py
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.auth.jwt import get_current_user, require_role
from app.models.user import User
from app.models.task import TaskStatus
from app.schemas.task import TaskCreate, TaskUpdate, TaskStatusUpdate, TaskResponse
from app.services.task import TaskService

router = APIRouter()


@router.post("/", response_model=TaskResponse)
async def create_task(
    data: TaskCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin"])),
):
    service = TaskService(db)
    return await service.create(data, assigned_by=current_user.id)


@router.get("/", response_model=list[TaskResponse])
async def list_tasks(
    status: TaskStatus | None = None,
    project_id: int | None = Query(None, description="Filter tasks by project_id"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin"])),
):
    service = TaskService(db)
    return await service.get_all(skip=skip, limit=limit, task_status=status, project_id=project_id)


@router.get("/me", response_model=list[TaskResponse])
async def my_tasks(
    project_id: int | None = Query(None, description="Filter tasks by project_id"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = TaskService(db)
    return await service.get_my_tasks(current_user.id, skip=skip, limit=limit, project_id=project_id)


@router.get("/summary")
async def task_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin"])),
):
    service = TaskService(db)
    return await service.get_summary()


@router.patch("/{task_id}", response_model=TaskResponse)
async def update_task(
    task_id: int,
    data: TaskUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin"])),
):
    service = TaskService(db)
    return await service.update(task_id, data)


@router.patch("/{task_id}/status", response_model=TaskResponse)
async def update_task_status(
    task_id: int,
    data: TaskStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = TaskService(db)
    return await service.update_status(task_id, current_user.id, data)


@router.delete("/{task_id}")
async def delete_task(
    task_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["Super Manager", "Manager", "Admin"])),
):
    service = TaskService(db)
    await service.delete(task_id)
    return {"detail": "Task deleted"}
