"""create tasks and task_assignees tables

Revision ID: a0005
Revises: a0004
Create Date: 2026-04-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ENUM
from migration_helpers import backup_table, drop_table, restore_table

revision: str = "a0005"
down_revision: Union[str, None] = "a0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TASKS_TABLE = "tasks"
TASKS_COLUMNS = [
    "id", "project_id", "title", "assigned_by", "status",
    "start_date", "end_date", "completed_at", "created_at", "updated_at",
]

ASSOC_TABLE = "task_assignees"
ASSOC_COLUMNS = ["task_id", "user_id"]


def upgrade() -> None:
    conn = op.get_bind()

    # Back up child table first (FK depends on tasks)
    has_assoc_backup = backup_table(conn, ASSOC_TABLE)
    drop_table(conn, ASSOC_TABLE)

    has_tasks_backup = backup_table(conn, TASKS_TABLE)
    drop_table(conn, TASKS_TABLE)

    # ---- tasks ----
    op.create_table(
        TASKS_TABLE,
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("assigned_by", sa.Integer(), nullable=False),
        sa.Column("status", ENUM("Pending", "InProgress", "Completed", "Cancelled",
                                  name="task_status", create_type=False), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["assigned_by"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_tasks_project_id", TASKS_TABLE, ["project_id"])

    if has_tasks_backup:
        restore_table(conn, TASKS_TABLE, TASKS_COLUMNS)

    # ---- task_assignees (many-to-many) ----
    op.create_table(
        ASSOC_TABLE,
        sa.Column("task_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["task_id"], ["tasks.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("task_id", "user_id"),
    )

    if has_assoc_backup:
        restore_table(conn, ASSOC_TABLE, ASSOC_COLUMNS)


def downgrade() -> None:
    op.drop_table(ASSOC_TABLE)
    op.drop_index("ix_tasks_project_id", table_name=TASKS_TABLE)
    op.drop_table(TASKS_TABLE)
