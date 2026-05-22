# File: backend/app/models/office_settings.py
from app import now_ist
from datetime import time, datetime, timezone
from sqlalchemy import Integer, Time, DateTime, JSON, text
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class OfficeSettings(Base):
    __tablename__ = "office_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    check_in_time: Mapped[time] = mapped_column(Time, nullable=False, default=time(9, 0))
    check_out_time: Mapped[time] = mapped_column(Time, nullable=False, default=time(18, 0))
    late_threshold_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=15)
    route_access: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_ist, server_default=text("CURRENT_TIMESTAMP"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now_ist, onupdate=now_ist, server_default=text("CURRENT_TIMESTAMP"))
