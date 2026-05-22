# File: backend/app/middleware/audit_middleware.py
import json
import logging
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response
from starlette.types import ASGIApp
from app.database import AsyncSessionLocal
from app.models.audit_log import AuditLog, AuditAction
from app.auth.jwt import decode_token

logger = logging.getLogger(__name__)

WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}

ENTITY_MAP = {
    "/api/attendance": "attendance",
    "/api/tasks": "task",
    "/api/timesheets": "timesheet",
    "/api/leaves": "leave",
    "/api/holidays": "holiday",
    "/api/users": "user",
    "/api/consent": "consent",
    "/api/feedback": "feedback",
}

METHOD_ACTION_MAP = {
    "POST": AuditAction.CREATE,
    "PUT": AuditAction.UPDATE,
    "PATCH": AuditAction.UPDATE,
    "DELETE": AuditAction.DELETE,
}


def _resolve_entity_type(path: str) -> str | None:
    for prefix, entity in ENTITY_MAP.items():
        if path.startswith(prefix):
            return entity
    return None


def _extract_entity_id(path: str) -> int | None:
    parts = path.rstrip("/").split("/")
    for part in reversed(parts):
        if part.isdigit():
            return int(part)
    return None


class AuditMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        response = await call_next(request)

        if request.method not in WRITE_METHODS:
            return response

        if response.status_code >= 400:
            return response

        entity_type = _resolve_entity_type(request.url.path)
        if not entity_type:
            return response

        actor_id = None
        actor_role = None
        try:
            auth_header = request.headers.get("authorization", "")
            if auth_header.startswith("Bearer "):
                token = auth_header[7:]
                payload = decode_token(token)
                actor_id = int(payload.get("sub", 0)) or None
                actor_role = payload.get("role")
        except Exception:
            pass

        action = METHOD_ACTION_MAP.get(request.method, AuditAction.UPDATE)
        if "status" in request.url.path:
            action = AuditAction.STATUS_CHANGE

        entity_id = _extract_entity_id(request.url.path)
        ip_address = request.client.host if request.client else None

        try:
            async with AsyncSessionLocal() as session:
                audit_log = AuditLog(
                    action=action,
                    entity_type=entity_type,
                    entity_id=entity_id,
                    actor_id=actor_id,
                    actor_role=actor_role,
                    ip_address=ip_address,
                )
                session.add(audit_log)
                await session.commit()
        except Exception as e:
            logger.error(f"Failed to write audit log: {e}")

        return response
