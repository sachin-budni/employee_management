"""rewrite leave_type enum to only Normal Leave + Work From Home

Existing databases may have the old leave_type labels (Casual, Sick, etc).
Postgres enums can't drop labels in-place, so we rewrite the type and migrate
existing rows.

Revision ID: a0018
Revises: a0017
Create Date: 2026-04-23

"""

from typing import Sequence, Union

from alembic import op

revision: str = "a0018"
down_revision: Union[str, None] = "a0017"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
            -- If the new enum already exists (or migration already applied), skip.
            IF NOT EXISTS (
                SELECT 1 FROM pg_enum e
                JOIN pg_type t ON e.enumtypid = t.oid
                WHERE t.typname = 'leave_type' AND e.enumlabel = 'Normal Leave'
            ) THEN
                CREATE TYPE leave_type_new AS ENUM ('Normal Leave', 'Work From Home');

                ALTER TABLE "leaves" ALTER COLUMN "leave_type" TYPE leave_type_new USING
                    CASE "leave_type"::text
                        WHEN 'Work From Home' THEN 'Work From Home'::leave_type_new
                        ELSE 'Normal Leave'::leave_type_new
                    END;

                DROP TYPE leave_type;
                ALTER TYPE leave_type_new RENAME TO leave_type;
            END IF;
        END
        $$;
        """
    )


def downgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
            -- Restore the previous enum labels.
            IF NOT EXISTS (
                SELECT 1 FROM pg_enum e
                JOIN pg_type t ON e.enumtypid = t.oid
                WHERE t.typname = 'leave_type' AND e.enumlabel = 'Casual'
            ) THEN
                CREATE TYPE leave_type_old AS ENUM ('Casual', 'Sick', 'Earned', 'Maternity', 'Paternity', 'Unpaid', 'Compensatory');

                -- Map all new values back to Casual by default.
                ALTER TABLE "leaves" ALTER COLUMN "leave_type" TYPE leave_type_old USING
                    CASE "leave_type"::text
                        WHEN 'Normal Leave' THEN 'Casual'::leave_type_old
                        WHEN 'Work From Home' THEN 'Casual'::leave_type_old
                        ELSE 'Casual'::leave_type_old
                    END;

                DROP TYPE leave_type;
                ALTER TYPE leave_type_old RENAME TO leave_type;
            END IF;
        END
        $$;
        """
    )

