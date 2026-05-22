"""create user_consents table

Revision ID: a0010
Revises: a0009
Create Date: 2026-04-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from migration_helpers import backup_table, drop_table, restore_table

revision: str = "a0010"
down_revision: Union[str, None] = "a0009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE = "user_consents"
COLUMNS = [
    "id", "user_id", "consent_type", "is_granted",
    "granted_at", "withdrawn_at", "created_at", "updated_at",
]


def upgrade() -> None:
    conn = op.get_bind()
    has_backup = backup_table(conn, TABLE)
    drop_table(conn, TABLE)

    op.create_table(
        TABLE,
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("consent_type", sa.String(50), nullable=False),
        sa.Column("is_granted", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("granted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("withdrawn_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "consent_type", name="uq_user_consent"),
    )
    op.create_index("ix_user_consents_user_id", TABLE, ["user_id"])

    if has_backup:
        restore_table(conn, TABLE, COLUMNS)


def downgrade() -> None:
    op.drop_index("ix_user_consents_user_id", table_name=TABLE)
    op.drop_table(TABLE)
