"""create audit_logs table

Revision ID: a0009
Revises: a0008
Create Date: 2026-04-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ENUM
from migration_helpers import backup_table, drop_table, restore_table

revision: str = "a0009"
down_revision: Union[str, None] = "a0008"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE = "audit_logs"
COLUMNS = [
    "id", "action", "entity_type", "entity_id",
    "actor_id", "actor_role", "old_value", "new_value",
    "ip_address", "metadata_json", "timestamp",
]


def upgrade() -> None:
    conn = op.get_bind()
    has_backup = backup_table(conn, TABLE)
    drop_table(conn, TABLE)

    op.create_table(
        TABLE,
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("action", ENUM("CREATE", "UPDATE", "DELETE", "STATUS_CHANGE", "LOGIN", "EXPORT",
                                  name="audit_action", create_type=False), nullable=False),
        sa.Column("entity_type", sa.String(50), nullable=False),
        sa.Column("entity_id", sa.Integer(), nullable=True),
        sa.Column("actor_id", sa.Integer(), nullable=True),
        sa.Column("actor_role", sa.String(20), nullable=True),
        sa.Column("old_value", sa.Text(), nullable=True),
        sa.Column("new_value", sa.Text(), nullable=True),
        sa.Column("ip_address", sa.String(45), nullable=True),
        sa.Column("metadata_json", sa.Text(), nullable=True),
        sa.Column("timestamp", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["actor_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_audit_logs_entity_type", TABLE, ["entity_type"])
    op.create_index("ix_audit_logs_actor_id", TABLE, ["actor_id"])
    op.create_index("ix_audit_logs_timestamp", TABLE, ["timestamp"])

    if has_backup:
        restore_table(conn, TABLE, COLUMNS)


def downgrade() -> None:
    op.drop_index("ix_audit_logs_timestamp", table_name=TABLE)
    op.drop_index("ix_audit_logs_actor_id", table_name=TABLE)
    op.drop_index("ix_audit_logs_entity_type", table_name=TABLE)
    op.drop_table(TABLE)
