from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.project import Project
from app.repositories.project import ProjectRepository
from app.schemas.project import ProjectCreate

class ProjectService:
    def __init__(self, db: AsyncSession):
        self.repo = ProjectRepository(db)

    async def get_all(self, skip: int = 0, limit: int = 100) -> list[Project]:
        return list(await self.repo.get_all(skip=skip, limit=limit))

    async def get_by_user(self, user_id: int, skip: int = 0, limit: int = 100) -> list[Project]:
        return list(await self.repo.get_by_user(user_id, skip=skip, limit=limit))

    async def get_by_id(self, project_id: int) -> Project:
        project = await self.repo.get_by_id(project_id)
        if not project:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
        return project

    async def create(self, data: ProjectCreate) -> Project:
        project = Project(
            name=data.name,
            description=data.description,
        )
        return await self.repo.create(project)
