"""make users.last_name nullable and widen phone column

Revision ID: a0014
Revises: a0013
Create Date: 2026-04-17

"""
from typing import Sequence, Union

from alembic import op

revision: str = "a0014"
down_revision: Union[str, None] = "a0013"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute('ALTER TABLE "users" ALTER COLUMN "last_name" DROP NOT NULL')
    op.execute('ALTER TABLE "users" ALTER COLUMN "phone" TYPE VARCHAR(50)')


def downgrade() -> None:
    op.execute('UPDATE "users" SET "phone" = SUBSTRING("phone" FROM 1 FOR 20) WHERE LENGTH("phone") > 20')
    op.execute('ALTER TABLE "users" ALTER COLUMN "phone" TYPE VARCHAR(20)')
    op.execute('UPDATE "users" SET "last_name" = \'\' WHERE "last_name" IS NULL')
    op.execute('ALTER TABLE "users" ALTER COLUMN "last_name" SET NOT NULL')
