# File: backend/app/services/governance.py
from datetime import date, timedelta
from sqlalchemy import select, func, and_, case
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import User
from app.models.leave import Leave
from app.models.attendance import Attendance, AttendanceStatus
from app.models.task import Task, TaskStatus
from app.schemas.governance import (
    LeaveFairnessEntry, LeaveFairnessReport,
    ManagerApprovalEntry, ManagerApprovalReport,
    AttendanceConsistencyEntry, AttendanceConsistencyReport,
    TaskDistributionEntry, TaskDistributionReport,
    OvertimeEntry, OvertimeReport,
)


class GovernanceService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_leave_fairness(self) -> LeaveFairnessReport:
        query = (
            select(
                User.department,
                func.count(Leave.id).label("total"),
                func.count(Leave.id).label("approved"),
                func.count(case((False, 1))).label("rejected"),
                func.count(case((False, 1))).label("pending"),
            )
            .join(User, Leave.user_id == User.id)
            .group_by(User.department)
        )
        result = await self.db.execute(query)
        rows = result.all()

        entries = []
        total_approved = 0
        total_requests = 0
        for row in rows:
            dept, total, approved, rejected, pending = row
            rate = (approved / total * 100) if total > 0 else 0.0
            entries.append(LeaveFairnessEntry(
                department=dept or "Unassigned",
                total_requests=total,
                approved=approved,
                rejected=rejected,
                pending=pending,
                approval_rate=round(rate, 2),
            ))
            total_approved += approved
            total_requests += total

        org_rate = (total_approved / total_requests * 100) if total_requests > 0 else 0.0
        return LeaveFairnessReport(by_department=entries, org_average_approval_rate=round(org_rate, 2))

    async def get_manager_approval_rates(self) -> ManagerApprovalReport:
        query = (
            select(
                func.null().label("approved_by"),
                func.count(Leave.id).label("total"),
                func.count(Leave.id).label("approved"),
                func.count(case((False, 1))).label("rejected"),
            )
            .where(False)
            .group_by(func.null())
        )
        result = await self.db.execute(query)
        rows = result.all()

        entries = []
        total_approved = 0
        total_decisions = 0
        for row in rows:
            manager_id, total, approved, rejected = row
            mgr = await self.db.execute(select(User).where(User.id == manager_id))
            manager = mgr.scalar_one_or_none()
            name = f"{manager.first_name} {manager.last_name}" if manager else "Unknown"
            rate = (approved / total * 100) if total > 0 else 0.0
            entries.append(ManagerApprovalEntry(
                manager_id=manager_id,
                manager_name=name,
                total_decisions=total,
                approved=approved,
                rejected=rejected,
                approval_rate=round(rate, 2),
            ))
            total_approved += approved
            total_decisions += total

        org_rate = (total_approved / total_decisions * 100) if total_decisions > 0 else 0.0
        return ManagerApprovalReport(managers=entries, org_average_approval_rate=round(org_rate, 2))

    async def get_attendance_consistency(self) -> AttendanceConsistencyReport:
        query = (
            select(
                Attendance.marked_by,
                func.count(Attendance.id).label("total"),
                func.count(case((Attendance.status == AttendanceStatus.Present, 1))).label("present"),
                func.count(case((Attendance.status == AttendanceStatus.Late, 1))).label("late"),
                func.count(case((Attendance.status == AttendanceStatus.Absent, 1))).label("absent"),
            )
            .where(Attendance.marked_by.isnot(None))
            .group_by(Attendance.marked_by)
        )
        result = await self.db.execute(query)
        rows = result.all()

        entries = []
        for row in rows:
            reception_id, total, present, late, absent = row
            usr = await self.db.execute(select(User).where(User.id == reception_id))
            user = usr.scalar_one_or_none()
            name = f"{user.first_name} {user.last_name}" if user else "Unknown"
            late_rate = (late / total * 100) if total > 0 else 0.0
            entries.append(AttendanceConsistencyEntry(
                reception_user_id=reception_id,
                reception_name=name,
                total_markings=total,
                present_count=present,
                late_count=late,
                absent_count=absent,
                late_rate=round(late_rate, 2),
            ))

        return AttendanceConsistencyReport(reception_staff=entries)

    async def get_task_distribution(self) -> TaskDistributionReport:
        today = date.today()
        query = (
            select(
                Task.assigned_to,
                func.count(Task.id).label("total"),
                func.count(case((Task.status == TaskStatus.Pending, 1))).label("pending"),
                func.count(case((Task.status == TaskStatus.InProgress, 1))).label("in_progress"),
                func.count(case((Task.status == TaskStatus.Completed, 1))).label("completed"),
                func.count(case((and_(Task.due_date < today, Task.status != TaskStatus.Completed), 1))).label("overdue"),
            )
            .group_by(Task.assigned_to)
        )
        result = await self.db.execute(query)
        rows = result.all()

        entries = []
        total_tasks_all = 0
        for row in rows:
            user_id, total, pending, in_progress, completed, overdue = row
            usr = await self.db.execute(select(User).where(User.id == user_id))
            user = usr.scalar_one_or_none()
            name = f"{user.first_name} {user.last_name}" if user else "Unknown"
            dept = user.department if user else None
            entries.append(TaskDistributionEntry(
                user_id=user_id,
                user_name=name,
                department=dept,
                total_tasks=total,
                pending=pending,
                in_progress=in_progress,
                completed=completed,
                overdue=overdue,
            ))
            total_tasks_all += total

        avg = (total_tasks_all / len(entries)) if entries else 0.0
        return TaskDistributionReport(distribution=entries, avg_tasks_per_employee=round(avg, 2))

    async def get_overtime_report(
        self,
        period_start: date | None = None,
        period_end: date | None = None,
        threshold_hours: float = 9.0,
    ) -> OvertimeReport:
        if period_end is None:
            period_end = date.today()
        if period_start is None:
            period_start = period_end - timedelta(days=30)

        query = (
            select(
                Attendance.user_id,
                func.count(case((Attendance.work_hours > threshold_hours, 1))).label("overtime_days"),
                func.avg(Attendance.work_hours).label("avg_hours"),
                func.max(Attendance.work_hours).label("max_hours"),
            )
            .where(
                and_(
                    Attendance.date >= period_start,
                    Attendance.date <= period_end,
                    Attendance.work_hours.isnot(None),
                )
            )
            .group_by(Attendance.user_id)
            .having(func.count(case((Attendance.work_hours > threshold_hours, 1))) > 0)
        )
        result = await self.db.execute(query)
        rows = result.all()

        entries = []
        for row in rows:
            user_id, overtime_days, avg_hours, max_hours = row
            usr = await self.db.execute(select(User).where(User.id == user_id))
            user = usr.scalar_one_or_none()
            name = f"{user.first_name} {user.last_name}" if user else "Unknown"
            dept = user.department if user else None
            entries.append(OvertimeEntry(
                user_id=user_id,
                user_name=name,
                department=dept,
                overtime_days=overtime_days,
                avg_work_hours=round(float(avg_hours), 2) if avg_hours else 0.0,
                max_work_hours=round(float(max_hours), 2) if max_hours else 0.0,
            ))

        return OvertimeReport(
            employees=entries,
            threshold_hours=threshold_hours,
            period_start=period_start,
            period_end=period_end,
        )
