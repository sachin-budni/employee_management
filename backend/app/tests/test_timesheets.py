# File: backend/app/tests/test_timesheets.py
import pytest
from httpx import AsyncClient

from app.auth.jwt import create_access_token, hash_password
from app.models.project import Project
from app.models.task import Task
from app.models.user import User, UserRole


async def create_weekly_timesheet_context(db_session):
    manager = User(
        employee_id="MGR200",
        email="manager@company.com",
        password_hash=hash_password("Test@123"),
        first_name="Mia",
        last_name="Manager",
        role=UserRole.Manager,
    )
    employee = User(
        employee_id="EMP200",
        email="employee@company.com",
        password_hash=hash_password("Test@123"),
        first_name="Evan",
        last_name="Employee",
        role=UserRole.Employee,
    )
    project = Project(name="Apollo")
    db_session.add_all([manager, employee, project])
    await db_session.commit()
    await db_session.refresh(manager)
    await db_session.refresh(employee)
    await db_session.refresh(project)

    task = Task(
        project_id=project.id,
        title="UI Refresh",
        assigned_by=manager.id,
    )
    task.assignees = [employee]
    db_session.add(task)
    await db_session.commit()
    await db_session.refresh(task)

    token = create_access_token(
        {"employee_id": employee.employee_id, "role": "Employee", "sub": str(employee.id)}
    )
    headers = {"Authorization": f"Bearer {token}"}
    return employee, task, headers


@pytest.mark.asyncio
async def test_save_and_fetch_my_week_timesheets(client: AsyncClient, db_session):
    employee, task, headers = await create_weekly_timesheet_context(db_session)

    response = await client.put(
        "/api/timesheets/me/week",
        json={
            "week_start": "2026-03-16",
            "entries": [
                {
                    "task_id": task.id,
                    "date": "2026-03-16",
                    "hours": 4,
                    "activity": "Design",
                },
                {
                    "task_id": task.id,
                    "date": "2026-03-17",
                    "hours": 5,
                    "activity": "Development",
                },
            ],
        },
        headers=headers,
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["week_start"] == "2026-03-16"
    assert payload["week_end"] == "2026-03-22"
    assert len(payload["entries"]) == 2
    assert {entry["date"] for entry in payload["entries"]} == {"2026-03-16", "2026-03-17"}
    assert {entry["user_id"] for entry in payload["entries"]} == {employee.id}
    assert {entry["project_id"] for entry in payload["entries"]} == {task.project_id}
    assert {entry["task_name"] for entry in payload["entries"]} == {"UI Refresh"}
    assert {entry["project_name"] for entry in payload["entries"]} == {"Apollo"}

    fetch_response = await client.get(
        "/api/timesheets/me/week?week_start=2026-03-18",
        headers=headers,
    )

    assert fetch_response.status_code == 200
    fetched_payload = fetch_response.json()
    assert fetched_payload["week_start"] == "2026-03-16"
    assert len(fetched_payload["entries"]) == 2


@pytest.mark.asyncio
async def test_save_my_week_timesheets_updates_entries_by_date(client: AsyncClient, db_session):
    _, task, headers = await create_weekly_timesheet_context(db_session)

    first_response = await client.put(
        "/api/timesheets/me/week",
        json={
            "week_start": "2026-03-16",
            "entries": [
                {
                    "task_id": task.id,
                    "date": "2026-03-16",
                    "hours": 3,
                    "activity": "Design",
                },
                {
                    "task_id": task.id,
                    "date": "2026-03-17",
                    "hours": 2,
                    "activity": "Development",
                },
            ],
        },
        headers=headers,
    )
    assert first_response.status_code == 200

    update_response = await client.put(
        "/api/timesheets/me/week",
        json={
            "week_start": "2026-03-16",
            "entries": [
                {
                    "task_id": task.id,
                    "date": "2026-03-16",
                    "hours": 7,
                    "activity": "Design",
                }
            ],
        },
        headers=headers,
    )

    assert update_response.status_code == 200
    updated_payload = update_response.json()
    assert len(updated_payload["entries"]) == 1
    assert updated_payload["entries"][0]["date"] == "2026-03-16"
    assert updated_payload["entries"][0]["hours"] == 7
    assert updated_payload["entries"][0]["activity"] == "Design"

    fetch_response = await client.get(
        "/api/timesheets/me/week?week_start=2026-03-16",
        headers=headers,
    )
    assert fetch_response.status_code == 200
    fetched_entries = fetch_response.json()["entries"]
    assert len(fetched_entries) == 1
    assert fetched_entries[0]["date"] == "2026-03-16"


@pytest.mark.asyncio
async def test_save_my_week_timesheets_rejects_unassigned_task(client: AsyncClient, db_session):
    manager = User(
        employee_id="MGR300",
        email="manager2@company.com",
        password_hash=hash_password("Test@123"),
        first_name="Mona",
        last_name="Manager",
        role=UserRole.Manager,
    )
    employee = User(
        employee_id="EMP300",
        email="employee2@company.com",
        password_hash=hash_password("Test@123"),
        first_name="Ira",
        last_name="Employee",
        role=UserRole.Employee,
    )
    project = Project(name="Mercury")
    db_session.add_all([manager, employee, project])
    await db_session.commit()
    await db_session.refresh(manager)
    await db_session.refresh(employee)
    await db_session.refresh(project)

    unassigned_task = Task(
        project_id=project.id,
        title="Backend Audit",
        assigned_by=manager.id,
    )
    db_session.add(unassigned_task)
    await db_session.commit()
    await db_session.refresh(unassigned_task)

    token = create_access_token(
        {"employee_id": employee.employee_id, "role": "Employee", "sub": str(employee.id)}
    )

    response = await client.put(
        "/api/timesheets/me/week",
        json={
            "week_start": "2026-03-16",
            "entries": [
                {
                    "task_id": unassigned_task.id,
                    "date": "2026-03-16",
                    "hours": 4,
                    "activity": "Research",
                }
            ],
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "Not allowed to log weekly time" in response.json()["detail"]
