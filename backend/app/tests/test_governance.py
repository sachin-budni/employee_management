# File: backend/app/tests/test_governance.py
import pytest
from httpx import AsyncClient
from app.models.user import User, UserRole
from app.auth.jwt import hash_password, create_access_token


async def create_admin_user(db_session):
    admin = User(
        employee_id="ADM001", email="admin@tatamd.com",
        password_hash=hash_password("Admin@123"), first_name="Admin", last_name="User",
        role=UserRole.Admin, department="IT",
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)
    return admin


async def create_employee_user(db_session):
    employee = User(
        employee_id="EMP200", email="employee2@company.com",
        password_hash=hash_password("Test@123"), first_name="Jane", last_name="Smith",
        role=UserRole.Employee, department="Engineering",
    )
    db_session.add(employee)
    await db_session.commit()
    await db_session.refresh(employee)
    return employee


# --- Consent Tests ---

@pytest.mark.asyncio
async def test_get_my_consents(client: AsyncClient, db_session):
    employee = await create_employee_user(db_session)
    token = create_access_token({"employee_id": employee.employee_id, "role": "Employee", "sub": str(employee.id)})

    response = await client.get(
        "/api/consent/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "analytics_tracking" in data
    assert "email_notifications" in data
    assert data["analytics_tracking"] is False


@pytest.mark.asyncio
async def test_update_consents(client: AsyncClient, db_session):
    employee = await create_employee_user(db_session)
    token = create_access_token({"employee_id": employee.employee_id, "role": "Employee", "sub": str(employee.id)})

    response = await client.put(
        "/api/consent/me",
        json={
            "analytics_tracking": True,
            "email_notifications": True,
            "data_sharing": False,
            "performance_reports": False,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["analytics_tracking"] is True
    assert data["email_notifications"] is True
    assert data["data_sharing"] is False


# --- Feedback Tests ---

@pytest.mark.asyncio
async def test_submit_feedback(client: AsyncClient, db_session):
    employee = await create_employee_user(db_session)
    token = create_access_token({"employee_id": employee.employee_id, "role": "Employee", "sub": str(employee.id)})

    response = await client.post(
        "/api/feedback",
        json={
            "category": "Bug",
            "priority": "Medium",
            "subject": "Check-in button not working",
            "description": "The check-in button does not respond on mobile devices.",
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["category"] == "Bug"
    assert data["status"] == "Open"


@pytest.mark.asyncio
async def test_get_my_feedback(client: AsyncClient, db_session):
    employee = await create_employee_user(db_session)
    token = create_access_token({"employee_id": employee.employee_id, "role": "Employee", "sub": str(employee.id)})

    await client.post(
        "/api/feedback",
        json={
            "category": "Feature",
            "subject": "Dark mode",
            "description": "Please add dark mode support.",
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    response = await client.get(
        "/api/feedback/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert len(response.json()) == 1


# --- Data Export Tests ---

@pytest.mark.asyncio
async def test_export_my_data(client: AsyncClient, db_session):
    employee = await create_employee_user(db_session)
    token = create_access_token({"employee_id": employee.employee_id, "role": "Employee", "sub": str(employee.id)})

    response = await client.get(
        "/api/data-export/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "export_info" in data
    assert "personal_data" in data
    assert "attendance_records" in data
    assert "task_assignments" in data
    assert "leave_records" in data
    assert "consent_preferences" in data
    assert data["personal_data"]["employee_id"] == "EMP200"


# --- Audit Log Tests ---

@pytest.mark.asyncio
async def test_audit_logs_access_denied_for_employee(client: AsyncClient, db_session):
    employee = await create_employee_user(db_session)
    token = create_access_token({"employee_id": employee.employee_id, "role": "Employee", "sub": str(employee.id)})

    response = await client.get(
        "/api/audit-logs/",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_audit_logs_access_allowed_for_admin(client: AsyncClient, db_session):
    admin = await create_admin_user(db_session)
    token = create_access_token({"employee_id": admin.employee_id, "role": "Admin", "sub": str(admin.id)})

    response = await client.get(
        "/api/audit-logs/",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert isinstance(response.json(), list)


# --- Governance Reports Tests ---

@pytest.mark.asyncio
async def test_governance_reports_access_denied_for_employee(client: AsyncClient, db_session):
    employee = await create_employee_user(db_session)
    token = create_access_token({"employee_id": employee.employee_id, "role": "Employee", "sub": str(employee.id)})

    response = await client.get(
        "/api/governance/leave-fairness",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_leave_fairness_report(client: AsyncClient, db_session):
    admin = await create_admin_user(db_session)
    token = create_access_token({"employee_id": admin.employee_id, "role": "Admin", "sub": str(admin.id)})

    response = await client.get(
        "/api/governance/leave-fairness",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "by_department" in data
    assert "org_average_approval_rate" in data


@pytest.mark.asyncio
async def test_task_distribution_report(client: AsyncClient, db_session):
    admin = await create_admin_user(db_session)
    token = create_access_token({"employee_id": admin.employee_id, "role": "Admin", "sub": str(admin.id)})

    response = await client.get(
        "/api/governance/task-distribution",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "distribution" in data
    assert "avg_tasks_per_employee" in data


@pytest.mark.asyncio
async def test_overtime_report(client: AsyncClient, db_session):
    admin = await create_admin_user(db_session)
    token = create_access_token({"employee_id": admin.employee_id, "role": "Admin", "sub": str(admin.id)})

    response = await client.get(
        "/api/governance/overtime-report",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "employees" in data
    assert "threshold_hours" in data


@pytest.mark.asyncio
async def test_health_check(client: AsyncClient):
    response = await client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"
