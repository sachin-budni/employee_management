"""remove leave approval status fields from leaves

Revision ID: a0019
Revises: a0018
Create Date: 2026-04-23

"""

from typing import Sequence, Union

from alembic import op

revision: str = "a0019"
down_revision: Union[str, None] = "a0018"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE "leaves"
            DROP COLUMN IF EXISTS "admin_remarks",
            DROP COLUMN IF EXISTS "approved_at",
            DROP COLUMN IF EXISTS "approved_by",
            DROP COLUMN IF EXISTS "status"
        """
    )

    op.execute("DROP TYPE IF EXISTS leave_status")


def downgrade() -> None:
    op.execute("CREATE TYPE leave_status AS ENUM ('Pending', 'Approved', 'Rejected', 'Cancelled')")

    op.execute(
        """
        ALTER TABLE "leaves"
            ADD COLUMN IF NOT EXISTS "status" leave_status NOT NULL DEFAULT 'Approved',
            ADD COLUMN IF NOT EXISTS "approved_by" INTEGER,
            ADD COLUMN IF NOT EXISTS "approved_at" TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS "admin_remarks" TEXT
        """
    )

