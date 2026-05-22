import pytest
from httpx import AsyncClient

from app.auth.jwt import create_access_token, hash_password
from app.models.user import User, UserRole


async def create_route_access_context(db_session):
    admin_user = User(
        employee_id="ADM900",
        email="admin900@company.com",
        password_hash=hash_password("Admin@123"),
        first_name="Ada",
        last_name="Admin",
        role=UserRole.Admin,
        must_reset_password=False,
    )
    employee_user = User(
        employee_id="EMP900",
        email="employee900@company.com",
        password_hash=hash_password("Employee@123"),
        first_name="Eli",
        last_name="Employee",
        role=UserRole.Employee,
        must_reset_password=False,
    )

    db_session.add_all([admin_user, employee_user])
    await db_session.commit()
    await db_session.refresh(admin_user)
    await db_session.refresh(employee_user)

    admin_headers = {
        "Authorization": f"Bearer {create_access_token({'employee_id': admin_user.employee_id, 'role': 'Admin', 'sub': str(admin_user.id)})}"
    }
    employee_headers = {
        "Authorization": f"Bearer {create_access_token({'employee_id': employee_user.employee_id, 'role': 'Employee', 'sub': str(employee_user.id)})}"
    }

    return admin_headers, employee_headers


@pytest.mark.asyncio
async def test_get_route_access_defaults(client: AsyncClient, db_session):
    _, employee_headers = await create_route_access_context(db_session)

    response = await client.get("/api/office-settings/route-access", headers=employee_headers)

    assert response.status_code == 200
    data = response.json()
    assert "/dashboard" in data["route_access"]
    assert data["route_access"]["/employees"] == ["HR", "Admin", "Super Manager"]
    assert data["route_access"]["/reports"] == ["Admin", "HR", "Super Manager", "Manager", "Employee"]


@pytest.mark.asyncio
async def test_admin_can_update_route_access(client: AsyncClient, db_session):
    admin_headers, _ = await create_route_access_context(db_session)

    response = await client.patch(
        "/api/office-settings/route-access",
        headers=admin_headers,
        json={"route_access": {"/holidays": ["Admin", "HR"]}},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["route_access"]["/holidays"] == ["Admin", "HR"]


@pytest.mark.asyncio
async def test_non_admin_cannot_update_route_access(client: AsyncClient, db_session):
    _, employee_headers = await create_route_access_context(db_session)

    response = await client.patch(
        "/api/office-settings/route-access",
        headers=employee_headers,
        json={"route_access": {"/holidays": ["Admin"]}},
    )

    assert response.status_code == 403
