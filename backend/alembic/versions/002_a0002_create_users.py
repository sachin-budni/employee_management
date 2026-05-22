"""create users table

Revision ID: a0002
Revises: a0001
Create Date: 2026-04-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ENUM
from migration_helpers import backup_table, drop_table, restore_table, table_exists, add_column_if_not_exists

revision: str = "a0002"
down_revision: Union[str, None] = "a0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE = "users"
COLUMNS = [
    "id", "employee_id", "email", "password_hash",
    "first_name", "last_name", "role", "department", "designation",
    "phone", "work_location", "avatar_url", "is_active", "must_reset_password",
    "date_of_birth", "date_of_joining", "created_at", "updated_at",
]


def upgrade() -> None:
    conn = op.get_bind()

    if table_exists(conn, TABLE):
        # Table already exists — only add missing columns (safe ALTER)
        add_column_if_not_exists(conn, TABLE, "work_location", "work_location NULL")
        return

    # Fresh creation — table does not exist yet
    op.create_table(
        TABLE,
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("employee_id", sa.String(20), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("first_name", sa.String(100), nullable=False),
        sa.Column("last_name", sa.String(100), nullable=False),
        sa.Column("role", ENUM("Admin", "HR", "Manager", "Employee", "Reception",
                               name="user_role", create_type=False), nullable=False),
        sa.Column("department", sa.String(100), nullable=True),
        sa.Column("designation", sa.String(100), nullable=True),
        sa.Column("phone", sa.String(20), nullable=True),
        sa.Column("work_location", ENUM("Corporate Office", "Health Center",
                                         name="work_location", create_type=False), nullable=True),
        sa.Column("avatar_url", sa.String(500), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("must_reset_password", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("date_of_birth", sa.Date(), nullable=True),
        sa.Column("date_of_joining", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("employee_id"),
        sa.UniqueConstraint("email"),
    )
    op.create_index("ix_users_employee_id", TABLE, ["employee_id"])

    # Seed default admin on first-time creation
    op.execute(
        "INSERT INTO users "
        "(employee_id, email, password_hash, first_name, last_name, role, "
        " department, designation, date_of_joining) "
        "VALUES ("
        "  'EMP001', 'admin@tatamd.com', "
        "  '$2b$12$7seaQhceYVJYdi1gaQLaveTJ84zRqptbnR8jWzIKLJzCWiDgm0lJW', "
        "  'System', 'Admin', 'Admin', 'IT', 'System Administrator', '2022-01-01'"
        ")"
    )


def downgrade() -> None:
    op.drop_index("ix_users_employee_id", table_name=TABLE)
    op.drop_table(TABLE)
