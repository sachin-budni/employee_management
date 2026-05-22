# File: backend/app/schemas/audit_log.py
from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from app.models.audit_log import AuditAction


class AuditLogResponse(BaseModel):
    id: int
    action: AuditAction
    entity_type: str
    entity_id: Optional[int] = None
    actor_id: Optional[int] = None
    actor_role: Optional[str] = None
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    ip_address: Optional[str] = None
    metadata_json: Optional[str] = None
    timestamp: datetime

    model_config = {"from_attributes": True}


class AuditLogFilter(BaseModel):
    entity_type: Optional[str] = None
    entity_id: Optional[int] = None
    actor_id: Optional[int] = None
    action: Optional[AuditAction] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
