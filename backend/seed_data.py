import asyncio
import sys
import os
from datetime import datetime, timedelta, timezone

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.database import engine, AsyncSessionLocal
from sqlalchemy import select
from app.models.user import User
from app.models.project import Project
from app.models.task import Task, TaskStatus

async def seed_data():
    async with AsyncSessionLocal() as session:
        # Get users to assign tasks
        result = await session.execute(select(User))
        users = result.scalars().all()
        
        if not users:
            print("No users found in the database. Please register users first.")
            return

        admin_user = next((u for u in users if getattr(u.role, 'name', u.role) in ["Admin", "Manager"]), users[0])
        employees = [u for u in users if getattr(u.role, 'name', u.role) == "Employee"]
        
        if not employees:
            employees = users # Default to assigning to whoever is available

        # Create Projects
        print("Creating Projects...")
        project1 = Project(name="Q3 Roadmap", description="Key deliverables for Quarter 3")
        project2 = Project(name="Internal Tools Rewrite", description="Migrating old portals to the new tech stack")
        
        session.add_all([project1, project2])
        await session.flush()
        
        # Create Tasks
        print("Creating Tasks...")
        tasks = [
            Task(
                project_id=project1.id,
                title="Draft Product Requirements",
                assigned_to=admin_user.id,
                assigned_by=admin_user.id,
                status=TaskStatus.Completed,
                start_date=(datetime.now(timezone.utc) - timedelta(days=10)).date(),
                end_date=(datetime.now(timezone.utc) - timedelta(days=2)).date()
            ),
            Task(
                project_id=project1.id,
                title="Design Mockups",
                assigned_to=employees[0].id if employees else admin_user.id,
                assigned_by=admin_user.id,
                status=TaskStatus.InProgress,
                start_date=(datetime.now(timezone.utc)).date(),
                end_date=(datetime.now(timezone.utc) + timedelta(days=5)).date()
            ),
            Task(
                project_id=project1.id,
                title="Backend API Configuration",
                assigned_to=employees[-1].id if employees else admin_user.id,
                assigned_by=admin_user.id,
                status=TaskStatus.Pending,
                start_date=(datetime.now(timezone.utc) + timedelta(days=1)).date(),
                end_date=(datetime.now(timezone.utc) + timedelta(days=7)).date()
            ),
            Task(
                project_id=project2.id,
                title="Database Migration Plan",
                assigned_to=admin_user.id,
                assigned_by=admin_user.id,
                status=TaskStatus.Pending,
                start_date=(datetime.now(timezone.utc) + timedelta(days=2)).date(),
                end_date=(datetime.now(timezone.utc) + timedelta(days=10)).date()
            )
        ]
        
        session.add_all(tasks)
        await session.commit()
        print("Done seeding projects and tasks!")

if __name__ == "__main__":
    asyncio.run(seed_data())
