"""create attendance table

Revision ID: a0004
Revises: a0003
Create Date: 2026-04-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ENUM
from migration_helpers import backup_table, drop_table, restore_table, table_exists, add_column_if_not_exists

revision: str = "a0004"
down_revision: Union[str, None] = "a0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE = "attendance"
COLUMNS = [
    "id", "user_id", "date", "check_in", "check_out",
    "status", "work_location", "work_hours", "notes", "marked_by",
    "created_at", "updated_at",
]


def upgrade() -> None:
    conn = op.get_bind()

    if table_exists(conn, TABLE):
        # Table already exists — only add missing columns (safe ALTER)
        add_column_if_not_exists(conn, TABLE, "work_location", "work_location NULL")
        return

    # Fresh creation — table does not exist yet
    op.create_table(
        TABLE,
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("check_in", sa.DateTime(timezone=True), nullable=True),
        sa.Column("check_out", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", ENUM("Present", "Absent", "HalfDay", "Late", "OnLeave",
                                  name="attendance_status", create_type=False), nullable=False),
        sa.Column("work_location", ENUM("Corporate Office", "Health Center",
                                         name="work_location", create_type=False), nullable=True),
        sa.Column("work_hours", sa.Numeric(5, 2), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("marked_by", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["marked_by"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_attendance_user_id", TABLE, ["user_id"])
    op.create_index("ix_attendance_date", TABLE, ["date"])


def downgrade() -> None:
    op.drop_index("ix_attendance_date", table_name=TABLE)
    op.drop_index("ix_attendance_user_id", table_name=TABLE)
    op.drop_table(TABLE)
