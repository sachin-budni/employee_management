# File: backend/app/schemas/consent.py
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field

CONSENT_TYPES = ["analytics_tracking", "email_notifications", "data_sharing", "performance_reports"]


class ConsentUpdate(BaseModel):
    analytics_tracking: bool = False
    email_notifications: bool = False
    data_sharing: bool = False
    performance_reports: bool = False


class ConsentResponse(BaseModel):
    id: int
    user_id: int
    consent_type: str
    is_granted: bool
    granted_at: Optional[datetime] = None
    withdrawn_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ConsentSummary(BaseModel):
    analytics_tracking: bool = False
    email_notifications: bool = False
    data_sharing: bool = False
    performance_reports: bool = False
