import asyncio
import sys
import os

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.database import engine, Base
from sqlalchemy import text

# Import ALL models so Base knows about them before create_all!
from app.models.user import User
from app.models.project import Project
from app.models.task import Task
from app.models.timesheet import Timesheet
from app.models.leave import Leave
from app.models.holiday import Holiday
from app.models.attendance import Attendance

async def drop_tasks_table():
    async with engine.begin() as conn:
        print("Dropping tasks table...")
        await conn.execute(text("DROP TABLE IF EXISTS tasks CASCADE"))
        # Using run_sync to execute synchronous create_all using connection
        print("Creating all tables...")
        await conn.run_sync(Base.metadata.create_all)
        print("Done!")

if __name__ == "__main__":
    asyncio.run(drop_tasks_table())
