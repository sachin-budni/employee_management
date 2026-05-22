from __future__ import annotations
from app import now_ist
# File: backend/app/models/user.py
import enum
from datetime import date, datetime, timezone
from sqlalchemy import String, Boolean, Date, DateTime, Enum, ForeignKey, Integer, text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class UserRole(str, enum.Enum):
    Admin = "Admin"
    HR = "HR"
    SuperManager = "Super Manager"
    Manager = "Manager"
    Employee = "Employee"
    Reception = "Reception"


class WorkLocation(str, enum.Enum):
    CorporateOffice = "Corporate Office"
    HealthCenter = "Health Center"
    WorkFromHome = "Work From Home"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    employee_id: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole, name="user_role", values_callable=lambda x: [e.value for e in x]), nullable=False, default=UserRole.Employee)
    department: Mapped[str | None] = mapped_column(String(100))
    designation: Mapped[str | None] = mapped_column(String(100))
    phone: Mapped[str | None] = mapped_column(String(50))
    work_location: Mapped[WorkLocation | None] = mapped_column(
        Enum(WorkLocation, name="work_location", values_callable=lambda x: [e.value for e in x]),
        nullable=True,
    )
    avatar_url: Mapped[str | None] = mapped_column(String(500))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    must_reset_password: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, server_default="true")
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    date_of_joining: Mapped[date | None] = mapped_column(Date)
    manager_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_ist, server_default=text("CURRENT_TIMESTAMP"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now_ist, onupdate=now_ist, server_default=text("CURRENT_TIMESTAMP"))

    manager = relationship("User", remote_side="User.id", foreign_keys=[manager_id], lazy="noload")
    subordinates = relationship("User", back_populates="manager", foreign_keys="User.manager_id")
    attendances = relationship("Attendance", back_populates="user", foreign_keys="Attendance.user_id")
    assigned_tasks = relationship("Task", secondary="task_assignees", back_populates="assignees")
    timesheets = relationship("Timesheet", back_populates="user", foreign_keys="Timesheet.user_id")
    leaves = relationship("Leave", back_populates="user", foreign_keys="Leave.user_id")
