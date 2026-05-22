# File: backend/app/services/task.py
from app import now_ist
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.task import Task, TaskStatus
from app.models.user import User
from app.repositories.task import TaskRepository
from app.schemas.task import TaskCreate, TaskUpdate, TaskStatusUpdate, TaskResponse, AssigneeInfo


class TaskService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = TaskRepository(db)

    async def get_all(self, skip: int = 0, limit: int = 100, task_status: TaskStatus | None = None, project_id: int | None = None) -> list[TaskResponse]:
        tasks = await self.repo.get_all(skip=skip, limit=limit, status=task_status, project_id=project_id)
        return [self._to_response(t) for t in tasks]

    async def get_my_tasks(self, user_id: int, skip: int = 0, limit: int = 100, project_id: int | None = None) -> list[TaskResponse]:
        tasks = await self.repo.get_by_assignee(user_id, skip=skip, limit=limit, project_id=project_id)
        return [self._to_response(t) for t in tasks]

    async def get_by_id(self, task_id: int) -> Task:
        task = await self.repo.get_by_id(task_id)
        if not task:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
        return task

    async def create(self, data: TaskCreate, assigned_by: int) -> TaskResponse:
        # Fetch assignee User objects
        users = await self._get_users(data.assigned_to)

        task = Task(
            title=data.title,
            project_id=data.project_id,
            assigned_by=assigned_by,
            start_date=data.start_date,
            end_date=data.end_date,
        )
        task.assignees = users
        created = await self.repo.create(task)
        return self._to_response(created)

    async def update(self, task_id: int, data: TaskUpdate) -> TaskResponse:
        task = await self.get_by_id(task_id)
        update_data = data.model_dump(exclude_unset=True)

        # Handle assignees separately
        if "assigned_to" in update_data:
            user_ids = update_data.pop("assigned_to")
            task.assignees = await self._get_users(user_ids)

        if "status" in update_data and update_data["status"] == TaskStatus.Completed:
            update_data["completed_at"] = now_ist()

        updated = await self.repo.update(task, update_data)
        return self._to_response(updated)

    async def update_status(self, task_id: int, user_id: int, data: TaskStatusUpdate) -> TaskResponse:
        task = await self.get_by_id(task_id)

        # Any assignee can update the task status
        assignee_ids = [u.id for u in task.assignees]
        if user_id not in assignee_ids:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not assigned to this task")

        update_data: dict = {"status": data.status}
        if data.status == TaskStatus.Completed:
            update_data["completed_at"] = now_ist()

        updated = await self.repo.update(task, update_data)
        return self._to_response(updated)

    async def delete(self, task_id: int) -> None:
        task = await self.get_by_id(task_id)
        await self.repo.delete(task)

    async def get_summary(self) -> dict:
        return await self.repo.get_status_summary()

    async def _get_users(self, user_ids: list[int]) -> list[User]:
        result = await self.db.execute(select(User).where(User.id.in_(user_ids)))
        users = list(result.scalars().all())
        if len(users) != len(user_ids):
            found = {u.id for u in users}
            missing = [uid for uid in user_ids if uid not in found]
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Users not found: {missing}",
            )
        return users

    @staticmethod
    def _to_response(task: Task) -> TaskResponse:
        assignees = [
            AssigneeInfo(
                id=u.id,
                name=f"{u.first_name} {u.last_name}",
                employee_id=u.employee_id,
            )
            for u in (task.assignees or [])
        ]
        project_name = task.project.name if task.project else None

        return TaskResponse(
            id=task.id,
            title=task.title,
            project_id=task.project_id,
            project_name=project_name,
            assignees=assignees,
            assigned_by=task.assigned_by,
            status=task.status,
            start_date=task.start_date,
            end_date=task.end_date,
            completed_at=task.completed_at,
            created_at=task.created_at,
            updated_at=task.updated_at,
        )
