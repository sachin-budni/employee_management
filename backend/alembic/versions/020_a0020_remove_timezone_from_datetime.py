"""remove timezone from all datetime columns

Revision ID: a0020
Revises: a0019
Create Date: 2026-05-13

"""

from typing import Sequence, Union

from alembic import op

revision: str = "a0020"
down_revision: Union[str, None] = "a0019"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# All (table, column) pairs that need TIMESTAMPTZ -> TIMESTAMP conversion
COLUMNS = [
    # attendance
    ("attendance", "check_in"),
    ("attendance", "check_out"),
    ("attendance", "created_at"),
    ("attendance", "updated_at"),
    # audit_logs
    ("audit_logs", "timestamp"),
    # user_consents
    ("user_consents", "granted_at"),
    ("user_consents", "withdrawn_at"),
    ("user_consents", "created_at"),
    ("user_consents", "updated_at"),
    # feedbacks
    ("feedbacks", "resolved_at"),
    ("feedbacks", "created_at"),
    ("feedbacks", "updated_at"),
    # holidays
    ("holidays", "created_at"),
    ("holidays", "updated_at"),
    # leaves
    ("leaves", "created_at"),
    ("leaves", "updated_at"),
    # office_settings
    ("office_settings", "created_at"),
    ("office_settings", "updated_at"),
    # projects
    ("projects", "created_at"),
    # tasks
    ("tasks", "completed_at"),
    ("tasks", "created_at"),
    ("tasks", "updated_at"),
    # timesheets
    ("timesheets", "approved_at"),
    ("timesheets", "created_at"),
    ("timesheets", "updated_at"),
    # users
    ("users", "created_at"),
    ("users", "updated_at"),
]


def upgrade() -> None:
    for table, column in COLUMNS:
        op.execute(
            f'ALTER TABLE "{table}" '
            f'ALTER COLUMN "{column}" TYPE TIMESTAMP WITHOUT TIME ZONE '
            f'USING "{column}" AT TIME ZONE \'UTC\''
        )


def downgrade() -> None:
    for table, column in COLUMNS:
        op.execute(
            f'ALTER TABLE "{table}" '
            f'ALTER COLUMN "{column}" TYPE TIMESTAMP WITH TIME ZONE '
            f'USING "{column}" AT TIME ZONE \'UTC\''
        )
