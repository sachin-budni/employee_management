"""Add manager_id to users

Revision ID: a0016
Revises: a0015
Create Date: 2026-04-21

"""
from typing import Sequence, Union
from alembic import op
from migration_helpers import add_column_if_not_exists

# revision identifiers, used by Alembic.
revision: str = "a0016"
down_revision: Union[str, None] = "a0015"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()

    add_column_if_not_exists(conn, "users", "manager_id", "INTEGER NULL")

    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1
                FROM pg_constraint c
                JOIN pg_attribute a
                  ON a.attrelid = c.conrelid
                 AND a.attnum = ANY(c.conkey)
                WHERE c.contype = 'f'
                  AND c.conrelid = 'users'::regclass
                  AND c.confrelid = 'users'::regclass
                  AND a.attname = 'manager_id'
            ) THEN
                ALTER TABLE "users"
                    ADD CONSTRAINT "fk_users_manager_id"
                    FOREIGN KEY ("manager_id")
                    REFERENCES "users" ("id")
                    ON DELETE SET NULL;
            END IF;
        END $$;
        """
    )
    op.execute('CREATE INDEX IF NOT EXISTS "ix_users_manager_id" ON "users" ("manager_id")')


def downgrade() -> None:
    op.execute('DROP INDEX IF EXISTS "ix_users_manager_id"')
    op.execute('ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "fk_users_manager_id"')
    op.execute('ALTER TABLE "users" DROP COLUMN IF EXISTS "manager_id"')
