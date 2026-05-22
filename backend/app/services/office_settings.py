# File: backend/app/services/office_settings.py
from datetime import time
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import UserRole
from app.repositories.office_settings import OfficeSettingsRepository
from app.schemas.office_settings import (
    OfficeSettingsUpdate,
    OfficeSettingsResponse,
    RouteAccessResponse,
    RouteAccessUpdate,
)

DEFAULT_ROUTE_ACCESS: dict[str, list[str]] = {
    "/dashboard": ["Admin", "HR", "Super Manager", "Manager", "Employee", "Reception"],
    "/attendance": ["HR", "Super Manager", "Manager", "Admin", "Reception", "Employee"],
    "/tasks": ["Super Manager", "Manager", "Employee", "Admin"],
    "/timesheets": ["Super Manager", "Manager", "Employee", "Admin"],
    "/reports": ["Admin", "HR", "Super Manager", "Manager", "Employee"],
    "/leaves": ["Admin", "HR", "Super Manager", "Manager", "Employee"],
    "/holidays": ["Admin", "HR", "Super Manager", "Manager", "Employee", "Reception"],
    "/employees": ["HR", "Admin", "Super Manager"],
    "/profile": ["Admin", "HR", "Super Manager", "Manager", "Employee", "Reception"],
}


class OfficeSettingsService:
    def __init__(self, db: AsyncSession):
        self.repo = OfficeSettingsRepository(db)

    async def get(self) -> OfficeSettingsResponse:
        settings = await self.repo.get()
        return OfficeSettingsResponse(
            check_in_time=settings.check_in_time.strftime("%H:%M"),
            check_out_time=settings.check_out_time.strftime("%H:%M"),
            late_threshold_minutes=settings.late_threshold_minutes,
        )

    async def update(self, data: OfficeSettingsUpdate) -> OfficeSettingsResponse:
        settings = await self.repo.get()
        update_data = {}
        if data.check_in_time is not None:
            h, m = map(int, data.check_in_time.split(":"))
            update_data["check_in_time"] = time(h, m)
        if data.check_out_time is not None:
            h, m = map(int, data.check_out_time.split(":"))
            update_data["check_out_time"] = time(h, m)
        if data.late_threshold_minutes is not None:
            update_data["late_threshold_minutes"] = data.late_threshold_minutes

        settings = await self.repo.update(settings, update_data)
        return OfficeSettingsResponse(
            check_in_time=settings.check_in_time.strftime("%H:%M"),
            check_out_time=settings.check_out_time.strftime("%H:%M"),
            late_threshold_minutes=settings.late_threshold_minutes,
        )

    async def get_raw(self):
        return await self.repo.get()

    async def get_route_access(self) -> RouteAccessResponse:
        settings = await self.repo.get()
        route_access = self._normalize_route_access(settings.route_access)
        return RouteAccessResponse(route_access=route_access)

    async def update_route_access(self, data: RouteAccessUpdate) -> RouteAccessResponse:
        settings = await self.repo.get()
        current_route_access = self._normalize_route_access(settings.route_access)

        for route, roles in data.route_access.items():
            if route not in DEFAULT_ROUTE_ACCESS:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Unknown route: {route}",
                )
            current_route_access[route] = [role.value if isinstance(role, UserRole) else str(role) for role in roles]

        settings = await self.repo.update(settings, {"route_access": current_route_access})
        return RouteAccessResponse(route_access=self._normalize_route_access(settings.route_access))

    def _normalize_route_access(self, route_access: dict | None) -> dict[str, list[str]]:
        normalized = {route: roles[:] for route, roles in DEFAULT_ROUTE_ACCESS.items()}
        if not isinstance(route_access, dict):
            return normalized

        valid_roles = {role.value for role in UserRole}
        for route, roles in route_access.items():
            if route not in normalized or not isinstance(roles, list):
                continue

            cleaned_roles = []
            for role in roles:
                role_value = role.value if isinstance(role, UserRole) else str(role)
                if role_value in valid_roles and role_value not in cleaned_roles:
                    cleaned_roles.append(role_value)

            normalized[route] = cleaned_roles

        return normalized
