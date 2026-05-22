from datetime import date, datetime
from io import BytesIO

import pytest
from httpx import AsyncClient
from openpyxl import load_workbook

from app.auth.jwt import create_access_token, hash_password
from app.models.attendance import Attendance, AttendanceStatus
from app.models.project import Project
from app.models.task import Task
from app.models.timesheet import Timesheet, TimesheetStatus
from app.models.user import User, UserRole


def auth_headers(user: User) -> dict[str, str]:
    token = create_access_token(
        {"employee_id": user.employee_id, "role": user.role.value, "sub": str(user.id)}
    )
    return {"Authorization": f"Bearer {token}"}


async def create_report_context(db_session):
    admin = User(
        employee_id="ADM700",
        email="admin700@company.com",
        password_hash=hash_password("Test@123"),
        first_name="Ava",
        last_name="Admin",
        role=UserRole.Admin,
        must_reset_password=False,
    )
    manager = User(
        employee_id="MGR700",
        email="manager700@company.com",
        password_hash=hash_password("Test@123"),
        first_name="Mira",
        last_name="Manager",
        role=UserRole.Manager,
        department="Engineering",
        must_reset_password=False,
    )
    employee = User(
        employee_id="EMP700",
        email="employee700@company.com",
        password_hash=hash_password("Test@123"),
        first_name="Eli",
        last_name="Employee",
        role=UserRole.Employee,
        department="Engineering",
        manager=manager,
        must_reset_password=False,
    )
    other_employee = User(
        employee_id="EMP701",
        email="employee701@company.com",
        password_hash=hash_password("Test@123"),
        first_name="Uma",
        last_name="Unassigned",
        role=UserRole.Employee,
        department="Finance",
        must_reset_password=False,
    )
    project = Project(name="Atlas")
    db_session.add_all([admin, manager, employee, other_employee, project])
    await db_session.commit()
    for item in [admin, manager, employee, other_employee, project]:
        await db_session.refresh(item)

    task = Task(project_id=project.id, title="Reporting", assigned_by=manager.id)
    task.assignees = [employee, manager, other_employee]
    db_session.add(task)
    await db_session.commit()
    await db_session.refresh(task)

    report_date = date(2026, 5, 5)
    attendance_rows = [
        Attendance(
            user_id=manager.id,
            date=report_date,
            check_in=datetime(2026, 5, 5, 9, 0),
            check_out=datetime(2026, 5, 5, 18, 0),
            status=AttendanceStatus.Present,
            work_hours=9,
        ),
        Attendance(
            user_id=employee.id,
            date=report_date,
            check_in=datetime(2026, 5, 5, 9, 15),
            check_out=datetime(2026, 5, 5, 18, 0),
            status=AttendanceStatus.Late,
            work_hours=8.75,
        ),
        Attendance(
            user_id=other_employee.id,
            date=report_date,
            check_in=datetime(2026, 5, 5, 9, 5),
            check_out=datetime(2026, 5, 5, 17, 0),
            status=AttendanceStatus.Present,
            work_hours=7.92,
        ),
    ]
    timesheet_rows = [
        Timesheet(
            user_id=manager.id,
            task_id=task.id,
            date=report_date,
            hours=2,
            activity="Planning",
            status=TimesheetStatus.Approved,
        ),
        Timesheet(
            user_id=employee.id,
            task_id=task.id,
            date=report_date,
            hours=7,
            activity="Development",
            status=TimesheetStatus.Pending,
        ),
        Timesheet(
            user_id=other_employee.id,
            task_id=task.id,
            date=report_date,
            hours=6,
            activity="Testing",
            status=TimesheetStatus.Rejected,
        ),
    ]
    db_session.add_all(attendance_rows + timesheet_rows)
    await db_session.commit()
    for item in attendance_rows + timesheet_rows:
        await db_session.refresh(item)

    return {
        "admin": admin,
        "manager": manager,
        "employee": employee,
        "other_employee": other_employee,
        "attendance_rows": attendance_rows,
        "timesheet_rows": timesheet_rows,
    }


def employee_ids_from_response(response: dict) -> set[str]:
    return {item["employee_id"] for item in response["items"]}


def employee_ids_from_xlsx(content: bytes) -> set[str]:
    workbook = load_workbook(BytesIO(content))
    sheet = workbook.active
    return {row[0] for row in sheet.iter_rows(min_row=2, values_only=True)}


@pytest.mark.asyncio
async def test_employee_reports_are_scoped_to_self(client: AsyncClient, db_session):
    ctx = await create_report_context(db_session)
    headers = auth_headers(ctx["employee"])

    attendance = await client.get(
        "/api/reports/attendance?start_date=2026-05-01&end_date=2026-05-31",
        headers=headers,
    )
    timesheets = await client.get(
        "/api/reports/timesheets?start_date=2026-05-01&end_date=2026-05-31",
        headers=headers,
    )

    assert attendance.status_code == 200
    assert timesheets.status_code == 200
    assert employee_ids_from_response(attendance.json()) == {"EMP700"}
    assert employee_ids_from_response(timesheets.json()) == {"EMP700"}


