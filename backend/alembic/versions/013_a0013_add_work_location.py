"""add work_location to users and attendance

Revision ID: a0013
Revises: a0012
Create Date: 2026-04-16

"""
from typing import Sequence, Union

from alembic import op
from migration_helpers import create_enum_if_not_exists, add_column_if_not_exists

revision: str = "a0013"
down_revision: Union[str, None] = "a0012"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()

    # Ensure the enum type exists
    create_enum_if_not_exists(conn, "work_location", [
        "Corporate Office", "Health Center",
    ])

    # Add column to users if not already present
    add_column_if_not_exists(conn, "users", "work_location", "work_location NULL")

    # Add column to attendance if not already present
    add_column_if_not_exists(conn, "attendance", "work_location", "work_location NULL")


def downgrade() -> None:
    op.execute('ALTER TABLE "attendance" DROP COLUMN IF EXISTS "work_location"')
    op.execute('ALTER TABLE "users" DROP COLUMN IF EXISTS "work_location"')
    op.execute("DROP TYPE IF EXISTS work_location")
