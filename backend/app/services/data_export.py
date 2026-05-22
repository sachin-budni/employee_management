# File: backend/app/services/data_export.py
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.user import UserRepository
from app.repositories.attendance import AttendanceRepository
from app.repositories.task import TaskRepository
from app.repositories.timesheet import TimesheetRepository
from app.repositories.leave import LeaveRepository
from app.repositories.consent import ConsentRepository
from app.repositories.audit_log import AuditLogRepository


class DataExportService:
    def __init__(self, db: AsyncSession):
        self.user_repo = UserRepository(db)
        self.attendance_repo = AttendanceRepository(db)
        self.task_repo = TaskRepository(db)
        self.timesheet_repo = TimesheetRepository(db)
        self.leave_repo = LeaveRepository(db)
        self.consent_repo = ConsentRepository(db)
        self.audit_repo = AuditLogRepository(db)

    async def export_user_data(self, user_id: int) -> dict:
        user = await self.user_repo.get_by_id(user_id)
        attendance = await self.attendance_repo.get_filtered(user_id=user_id, skip=0, limit=10000)
        tasks = await self.task_repo.get_by_assignee(user_id, skip=0, limit=10000)
        timesheets = await self.timesheet_repo.get_by_user(user_id, skip=0, limit=10000)
        leaves = await self.leave_repo.get_by_user(user_id, skip=0, limit=10000)
        consents = await self.consent_repo.get_by_user(user_id)
        audit_logs = await self.audit_repo.get_by_actor(user_id, skip=0, limit=10000)

        return {
            "export_info": {
                "user_id": user_id,
                "export_type": "DSAR - Data Subject Access Request",
                "format": "JSON",
                "note": "This export contains all personal data held by the Enterprise Attendance Tracker system.",
            },
            "personal_data": {
                "employee_id": user.employee_id,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "role": user.role.value,
                "department": user.department,
                "designation": user.designation,
                "phone": user.phone,
                "date_of_joining": str(user.date_of_joining) if user.date_of_joining else None,
                "is_active": user.is_active,
                "account_created": str(user.created_at),
            },
            "attendance_records": [
                {
                    "date": str(a.date),
                    "check_in": str(a.check_in) if a.check_in else None,
                    "check_out": str(a.check_out) if a.check_out else None,
                    "status": a.status.value,
                    "work_hours": float(a.work_hours) if a.work_hours else None,
                    "notes": a.notes,
                }
                for a in attendance
            ],
            "task_assignments": [
                {
                    "id": t.id,
                    "title": t.title,
                    "status": t.status.value,
                    "start_date": str(t.start_date) if t.start_date else None,
                    "end_date": str(t.end_date) if t.end_date else None,
                    "assigned_by": t.assigned_by,
                    "created_at": str(t.created_at),
                }
                for t in tasks
            ],
            "timesheet_entries": [
                {
                    "date": str(ts.date),
                    "hours": float(ts.hours),
                    "description": ts.description,
                    "status": ts.status.value,
                    "task_id": ts.task_id,
                }
                for ts in timesheets
            ],
            "leave_records": [
                {
                    "leave_type": lv.leave_type.value,
                    "start_date": str(lv.start_date),
                    "end_date": str(lv.end_date),
                    "reason": lv.reason,
                    "status": lv.status.value,
                    "admin_remarks": lv.admin_remarks,
                }
                for lv in leaves
            ],
            "consent_preferences": [
                {
                    "type": c.consent_type,
                    "granted": c.is_granted,
                    "granted_at": str(c.granted_at) if c.granted_at else None,
                    "withdrawn_at": str(c.withdrawn_at) if c.withdrawn_at else None,
                }
                for c in consents
            ],
            "activity_log": [
                {
                    "action": al.action.value,
                    "entity_type": al.entity_type,
                    "entity_id": al.entity_id,
                    "timestamp": str(al.timestamp),
                }
                for al in audit_logs
            ],
        }
