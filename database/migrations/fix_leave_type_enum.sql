-- Rewrite Postgres enum leave_type to only:
--   'Normal Leave', 'Work From Home'
--
-- Use this if your DB was created outside Alembic (e.g. via schema.sql),
-- or if you haven't run the Alembic migration a0018 yet.

DO $$
BEGIN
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

