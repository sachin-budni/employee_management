# File: backend/app/routers/users.py
from io import BytesIO
from fastapi import APIRouter, Depends, Query, UploadFile, File, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from openpyxl import Workbook, load_workbook
from openpyxl.worksheet.datavalidation import DataValidation
from fastapi.responses import StreamingResponse
from app.database import get_db
from app.auth.jwt import require_role
from app.models.user import User, UserRole
from app.schemas.user import (
    UserCreate,
    UserUpdate,
    UserResponse,
    UserBrief,
    UserPasswordResetResponse,
    PaginatedUsersResponse,
)
from app.services.user import UserService

router = APIRouter()


@router.get("/managers", response_model=list[UserBrief])
async def list_managers(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin", "Reception", "Super Manager", "Manager", "Employee"])),
):
    """Return all users with Manager role for the manager dropdown."""
    result = await db.execute(
        select(User)
        .where(User.role.in_([UserRole.Manager, UserRole.SuperManager]), User.is_active == True)
        .order_by(User.first_name)
    )
    return list(result.scalars().all())


@router.get("/", response_model=PaginatedUsersResponse)
async def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    search: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin", "Reception", "Super Manager", "Manager"])),
):
    # Managers only see their own team (Super Managers see all)
    manager_id = None
    if current_user.role == "Manager":
        manager_id = current_user.id

    service = UserService(db)
    items, total = await service.list_paginated(skip=skip, limit=limit, search=search, manager_id=manager_id)
    return PaginatedUsersResponse(items=items, total=total, skip=skip, limit=limit)


