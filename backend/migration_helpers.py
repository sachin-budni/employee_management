"""
Shared helpers for Alembic migrations.

Each table migration uses these to:
  1. Back up existing data into a temp table
  2. Drop the original table (CASCADE removes FK refs from other tables)
  3. Re-create the table with the correct schema
  4. Restore data from the temp table
  5. Reset the primary-key sequence so new inserts get the right ID
"""

from sqlalchemy import text


def table_exists(conn, table_name: str) -> bool:
    """Return True if *table_name* exists in the public schema."""
    return conn.execute(
        text(
            "SELECT EXISTS ("
            "  SELECT 1 FROM information_schema.tables"
            "  WHERE table_schema = 'public' AND table_name = :t"
            ")"
        ),
        {"t": table_name},
    ).scalar()


def backup_table(conn, table_name: str) -> bool:
    """
    If the table exists, copy all its rows into a temp table and return True.
    If the table does not exist, return False.
    """
    if not table_exists(conn, table_name):
        return False
    # TEMP TABLE lives for the duration of the transaction / session
    conn.execute(text(f'CREATE TEMP TABLE "_bk_{table_name}" AS SELECT * FROM "{table_name}"'))
    return True


def drop_table(conn, table_name: str) -> None:
    """Drop the table if it exists. CASCADE removes dependent FK constraints."""
    conn.execute(text(f'DROP TABLE IF EXISTS "{table_name}" CASCADE'))


_TIMESTAMP_COLS = {"created_at", "updated_at", "timestamp"}


def restore_table(conn, table_name: str, columns: list[str]) -> None:
    """
    Copy rows from the temp backup into the newly created table,
    then reset the id sequence so future inserts are safe.

    NULL values in timestamp columns (created_at, updated_at, timestamp) are
    replaced with now() so they satisfy NOT NULL constraints.
    """
    col_list = ", ".join(f'"{c}"' for c in columns)
    select_exprs = ", ".join(
        f'COALESCE("{c}", now()) AS "{c}"' if c in _TIMESTAMP_COLS else f'"{c}"'
        for c in columns
    )
    conn.execute(
        text(f'INSERT INTO "{table_name}" ({col_list}) SELECT {select_exprs} FROM "_bk_{table_name}"')
    )
    conn.execute(text(f'DROP TABLE IF EXISTS "_bk_{table_name}"'))

    # Reset the auto-increment sequence for the id column (if applicable)
    if "id" in columns:
        seq = conn.execute(
            text(f"SELECT pg_get_serial_sequence('{table_name}', 'id')")
        ).scalar()
        if seq:
            max_id = conn.execute(
                text(f'SELECT MAX(id) FROM "{table_name}"')
            ).scalar()
            if max_id is not None:
                conn.execute(text(f"SELECT setval('{seq}', {max_id})"))


def column_exists(conn, table_name: str, column_name: str) -> bool:
    """Return True if *column_name* exists in *table_name*."""
    return conn.execute(
        text(
            "SELECT EXISTS ("
            "  SELECT 1 FROM information_schema.columns"
            "  WHERE table_schema = 'public'"
            "    AND table_name = :t"
            "    AND column_name = :c"
            ")"
        ),
        {"t": table_name, "c": column_name},
    ).scalar()


def add_column_if_not_exists(conn, table_name: str, column_name: str, column_def: str) -> bool:
    """
    Add a column to an existing table only if it does not already exist.
    *column_def* is the SQL type + constraints, e.g. 'work_location NULL'.
    Returns True if the column was added, False if it already existed.
    """
    if column_exists(conn, table_name, column_name):
        return False
    conn.execute(text(f'ALTER TABLE "{table_name}" ADD COLUMN "{column_name}" {column_def}'))
    return True


def create_enum_if_not_exists(conn, type_name: str, values: list[str]) -> None:
    """Create a PostgreSQL ENUM type only if it does not already exist."""
    exists = conn.execute(
        text("SELECT EXISTS (SELECT 1 FROM pg_type WHERE typname = :t)"),
        {"t": type_name},
    ).scalar()
    if not exists:
        val_str = ", ".join(f"'{v}'" for v in values)
        conn.execute(text(f"CREATE TYPE {type_name} AS ENUM ({val_str})"))
