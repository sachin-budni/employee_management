"""create enum types

Revision ID: a0001
Revises:
Create Date: 2026-04-15

"""
from typing import Sequence, Union

from alembic import op
from migration_helpers import create_enum_if_not_exists

revision: str = "a0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()

    create_enum_if_not_exists(conn, "user_role", [
        "Admin", "HR", "Manager", "Employee", "Reception",
    ])
    create_enum_if_not_exists(conn, "work_location", [
        "Corporate Office", "Health Center",
    ])
    create_enum_if_not_exists(conn, "attendance_status", [
        "Present", "Absent", "HalfDay", "Late", "OnLeave",
    ])
    create_enum_if_not_exists(conn, "task_status", [
        "Pending", "InProgress", "Completed", "Cancelled",
    ])
    create_enum_if_not_exists(conn, "timesheet_status", [
        "Pending", "Approved", "Rejected",
    ])
    create_enum_if_not_exists(conn, "leave_type", [
        "Normal Leave", "Work From Home",
    ])
    # leave_status removed (leaves no longer require approvals)
    create_enum_if_not_exists(conn, "audit_action", [
        "CREATE", "UPDATE", "DELETE", "STATUS_CHANGE", "LOGIN", "EXPORT",
    ])
    create_enum_if_not_exists(conn, "feedback_category", [
        "Bug", "Feature", "Concern", "Praise", "PrivacyIssue",
    ])
    create_enum_if_not_exists(conn, "feedback_priority", [
        "Low", "Medium", "High", "Critical",
    ])
    create_enum_if_not_exists(conn, "feedback_status", [
        "Open", "InReview", "Resolved", "Closed",
    ])


def downgrade() -> None:
    op.execute("DROP TYPE IF EXISTS feedback_status")
    op.execute("DROP TYPE IF EXISTS feedback_priority")
    op.execute("DROP TYPE IF EXISTS feedback_category")
    op.execute("DROP TYPE IF EXISTS audit_action")
    op.execute("DROP TYPE IF EXISTS leave_status")
    op.execute("DROP TYPE IF EXISTS leave_type")
    op.execute("DROP TYPE IF EXISTS timesheet_status")
    op.execute("DROP TYPE IF EXISTS task_status")
    op.execute("DROP TYPE IF EXISTS attendance_status")
    op.execute("DROP TYPE IF EXISTS work_location")
    op.execute("DROP TYPE IF EXISTS user_role")
