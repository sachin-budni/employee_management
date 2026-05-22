from __future__ import annotations
from app import now_ist
# File: backend/app/models/attendance.py
import enum
from datetime import date, datetime, timezone
from sqlalchemy import Date, DateTime, Enum, ForeignKey, Integer, Numeric, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base
from app.models.user import WorkLocation


class AttendanceStatus(str, enum.Enum):
    Present = "Present"
    Absent = "Absent"
    HalfDay = "HalfDay"
    Late = "Late"
    OnLeave = "OnLeave"


class Attendance(Base):
    __tablename__ = "attendance"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    check_in: Mapped[datetime | None] = mapped_column(DateTime)
    check_out: Mapped[datetime | None] = mapped_column(DateTime)
    status: Mapped[AttendanceStatus] = mapped_column(
        Enum(AttendanceStatus, name="attendance_status"), nullable=False, default=AttendanceStatus.Present
    )
    work_hours: Mapped[float | None] = mapped_column(Numeric(5, 2))
    work_location: Mapped[WorkLocation | None] = mapped_column(
        Enum(WorkLocation, name="work_location", values_callable=lambda x: [e.value for e in x]),
        nullable=True,
    )
    notes: Mapped[str | None] = mapped_column(Text)
    marked_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_ist, server_default=text("CURRENT_TIMESTAMP"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now_ist, onupdate=now_ist, server_default=text("CURRENT_TIMESTAMP"))

    user = relationship("User", back_populates="attendances", foreign_keys=[user_id])
    marker = relationship("User", foreign_keys=[marked_by])
