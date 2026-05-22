"""create feedbacks table

Revision ID: a0011
Revises: a0010
Create Date: 2026-04-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ENUM
from migration_helpers import backup_table, drop_table, restore_table

revision: str = "a0011"
down_revision: Union[str, None] = "a0010"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE = "feedbacks"
COLUMNS = [
    "id", "user_id", "category", "priority", "subject",
    "description", "status", "admin_response",
    "resolved_by", "resolved_at", "created_at", "updated_at",
]


def upgrade() -> None:
    conn = op.get_bind()
    has_backup = backup_table(conn, TABLE)
    drop_table(conn, TABLE)

    op.create_table(
        TABLE,
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("category", ENUM("Bug", "Feature", "Concern", "Praise", "PrivacyIssue",
                                    name="feedback_category", create_type=False), nullable=False),
        sa.Column("priority", ENUM("Low", "Medium", "High", "Critical",
                                    name="feedback_priority", create_type=False), nullable=False),
        sa.Column("subject", sa.String(255), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("status", ENUM("Open", "InReview", "Resolved", "Closed",
                                  name="feedback_status", create_type=False), nullable=False),
        sa.Column("admin_response", sa.Text(), nullable=True),
        sa.Column("resolved_by", sa.Integer(), nullable=True),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["resolved_by"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_feedbacks_user_id", TABLE, ["user_id"])

    if has_backup:
        restore_table(conn, TABLE, COLUMNS)


def downgrade() -> None:
    op.drop_index("ix_feedbacks_user_id", table_name=TABLE)
    op.drop_table(TABLE)
