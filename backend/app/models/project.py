from __future__ import annotations
from app import now_ist
from datetime import datetime, timezone
from sqlalchemy import DateTime, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_ist, server_default=text("CURRENT_TIMESTAMP"))

    tasks = relationship("Task", back_populates="project", cascade="all, delete-orphan")
