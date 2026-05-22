"""create timesheets table

Revision ID: a0006
Revises: a0005
Create Date: 2026-04-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ENUM
from migration_helpers import backup_table, drop_table, restore_table

revision: str = "a0006"
down_revision: Union[str, None] = "a0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE = "timesheets"
COLUMNS = [
    "id", "user_id", "task_id", "date", "hours", "activity",
    "description", "status", "approved_by", "approved_at",
    "created_at", "updated_at",
]


def upgrade() -> None:
    conn = op.get_bind()
    has_backup = backup_table(conn, TABLE)
    drop_table(conn, TABLE)

    op.create_table(
        TABLE,
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("task_id", sa.Integer(), nullable=True),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("hours", sa.Numeric(4, 2), nullable=False),
        sa.Column("activity", sa.String(50), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", ENUM("Pending", "Approved", "Rejected",
                                  name="timesheet_status", create_type=False), nullable=False),
        sa.Column("approved_by", sa.Integer(), nullable=True),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["task_id"], ["tasks.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["approved_by"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_timesheets_user_id", TABLE, ["user_id"])
    op.create_index("ix_timesheets_task_id", TABLE, ["task_id"])
    op.create_index("ix_timesheets_date", TABLE, ["date"])

    if has_backup:
        restore_table(conn, TABLE, COLUMNS)


def downgrade() -> None:
    op.drop_index("ix_timesheets_date", table_name=TABLE)
    op.drop_index("ix_timesheets_task_id", table_name=TABLE)
    op.drop_index("ix_timesheets_user_id", table_name=TABLE)
    op.drop_table(TABLE)
