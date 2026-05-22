# File: backend/app/main.py
import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import DBAPIError, IntegrityError
from slowapi.errors import RateLimitExceeded
from app.config import get_settings
from app.database import engine, Base
from app.middleware.exception_handler import (
    global_exception_handler,
    validation_exception_handler,
    integrity_exception_handler,
    dbapi_exception_handler,
)
from app.middleware.rate_limiter import limiter, rate_limit_exceeded_handler
from app.middleware.audit_middleware import AuditMiddleware
from app.models.office_settings import OfficeSettings  # noqa: F401 - register model with Base
from app.routers import auth, attendance, tasks, timesheets, leaves, holidays, users, projects, office_settings, reports
from app.routers import audit_logs, consent, feedback, data_export, governance
from app.services.auto_checkout import scheduler_loop

settings = get_settings()


def _migrate_task_assignees(connection):
    """One-time migration: move tasks.assigned_to into the task_assignees
    junction table, then drop the old column."""
    from sqlalchemy import inspect, text

    inspector = inspect(connection)
    columns = [c["name"] for c in inspector.get_columns("tasks")]

    if "assigned_to" not in columns:
        return  # already migrated

    # Ensure the junction table exists
    Base.metadata.create_all(connection, tables=[Base.metadata.tables["task_assignees"]])

    # Copy existing assignments
    connection.execute(text(
        "INSERT INTO task_assignees (task_id, user_id) "
        "SELECT id, assigned_to FROM tasks "
        "ON CONFLICT DO NOTHING"
    ))

    # Drop the old column
    connection.execute(text("ALTER TABLE tasks DROP COLUMN assigned_to"))


def _migrate_timesheet_activity(connection):
    """Add activity column to timesheets table if missing."""
    from sqlalchemy import inspect, text

    inspector = inspect(connection)
    columns = [c["name"] for c in inspector.get_columns("timesheets")]
    if "activity" not in columns:
        connection.execute(text("ALTER TABLE timesheets ADD COLUMN activity VARCHAR(50)"))


def _migrate_user_date_of_birth(connection):
    """Add date_of_birth column to users table if missing."""
    from sqlalchemy import inspect, text

    inspector = inspect(connection)
    columns = [c["name"] for c in inspector.get_columns("users")]
    if "date_of_birth" not in columns:
        connection.execute(text("ALTER TABLE users ADD COLUMN date_of_birth DATE"))


def _migrate_user_must_reset_password(connection):
    """Add must_reset_password column to users table if missing."""
    from sqlalchemy import inspect, text

    inspector = inspect(connection)
    columns = [c["name"] for c in inspector.get_columns("users")]
    if "must_reset_password" not in columns:
        connection.execute(text("ALTER TABLE users ADD COLUMN must_reset_password BOOLEAN NOT NULL DEFAULT false"))


def _migrate_office_settings_route_access(connection):
    """Add route_access column to office_settings table if missing."""
    from sqlalchemy import inspect, text

    inspector = inspect(connection)
    columns = [c["name"] for c in inspector.get_columns("office_settings")]
    if "route_access" not in columns:
        connection.execute(text("ALTER TABLE office_settings ADD COLUMN route_access JSON"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(_migrate_task_assignees)
        await conn.run_sync(_migrate_timesheet_activity)
        await conn.run_sync(_migrate_user_date_of_birth)
        await conn.run_sync(_migrate_user_must_reset_password)
        await conn.run_sync(_migrate_office_settings_route_access)
    # Start auto-checkout scheduler (11:30 PM daily)
    checkout_task = asyncio.create_task(scheduler_loop())
    yield
    checkout_task.cancel()
    await engine.dispose()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

# Rate limiter
app.state.limiter = limiter

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Audit logging middleware
app.add_middleware(AuditMiddleware)

# Exception handlers
app.add_exception_handler(Exception, global_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)
app.add_exception_handler(IntegrityError, integrity_exception_handler)
app.add_exception_handler(DBAPIError, dbapi_exception_handler)
app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)

# Core routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(attendance.router, prefix="/api/attendance", tags=["Attendance"])
app.include_router(projects.router, prefix="/api/projects", tags=["Projects"])
app.include_router(tasks.router, prefix="/api/tasks", tags=["Tasks"])
app.include_router(timesheets.router, prefix="/api/timesheets", tags=["Timesheets"])
app.include_router(reports.router, prefix="/api/reports", tags=["Reports"])
app.include_router(leaves.router, prefix="/api/leaves", tags=["Leaves"])
app.include_router(holidays.router, prefix="/api/holidays", tags=["Holidays"])
app.include_router(users.router, prefix="/api/users", tags=["Users"])
app.include_router(office_settings.router, prefix="/api/office-settings", tags=["Office Settings"])

# Governance routers
app.include_router(audit_logs.router, prefix="/api/audit-logs", tags=["Audit Logs"])
app.include_router(consent.router, prefix="/api/consent", tags=["Consent Management"])
app.include_router(feedback.router, prefix="/api/feedback", tags=["Feedback"])
app.include_router(data_export.router, prefix="/api/data-export", tags=["Data Export (DSAR)"])
app.include_router(governance.router, prefix="/api/governance", tags=["Governance Reports"])


@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "version": settings.APP_VERSION}
