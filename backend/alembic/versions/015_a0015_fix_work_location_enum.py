"""fix work_location enum to use space-separated values

The enum was originally created with Python enum NAMES (CorporateOffice,
HealthCenter) but the app now sends VALUES (Corporate Office, Health Center).
Rewrite the type in-place and migrate any existing rows.

Revision ID: a0015
Revises: a0014
Create Date: 2026-04-17

"""
from typing import Sequence, Union

from alembic import op

revision: str = "a0015"
down_revision: Union[str, None] = "a0014"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_enum e
                JOIN pg_type t ON e.enumtypid = t.oid
                WHERE t.typname = 'work_location' AND e.enumlabel = 'Corporate Office'
            ) THEN
                CREATE TYPE work_location_new AS ENUM ('Corporate Office', 'Health Center');

                ALTER TABLE "users" ALTER COLUMN "work_location" TYPE work_location_new USING
                    CASE "work_location"::text
                        WHEN 'CorporateOffice' THEN 'Corporate Office'::work_location_new
                        WHEN 'HealthCenter' THEN 'Health Center'::work_location_new
                        WHEN 'Corporate Office' THEN 'Corporate Office'::work_location_new
                        WHEN 'Health Center' THEN 'Health Center'::work_location_new
                        ELSE NULL
                    END;

                ALTER TABLE "attendance" ALTER COLUMN "work_location" TYPE work_location_new USING
                    CASE "work_location"::text
                        WHEN 'CorporateOffice' THEN 'Corporate Office'::work_location_new
                        WHEN 'HealthCenter' THEN 'Health Center'::work_location_new
                        WHEN 'Corporate Office' THEN 'Corporate Office'::work_location_new
                        WHEN 'Health Center' THEN 'Health Center'::work_location_new
                        ELSE NULL
                    END;

                DROP TYPE work_location;
                ALTER TYPE work_location_new RENAME TO work_location;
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
            IF NOT EXISTS (
                SELECT 1 FROM pg_enum e
                JOIN pg_type t ON e.enumtypid = t.oid
                WHERE t.typname = 'work_location' AND e.enumlabel = 'CorporateOffice'
            ) THEN
                CREATE TYPE work_location_old AS ENUM ('CorporateOffice', 'HealthCenter');

                ALTER TABLE "users" ALTER COLUMN "work_location" TYPE work_location_old USING
                    CASE "work_location"::text
                        WHEN 'Corporate Office' THEN 'CorporateOffice'::work_location_old
                        WHEN 'Health Center' THEN 'HealthCenter'::work_location_old
                        ELSE NULL
                    END;

                ALTER TABLE "attendance" ALTER COLUMN "work_location" TYPE work_location_old USING
                    CASE "work_location"::text
                        WHEN 'Corporate Office' THEN 'CorporateOffice'::work_location_old
                        WHEN 'Health Center' THEN 'HealthCenter'::work_location_old
                        ELSE NULL
                    END;

                DROP TYPE work_location;
                ALTER TYPE work_location_old RENAME TO work_location;
            END IF;
        END
        $$;
        """
    )
