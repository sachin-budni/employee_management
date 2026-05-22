import pytest
from httpx import AsyncClient

from app.auth.jwt import create_access_token, hash_password, verify_password
from app.models.user import User, UserRole


async def create_password_reset_context(db_session):
    hr_user = User(
        employee_id="HR001",
        email="hr@company.com",
        password_hash=hash_password("Hr@12345"),
        first_name="Harper",
        last_name="HR",
        role=UserRole.HR,
        must_reset_password=False,
    )
    employee_user = User(
        employee_id="EMP321",
        email="employee321@company.com",
        password_hash=hash_password("OldEmployee@123"),
        first_name="Elliot",
        last_name="Employee",
        role=UserRole.Employee,
        must_reset_password=False,
    )
    manager_user = User(
        employee_id="MGR321",
        email="manager321@company.com",
        password_hash=hash_password("OldManager@123"),
        first_name="Morgan",
        last_name="Manager",
        role=UserRole.Manager,
        must_reset_password=False,
    )

    db_session.add_all([hr_user, employee_user, manager_user])
    await db_session.commit()
    await db_session.refresh(hr_user)
    await db_session.refresh(employee_user)
    await db_session.refresh(manager_user)

    hr_token = create_access_token(
        {"employee_id": hr_user.employee_id, "role": "HR", "sub": str(hr_user.id)}
    )
    headers = {"Authorization": f"Bearer {hr_token}"}

    return hr_user, employee_user, manager_user, headers


@pytest.mark.asyncio
async def test_hr_can_reset_employee_password(client: AsyncClient, db_session):
    _, employee_user, _, headers = await create_password_reset_context(db_session)

    response = await client.post(f"/api/users/{employee_user.id}/reset-password", headers=headers)

    assert response.status_code == 200
    data = response.json()
    assert data["detail"] == "Password reset successfully"
    assert data["temporary_password"] == "EMP321@123"
    assert data["must_reset_password"] is True

    await db_session.refresh(employee_user)
    assert employee_user.must_reset_password is True
    assert verify_password("EMP321@123", employee_user.password_hash)


@pytest.mark.asyncio
async def test_hr_can_reset_manager_password(client: AsyncClient, db_session):
    _, _, manager_user, headers = await create_password_reset_context(db_session)

    response = await client.post(f"/api/users/{manager_user.id}/reset-password", headers=headers)

    assert response.status_code == 200
    data = response.json()
    assert data["detail"] == "Password reset successfully"
    assert data["temporary_password"] == "MGR321@123"
    assert data["must_reset_password"] is True

    await db_session.refresh(manager_user)
    assert manager_user.must_reset_password is True
    assert verify_password("MGR321@123", manager_user.password_hash)
