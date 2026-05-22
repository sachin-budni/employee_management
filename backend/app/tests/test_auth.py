# File: backend/app/tests/test_auth.py
import pytest
from httpx import AsyncClient
from app.models.user import User, UserRole
from app.auth.jwt import hash_password


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient, db_session):
    user = User(
        employee_id="TEST001",
        email="test@company.com",
        password_hash=hash_password("Test@123"),
        first_name="Test",
        last_name="User",
        role=UserRole.Employee,
    )
    db_session.add(user)
    await db_session.commit()

    response = await client.post("/api/auth/login", json={
        "email": "test@company.com",
        "password": "Test@123",
    })
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_login_invalid_credentials(client: AsyncClient):
    response = await client.post("/api/auth/login", json={
        "email": "wrong@company.com",
        "password": "wrong",
    })
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_get_me_unauthorized(client: AsyncClient):
    response = await client.get("/api/auth/me")
    assert response.status_code == 401