@pytest.mark.asyncio
async def test_manager_reports_include_self_and_direct_reports_only(client: AsyncClient, db_session):
    ctx = await create_report_context(db_session)
    headers = auth_headers(ctx["manager"])

    attendance = await client.get(
        "/api/reports/attendance?start_date=2026-05-01&end_date=2026-05-31",
        headers=headers,
    )
    timesheets = await client.get(
        "/api/reports/timesheets?start_date=2026-05-01&end_date=2026-05-31",
        headers=headers,
    )

    assert attendance.status_code == 200
    assert timesheets.status_code == 200
    assert employee_ids_from_response(attendance.json()) == {"MGR700", "EMP700"}
    assert employee_ids_from_response(timesheets.json()) == {"MGR700", "EMP700"}


@pytest.mark.asyncio
async def test_admin_reports_include_all_employees(client: AsyncClient, db_session):
    ctx = await create_report_context(db_session)
    headers = auth_headers(ctx["admin"])

    attendance = await client.get(
        "/api/reports/attendance?start_date=2026-05-01&end_date=2026-05-31",
        headers=headers,
    )
    timesheets = await client.get(
        "/api/reports/timesheets?start_date=2026-05-01&end_date=2026-05-31",
        headers=headers,
    )

    assert attendance.status_code == 200
    assert timesheets.status_code == 200
    assert employee_ids_from_response(attendance.json()) == {"MGR700", "EMP700", "EMP701"}
    assert employee_ids_from_response(timesheets.json()) == {"MGR700", "EMP700", "EMP701"}


@pytest.mark.asyncio
async def test_manager_gets_403_for_unrelated_requested_user(client: AsyncClient, db_session):
    ctx = await create_report_context(db_session)
    headers = auth_headers(ctx["manager"])
    other_id = ctx["other_employee"].id

    attendance = await client.get(
        f"/api/reports/attendance?start_date=2026-05-01&end_date=2026-05-31&user_id={other_id}",
        headers=headers,
    )
    timesheets = await client.get(
        f"/api/reports/timesheets?start_date=2026-05-01&end_date=2026-05-31&user_id={other_id}",
        headers=headers,
    )
    existing_attendance = await client.get(
        f"/api/attendance/?start_date=2026-05-01&end_date=2026-05-31&user_id={other_id}",
        headers=headers,
    )

    assert attendance.status_code == 403
    assert timesheets.status_code == 403
    assert existing_attendance.status_code == 403


@pytest.mark.asyncio
async def test_admin_can_filter_reports_by_multiple_employees(client: AsyncClient, db_session):
    ctx = await create_report_context(db_session)
    headers = auth_headers(ctx["admin"])
    manager_id = ctx["manager"].id
    employee_id = ctx["employee"].id

    attendance = await client.get(
        f"/api/reports/attendance?start_date=2026-05-01&end_date=2026-05-31&user_ids={manager_id}&user_ids={employee_id}",
        headers=headers,
    )
    timesheets = await client.get(
        f"/api/reports/timesheets?start_date=2026-05-01&end_date=2026-05-31&user_ids={manager_id}&user_ids={employee_id}",
        headers=headers,
    )

    assert attendance.status_code == 200
    assert timesheets.status_code == 200
    assert employee_ids_from_response(attendance.json()) == {"MGR700", "EMP700"}
    assert employee_ids_from_response(timesheets.json()) == {"MGR700", "EMP700"}


@pytest.mark.asyncio
async def test_manager_gets_403_when_multiple_requested_users_include_unrelated_employee(client: AsyncClient, db_session):
    ctx = await create_report_context(db_session)
    headers = auth_headers(ctx["manager"])
    employee_id = ctx["employee"].id
    other_id = ctx["other_employee"].id

    response = await client.get(
        f"/api/reports/attendance?start_date=2026-05-01&end_date=2026-05-31&user_ids={employee_id}&user_ids={other_id}",
        headers=headers,
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_visible_report_employees_are_scoped(client: AsyncClient, db_session):
    ctx = await create_report_context(db_session)

    manager_response = await client.get(
        "/api/reports/employees",
        headers=auth_headers(ctx["manager"]),
    )
    employee_response = await client.get(
        "/api/reports/employees",
        headers=auth_headers(ctx["employee"]),
    )

    assert manager_response.status_code == 200
    assert employee_response.status_code == 200
    assert {item["employee_id"] for item in manager_response.json()} == {"MGR700", "EMP700"}
    assert {item["employee_id"] for item in employee_response.json()} == {"EMP700"}


@pytest.mark.asyncio
async def test_report_exports_use_same_manager_scope(client: AsyncClient, db_session):
    ctx = await create_report_context(db_session)
    headers = auth_headers(ctx["manager"])

    attendance = await client.get(
        "/api/reports/attendance/export?start_date=2026-05-01&end_date=2026-05-31",
        headers=headers,
    )
    timesheets = await client.get(
        "/api/reports/timesheets/export?start_date=2026-05-01&end_date=2026-05-31",
        headers=headers,
    )

    assert attendance.status_code == 200
    assert timesheets.status_code == 200
    assert employee_ids_from_xlsx(attendance.content) == {"MGR700", "EMP700"}
    assert employee_ids_from_xlsx(timesheets.content) == {"MGR700", "EMP700"}


@pytest.mark.asyncio
async def test_timesheet_export_by_ids_rejects_unrelated_manager_records(client: AsyncClient, db_session):
    ctx = await create_report_context(db_session)
    headers = auth_headers(ctx["manager"])
    unrelated_id = ctx["timesheet_rows"][2].id

    response = await client.post(
        "/api/timesheets/export/excel",
        headers=headers,
        json={"timesheet_ids": [unrelated_id]},
    )

    assert response.status_code == 403
