from typing import Sequence
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.project import Project
from app.models.task import task_assignees, Task

class ProjectRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_all(self, skip: int = 0, limit: int = 100) -> Sequence[Project]:
        result = await self.db.execute(select(Project).offset(skip).limit(limit))
        return result.scalars().all()

    async def get_by_user(self, user_id: int, skip: int = 0, limit: int = 100) -> Sequence[Project]:
        query = (
            select(Project)
            .join(Task, Task.project_id == Project.id)
            .join(task_assignees, task_assignees.c.task_id == Task.id)
            .where(task_assignees.c.user_id == user_id)
            .distinct()
            .offset(skip)
            .limit(limit)
        )
        result = await self.db.execute(query)
        return result.scalars().all()

    async def get_by_id(self, project_id: int) -> Project | None:
        result = await self.db.execute(select(Project).filter(Project.id == project_id))
        return result.scalar_one_or_none()

    async def create(self, project: Project) -> Project:
        self.db.add(project)
        await self.db.flush()
        await self.db.refresh(project)
        return project
