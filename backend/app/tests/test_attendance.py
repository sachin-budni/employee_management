# File: backend/app/tests/test_attendance.py
import pytest
from datetime import time
from httpx import AsyncClient
from app.models.user import User, UserRole
from app.models.office_settings import OfficeSettings
from app.auth.jwt import hash_password, create_access_token


async def create_test_users(db_session):
    reception = User(
        employee_id="REC001", email="reception@company.com",
        password_hash=hash_password("Test@123"), first_name="Front", last_name="Desk",
        role=UserRole.Reception,
    )
    employee = User(
        employee_id="EMP100", email="employee@company.com",
        password_hash=hash_password("Test@123"), first_name="John", last_name="Doe",
        role=UserRole.Employee,
    )
    settings = OfficeSettings(id=1, check_in_time=time(0, 0), check_out_time=time(23, 59), late_threshold_minutes=1440)
    db_session.add_all([reception, employee, settings])
    await db_session.commit()
    await db_session.refresh(reception)
    await db_session.refresh(employee)
    return reception, employee


@pytest.mark.asyncio
async def test_check_in(client: AsyncClient, db_session):
    reception, employee = await create_test_users(db_session)
    token = create_access_token({"employee_id": reception.employee_id, "role": "Reception", "sub": str(reception.id)})

    response = await client.post(
        "/api/attendance/check-in",
        json={"employee_id": "EMP100"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "Present"
    assert data["check_in"] is not None


@pytest.mark.asyncio
async def test_check_in_duplicate(client: AsyncClient, db_session):
    reception, employee = await create_test_users(db_session)
    token = create_access_token({"employee_id": reception.employee_id, "role": "Reception", "sub": str(reception.id)})

    await client.post(
        "/api/attendance/check-in",
        json={"employee_id": "EMP100"},
        headers={"Authorization": f"Bearer {token}"},
    )
    response = await client.post(
        "/api/attendance/check-in",
        json={"employee_id": "EMP100"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 409


@pytest.mark.asyncio
async def test_my_attendance(client: AsyncClient, db_session):
    reception, employee = await create_test_users(db_session)
    token = create_access_token({"employee_id": employee.employee_id, "role": "Employee", "sub": str(employee.id)})

    response = await client.get(
        "/api/attendance/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert isinstance(response.json(), list)
