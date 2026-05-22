# File: backend/app/repositories/task.py
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.task import Task, TaskStatus, task_assignees


class TaskRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, task_id: int) -> Task | None:
        result = await self.db.execute(
            select(Task).options(selectinload(Task.assignees), selectinload(Task.project)).where(Task.id == task_id)
        )
        return result.scalar_one_or_none()

    async def get_all(self, skip: int = 0, limit: int = 100, status: TaskStatus | None = None, project_id: int | None = None) -> list[Task]:
        query = select(Task).options(selectinload(Task.assignees), selectinload(Task.project))
        if status is not None:
            query = query.where(Task.status == status)
        if project_id is not None:
            query = query.where(Task.project_id == project_id)
        query = query.order_by(Task.created_at.desc()).offset(skip).limit(limit)
        result = await self.db.execute(query)
        return list(result.unique().scalars().all())

    async def get_by_assignee(self, user_id: int, skip: int = 0, limit: int = 100, project_id: int | None = None) -> list[Task]:
        print(f"DEBUG: Fetching tasks for user_id: {user_id}")
        query = (
            select(Task)
            .options(selectinload(Task.assignees), selectinload(Task.project))
            .join(task_assignees)
            .where(task_assignees.c.user_id == user_id)
        )
        if project_id is not None:
            query = query.where(Task.project_id == project_id)
        result = await self.db.execute(
            query.order_by(Task.created_at.desc()).offset(skip).limit(limit)
        )
        tasks = list(result.unique().scalars().all())
        print(f"DEBUG: Found {len(tasks)} tasks for user_id: {user_id}")
        return tasks

    async def get_status_summary(self) -> dict:
        result = await self.db.execute(
            select(Task.status, func.count(Task.id)).group_by(Task.status)
        )
        return {row[0].value: row[1] for row in result.all()}

    async def create(self, task: Task) -> Task:
        self.db.add(task)
        await self.db.flush()
        await self.db.refresh(task, attribute_names=["assignees", "project"])
        return task

    async def update(self, task: Task, data: dict) -> Task:
        for key, value in data.items():
            if value is not None:
                setattr(task, key, value)
        await self.db.flush()
        await self.db.refresh(task, attribute_names=["assignees", "project"])
        return task

    async def delete(self, task: Task) -> None:
        await self.db.delete(task)
        await self.db.flush()
