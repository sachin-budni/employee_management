"""Add Super Manager to user_role enum

Revision ID: a0017
Revises: a0016
Create Date: 2026-04-21

"""
from typing import Sequence, Union
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a0017"
down_revision: Union[str, None] = "a0016"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ALTER TYPE ... ADD VALUE cannot run inside a transaction block,
    # so we use autocommit_block() to run it outside the transaction.
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'Super Manager'")


def downgrade() -> None:
    # PostgreSQL does not support removing enum values directly.
    pass
