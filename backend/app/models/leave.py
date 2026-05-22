from __future__ import annotations
from app import now_ist
# File: backend/app/models/leave.py
import enum
from datetime import date, datetime, timezone
from sqlalchemy import Date, DateTime, Enum, ForeignKey, Integer, Text, CheckConstraint, text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class LeaveType(str, enum.Enum):
    NormalLeave = "Normal Leave"
    WorkFromHome = "Work From Home"


class Leave(Base):
    __tablename__ = "leaves"
    __table_args__ = (CheckConstraint("end_date >= start_date", name="ck_leaves_dates"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    leave_type: Mapped[LeaveType] = mapped_column(
        Enum(
            LeaveType,
            name="leave_type",
            values_callable=lambda enum_cls: [e.value for e in enum_cls],
        ),
        nullable=False,
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    # Leave approval workflow removed (no status/approvals).
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_ist, server_default=text("CURRENT_TIMESTAMP"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now_ist, onupdate=now_ist, server_default=text("CURRENT_TIMESTAMP"))

    user = relationship("User", back_populates="leaves", foreign_keys=[user_id])
