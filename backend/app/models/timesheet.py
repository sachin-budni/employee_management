from __future__ import annotations
from app import now_ist
# File: backend/app/models/timesheet.py
import enum
from datetime import date, datetime, timezone
from sqlalchemy import Date, DateTime, Enum, ForeignKey, Integer, Numeric, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class TimesheetStatus(str, enum.Enum):
    Pending = "Pending"
    Approved = "Approved"
    Rejected = "Rejected"


class Timesheet(Base):
    __tablename__ = "timesheets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    task_id: Mapped[int | None] = mapped_column(ForeignKey("tasks.id", ondelete="SET NULL"), index=True)
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    hours: Mapped[float] = mapped_column(Numeric(4, 2), nullable=False)
    activity: Mapped[str | None] = mapped_column(String(50))
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[TimesheetStatus] = mapped_column(
        Enum(TimesheetStatus, name="timesheet_status"), nullable=False, default=TimesheetStatus.Pending
    )
    approved_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    approved_at: Mapped[datetime | None] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_ist, server_default=text("CURRENT_TIMESTAMP"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now_ist, onupdate=now_ist, server_default=text("CURRENT_TIMESTAMP"))

    user = relationship("User", back_populates="timesheets", foreign_keys=[user_id])
    task = relationship("Task", back_populates="timesheets", foreign_keys=[task_id])
    approver = relationship("User", foreign_keys=[approved_by])

    @property
    def project_id(self) -> int | None:
        if not self.task:
            return None
        return self.task.project_id

    @property
    def task_name(self) -> str | None:
        return self.task.title if self.task else None

    @property
    def project_name(self) -> str | None:
        if not self.task or not self.task.project:
            return None
        return self.task.project.name
