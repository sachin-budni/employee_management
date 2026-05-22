"""create leaves table

Revision ID: a0007
Revises: a0006
Create Date: 2026-04-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ENUM
from migration_helpers import backup_table, drop_table, restore_table

revision: str = "a0007"
down_revision: Union[str, None] = "a0006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE = "leaves"
COLUMNS = [
    "id", "user_id", "leave_type", "start_date", "end_date",
    "reason", "created_at", "updated_at",
]


def upgrade() -> None:
    conn = op.get_bind()
    has_backup = backup_table(conn, TABLE)
    drop_table(conn, TABLE)

    op.create_table(
        TABLE,
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("leave_type", ENUM("Normal Leave", "Work From Home",
                                      name="leave_type", create_type=False), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint("end_date >= start_date", name="ck_leaves_dates"),
    )
    op.create_index("ix_leaves_user_id", TABLE, ["user_id"])

    if has_backup:
        restore_table(conn, TABLE, COLUMNS)


def downgrade() -> None:
    op.drop_index("ix_leaves_user_id", table_name=TABLE)
    op.drop_table(TABLE)
