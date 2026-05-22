"""create office_settings table

Revision ID: a0012
Revises: a0011
Create Date: 2026-04-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from migration_helpers import backup_table, drop_table, restore_table

revision: str = "a0012"
down_revision: Union[str, None] = "a0011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE = "office_settings"
COLUMNS = [
    "id", "check_in_time", "check_out_time",
    "late_threshold_minutes", "route_access",
    "created_at", "updated_at",
]


def upgrade() -> None:
    conn = op.get_bind()
    has_backup = backup_table(conn, TABLE)
    drop_table(conn, TABLE)

    op.create_table(
        TABLE,
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("check_in_time", sa.Time(), nullable=False),
        sa.Column("check_out_time", sa.Time(), nullable=False),
        sa.Column("late_threshold_minutes", sa.Integer(), nullable=False),
        sa.Column("route_access", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.PrimaryKeyConstraint("id"),
    )

    if has_backup:
        restore_table(conn, TABLE, COLUMNS)


def downgrade() -> None:
    op.drop_table(TABLE)