@router.post("/", response_model=UserResponse)
async def create_user(
    data: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = UserService(db)
    return await service.create(data)


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: int,
    data: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = UserService(db)
    return await service.update(user_id, data)


@router.post("/{user_id}/reset-password", response_model=UserPasswordResetResponse)
async def reset_user_password(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = UserService(db)
    return await service.reset_password(user_id, current_user)


@router.delete("/{user_id}")
async def delete_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    service = UserService(db)
    await service.delete(user_id)
    return {"detail": "User deleted"}


EXPECTED_COLUMNS = [
    "employee_id", "email", "first_name", "last_name",
    "role", "department", "designation", "phone", "work_location", "date_of_birth", "date_of_joining",
    "manager_id",
]


@router.get("/bulk-upload/template")
async def bulk_upload_template(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    wb = Workbook()
    ws = wb.active
    ws.title = "Employees"
    
    # Add Manager data to a separate sheet for the dropdown
    mgr_ws = wb.create_sheet("Data")
    result = await db.execute(
        select(User)
        .where(User.role.in_([UserRole.Manager, UserRole.SuperManager]), User.is_active == True)
        .order_by(User.first_name)
    )
    managers = result.scalars().all()
    
    # Store "Name (EmpID)" in the Data sheet
    manager_options = []
    for m in managers:
        option = f"{m.first_name} {m.last_name or ''} ({m.employee_id})".strip()
        manager_options.append(option)
        mgr_ws.append([option])
    
    # Hide the Data sheet
    mgr_ws.sheet_state = "hidden"
    
    headers = ["employee_id", "email", "first_name", "last_name", "role", "department", "designation", "phone", "work_location", "manager_id", "date_of_birth", "date_of_joining"]
    ws.append(headers)
    ws.append(["EMP001", "john@tatamd.com", "John", "Doe", "Employee", "Engineering", "Software Engineer", "9876543210", "Corporate Office", manager_options[0] if manager_options else "", "1995-01-15", "2024-01-01"])

    role_validation = DataValidation(
        type="list",
        formula1='"Employee,Manager,Super Manager,HR,Reception,Admin"',
        allow_blank=True,
    )
    role_validation.add("E2:E1000")
    ws.add_data_validation(role_validation)

    location_validation = DataValidation(
        type="list",
        formula1='"Corporate Office,Health Center"',
        allow_blank=True,
    )
    location_validation.add("I2:I1000")
    ws.add_data_validation(location_validation)

    # Manager Dropdown referencing the Data sheet
    if manager_options:
        manager_validation = DataValidation(
            type="list",
            formula1=f'Data!$A$1:$A${len(manager_options)}',
            allow_blank=True,
        )
        manager_validation.add("J2:J1000")
        ws.add_data_validation(manager_validation)

    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=employee_template.xlsx"},
    )


@router.post("/bulk-upload")
async def bulk_upload_users(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["HR", "Admin"])),
):
    if not file.filename or not file.filename.endswith((".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="Only .xlsx or .xls files are accepted")

    content = await file.read()
    try:
        wb = load_workbook(filename=BytesIO(content), read_only=True, data_only=True)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid Excel file")

    ws = wb.active
    if ws is None:
        raise HTTPException(status_code=400, detail="Excel file has no active sheet")

    rows = list(ws.iter_rows(values_only=True))
    if len(rows) < 2:
        raise HTTPException(status_code=400, detail="Excel file must have a header row and at least one data row")

    header = [str(cell).strip().lower().replace(" ", "_") if cell else "" for cell in rows[0]]

    missing = [col for col in ["employee_id", "email", "first_name"] if col not in header]
    if missing:
        raise HTTPException(status_code=400, detail=f"Missing required columns: {', '.join(missing)}")

    col_map = {col: idx for idx, col in enumerate(header) if col in EXPECTED_COLUMNS}

    service = UserService(db)
    created = 0
    errors: list[dict] = []

    for row_num, row in enumerate(rows[1:], start=2):
        def cell(name: str) -> str:
            idx = col_map.get(name)
            if idx is None or idx >= len(row) or row[idx] is None:
                return ""
            return str(row[idx]).strip()

        employee_id = cell("employee_id")
        email = cell("email")
        first_name = cell("first_name")
        last_name = cell("last_name")

        if not all([employee_id, email, first_name]):
            errors.append({"row": row_num, "error": "Missing required fields (employee_id, email, first_name)"})
            continue

        if not email.lower().endswith("@tatamd.com"):
            errors.append({"row": row_num, "error": f"{employee_id}: Email must end with @tatamd.com"})
            continue

        # Parse Manager ID from "Name (EmpID)" format
        manager_id_val = None
        manager_str = cell("manager_id")
        if manager_str and "(" in manager_str and manager_str.endswith(")"):
            mgr_emp_id = manager_str[manager_str.rfind("(")+1:-1]
            mgr_user = await service.repo.get_by_employee_id(mgr_emp_id)
            if mgr_user:
                manager_id_val = mgr_user.id
            else:
                errors.append({"row": row_num, "error": f"{employee_id}: Manager with ID {mgr_emp_id} not found"})
                continue

        def parse_date(name: str):
            from datetime import date as date_type, datetime as datetime_type
            idx = col_map.get(name)
            if idx is None or idx >= len(row) or row[idx] is None:
                return None
            val = row[idx]
            if isinstance(val, datetime_type):
                return val.date()
            if isinstance(val, date_type):
                return val
            val_str = str(val).strip()
            if not val_str:
                return None
            return date_type.fromisoformat(val_str[:10])

        try:
            dob_val = parse_date("date_of_birth")
            doj_val = parse_date("date_of_joining")
        except (ValueError, TypeError):
            errors.append({"row": row_num, "error": f"Invalid date format for {employee_id}. Use YYYY-MM-DD"})
            continue

        try:
            async with db.begin_nested():
                data = UserCreate(
                    employee_id=employee_id,
                    email=email,
                    first_name=first_name,
                    last_name=last_name or None,
                    role=cell("role") or "Employee",
                    department=cell("department") or None,
                    designation=cell("designation") or None,
                    phone=cell("phone") or None,
                    work_location=cell("work_location") or None,
                    date_of_birth=dob_val,
                    date_of_joining=doj_val,
                    manager_id=manager_id_val,
                )
                await service.create(data)
            created += 1
        except HTTPException as e:
            errors.append({"row": row_num, "error": f"{employee_id}: {e.detail}"})
        except Exception as e:
            errors.append({"row": row_num, "error": f"{employee_id}: {str(e)}"})

    return {"created": created, "errors": errors}

