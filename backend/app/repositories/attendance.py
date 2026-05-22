# File: backend/app/repositories/attendance.py
from app.models.user import UserRole
from datetime import date, timedelta
from sqlalchemy import select, func, and_, case, or_
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.attendance import Attendance, AttendanceStatus
from app.models.leave import Leave, LeaveType
from app.models.user import User


class AttendanceRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, attendance_id: int) -> Attendance | None:
        result = await self.db.execute(select(Attendance).where(Attendance.id == attendance_id))
        return result.scalar_one_or_none()

    async def get_latest_by_user_and_date(self, user_id: int, record_date: date) -> Attendance | None:
        result = await self.db.execute(
            select(Attendance).where(
                and_(Attendance.user_id == user_id, Attendance.date == record_date)
            ).order_by(Attendance.id.desc()).limit(1)
        )
        return result.scalar_one_or_none()

    async def get_first_by_user_and_date(self, user_id: int, record_date: date) -> Attendance | None:
        result = await self.db.execute(
            select(Attendance).where(
                and_(Attendance.user_id == user_id, Attendance.date == record_date)
            ).order_by(Attendance.id.asc()).limit(1)
        )
        return result.scalar_one_or_none()

    async def get_open_session(self, user_id: int, record_date: date) -> Attendance | None:
        result = await self.db.execute(
            select(Attendance).where(
                and_(
                    Attendance.user_id == user_id,
                    Attendance.date == record_date,
                    Attendance.check_in.isnot(None),
                    Attendance.check_out.is_(None),
                )
            ).order_by(Attendance.id.desc()).limit(1)
        )
        return result.scalar_one_or_none()

    async def get_checked_in_dates_in_range(self, user_id: int, start_date: date, end_date: date) -> list[date]:
        """Return distinct dates within [start_date, end_date] where the user has a check-in record."""
        result = await self.db.execute(
            select(func.distinct(Attendance.date)).where(
                and_(
                    Attendance.user_id == user_id,
                    Attendance.date >= start_date,
                    Attendance.date <= end_date,
                    Attendance.check_in.isnot(None),
                )
            ).order_by(Attendance.date)
        )
        return [row[0] for row in result.all()]

    async def get_all_by_user_and_date(self, user_id: int, record_date: date) -> list[Attendance]:
        result = await self.db.execute(
            select(Attendance).where(
                and_(Attendance.user_id == user_id, Attendance.date == record_date)
            ).order_by(Attendance.id.asc())
        )
        return list(result.scalars().all())

    async def get_filtered(
        self,
        user_id: int | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        status: AttendanceStatus | None = None,
        department: str | None = None,
        skip: int = 0,
        limit: int = 100,
        manager_id: int | None = None,
    ) -> list[Attendance]:
        query = select(Attendance).join(User, Attendance.user_id == User.id)
        if user_id is not None:
            query = query.where(Attendance.user_id == user_id)
        if manager_id is not None:
            query = query.where(or_(User.manager_id == manager_id, Attendance.user_id == manager_id))
        if start_date is not None:
            query = query.where(Attendance.date >= start_date)
        if end_date is not None:
            query = query.where(Attendance.date <= end_date)
        if status is not None:
            query = query.where(Attendance.status == status)
        if department is not None:
            query = query.where(User.department == department)
        query = query.order_by(Attendance.date.desc(), Attendance.id.desc()).offset(skip).limit(limit)
        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def get_report(self, report_date: date) -> dict:
        total = await self.db.execute(
            select(func.count(User.id)).where(User.is_active == True)
        )
        total_count = total.scalar_one()

        # Get latest record per user for the day
        latest_per_user = (
            select(
                Attendance.user_id,
                func.max(Attendance.id).label("max_id"),
            )
            .where(Attendance.date == report_date)
            .group_by(Attendance.user_id)
            .subquery()
        )

        status_counts = await self.db.execute(
            select(Attendance.status, func.count(Attendance.id))
            .join(latest_per_user, Attendance.id == latest_per_user.c.max_id)
            .group_by(Attendance.status)
        )
        counts = {row[0]: row[1] for row in status_counts.all()}

        # Get total hours
        total_hours_res = await self.db.execute(
            select(func.sum(Attendance.work_hours))
            .where(Attendance.date == report_date)
        )
        total_hours = total_hours_res.scalar() or 0.0

        # Get WFH hours (Attendance records where user has active WFH leave)
        wfh_hours_res = await self.db.execute(
            select(func.sum(Attendance.work_hours))
            .join(Leave, and_(
                Attendance.user_id == Leave.user_id,
                Attendance.date >= Leave.start_date,
                Attendance.date <= Leave.end_date,
                Leave.leave_type == LeaveType.WorkFromHome
            ))
            .where(Attendance.date == report_date)
        )
        wfh_hours = wfh_hours_res.scalar() or 0.0

        # Get OnLeave count (Users with active Normal Leave today)
        leave_res = await self.db.execute(
            select(func.count(User.id))
            .join(Leave, and_(
                User.id == Leave.user_id,
                Leave.start_date <= report_date,
                Leave.end_date >= report_date,
                Leave.leave_type == LeaveType.NormalLeave
            ))
            .where(User.is_active == True)
        )
        on_leave_count = leave_res.scalar() or 0


        return {
            "total_employees": total_count,
            "present": counts.get(AttendanceStatus.Present, 0) + counts.get(AttendanceStatus.Late, 0),
            "absent": total_count - sum(counts.values()),
            "half_day": counts.get(AttendanceStatus.HalfDay, 0),
            "late": counts.get(AttendanceStatus.Late, 0),
            "on_leave": int(on_leave_count),
            "date": report_date,
            "wfh_hours": float(wfh_hours),
            "total_hours": float(total_hours),
        }

    async def get_analytics_summary(self, start_date: date, end_date: date, user_id: int | None = None, manager_id: int | None = None) -> dict:
        # 1. Get total employees
        total_query = select(func.count(User.id)).where(User.is_active == True, User.role != UserRole.Reception, User.role != UserRole.Admin)
        if user_id:
            total_query = total_query.where(User.id == user_id)
        if manager_id:
            total_query = total_query.where(or_(User.manager_id == manager_id, User.id == manager_id))
            
        total_res = await self.db.execute(total_query)
        total_employees = total_res.scalar_one()

        # 2. Get work hours (Total)
        work_query = select(func.sum(Attendance.work_hours)).where(Attendance.date.between(start_date, end_date))
        if user_id:
            work_query = work_query.where(Attendance.user_id == user_id)
        if manager_id:
            work_query = work_query.join(User, Attendance.user_id == User.id).where(User.manager_id == manager_id)

        total_hours_res = await self.db.execute(work_query)
        total_hours = float(total_hours_res.scalar() or 0)

        # 3. Get WFH days (from leaves table, same as Normal Leave)
        wfh_days_query = select(
            func.sum(
                func.least(Leave.end_date, end_date) - 
                func.greatest(Leave.start_date, start_date) + 1
            )
        ).where(
            Leave.leave_type == LeaveType.WorkFromHome,
            Leave.start_date <= end_date,
            Leave.end_date >= start_date,
        )
        if user_id:
            wfh_days_query = wfh_days_query.where(Leave.user_id == user_id)
        if manager_id:
            wfh_days_query = wfh_days_query.join(User, Leave.user_id == User.id).where(User.manager_id == manager_id)

        wfh_days_res = await self.db.execute(wfh_days_query)
        wfh_count = int(wfh_days_res.scalar() or 0)


        # 4. Get Normal Leave days (from leaves table)
        leave_query = select(
            func.sum(
                func.least(Leave.end_date, end_date) - 
                func.greatest(Leave.start_date, start_date) + 1
            )
        ).where(
            Leave.leave_type == LeaveType.NormalLeave,
            Leave.start_date <= end_date,
            Leave.end_date >= start_date,
        )
        if user_id:
            leave_query = leave_query.where(Leave.user_id == user_id)
        if manager_id:
            leave_query = leave_query.join(User, Leave.user_id == User.id).where(User.manager_id == manager_id)

        person_days_res = await self.db.execute(leave_query)
        on_leave_count = int(person_days_res.scalar() or 0)

        # 5. Get HalfDay counts for the period
        latest_per_user_query = (
            select(
                Attendance.user_id,
                Attendance.date,
                func.max(Attendance.id).label("max_id"),
            )
            .where(Attendance.date.between(start_date, end_date))
        )
        if user_id:
            latest_per_user_query = latest_per_user_query.where(Attendance.user_id == user_id)
        if manager_id:
            latest_per_user_query = latest_per_user_query.join(User, Attendance.user_id == User.id).where(User.manager_id == manager_id)
                
        latest_per_user = latest_per_user_query.group_by(Attendance.user_id, Attendance.date).subquery()

        status_counts = await self.db.execute(
            select(Attendance.status, func.count(Attendance.id))
            .join(latest_per_user, Attendance.id == latest_per_user.c.max_id)
            .group_by(Attendance.status)
        )
        counts = {row[0]: row[1] for row in status_counts.all()}

        return {
            "total_employees": total_employees,
            "total_hours": total_hours,
            "wfh_count": wfh_count,
            "on_leave_count": on_leave_count,
            "half_day_count": counts.get(AttendanceStatus.HalfDay, 0),
        }

    async def get_report_range(self, start_date: date, end_date: date, manager_id: int | None = None) -> list[dict]:
        # Total employees (scoped by manager if needed)
        total_query = select(func.count(User.id)).where(User.is_active == True, User.role != UserRole.Reception, User.role != UserRole.Admin)
        if manager_id:
            total_query = total_query.where(User.manager_id == manager_id)
        total_result = await self.db.execute(total_query)
        total_count = total_result.scalar_one()

        latest_per_user_query = (
            select(
                Attendance.user_id,
                Attendance.date,
                func.max(Attendance.id).label("max_id"),
            )
            .where(Attendance.date.between(start_date, end_date))
        )
        if manager_id:
            latest_per_user_query = latest_per_user_query.join(User, Attendance.user_id == User.id).where(User.manager_id == manager_id)
        latest_per_user = latest_per_user_query.group_by(Attendance.user_id, Attendance.date).subquery()

        status_counts_result = await self.db.execute(
            select(Attendance.date, Attendance.status, func.count(Attendance.id))
            .join(latest_per_user, Attendance.id == latest_per_user.c.max_id)
            .group_by(Attendance.date, Attendance.status)
        )

        per_day: dict[date, dict[AttendanceStatus, int]] = {}
        for day, status, count in status_counts_result.all():
            per_day.setdefault(day, {})[status] = count

        # Get total hours per day
        total_hours_query = (
            select(Attendance.date, func.sum(Attendance.work_hours))
            .where(Attendance.date.between(start_date, end_date))
        )
        if manager_id:
            total_hours_query = total_hours_query.join(User, Attendance.user_id == User.id).where(User.manager_id == manager_id)
        total_hours_query = total_hours_query.group_by(Attendance.date)
        total_hours_range = await self.db.execute(total_hours_query)
        total_per_day = {day: float(h or 0) for day, h in total_hours_range.all()}

        # Get WFH days from leaves table
        wfh_query = (
            select(Leave.user_id, Leave.start_date, Leave.end_date)
            .where(and_(
                Leave.leave_type == LeaveType.WorkFromHome,
                Leave.start_date <= end_date,
                Leave.end_date >= start_date
            ))
        )
        if manager_id:
            wfh_query = wfh_query.join(User, Leave.user_id == User.id).where(User.manager_id == manager_id)
        wfh_range = await self.db.execute(wfh_query)
        wfh_list = list(wfh_range.all())

        # Get Normal Leave counts per day
        leaves_query = (
            select(Leave.user_id, Leave.start_date, Leave.end_date)
            .where(and_(
                Leave.leave_type == LeaveType.NormalLeave,
                Leave.start_date <= end_date,
                Leave.end_date >= start_date
            ))
        )
        if manager_id:
            leaves_query = leaves_query.join(User, Leave.user_id == User.id).where(User.manager_id == manager_id)
        leaves_range = await self.db.execute(leaves_query)
        leaves_list = list(leaves_range.all())

        reports: list[dict] = []
        current = start_date
        while current <= end_date:
            counts = per_day.get(current, {})
            day_on_leave = sum(1 for l in leaves_list if l.start_date <= current <= l.end_date)
            day_wfh = sum(1 for w in wfh_list if w.start_date <= current <= w.end_date)
            
            reports.append({
                "total_employees": total_count,
                "present": counts.get(AttendanceStatus.Present, 0) + counts.get(AttendanceStatus.Late, 0),
                "absent": max(0, total_count - sum(counts.values()) - day_on_leave - day_wfh),
                "half_day": counts.get(AttendanceStatus.HalfDay, 0),
                "late": counts.get(AttendanceStatus.Late, 0),
                "on_leave": day_on_leave,
                "date": current,
                "wfh_hours": day_wfh,
                "total_hours": total_per_day.get(current, 0.0),
            })
            current += timedelta(days=1)

        reports.reverse()
        return reports

    async def get_dashboard_counts(self, report_date: date) -> dict:
        total = await self.db.execute(
            select(func.count(User.id)).where(User.is_active == True)
        )
        total_count = total.scalar_one()

        # Users with an open session (checked in, not yet checked out)
        checked_in_count = await self.db.execute(
            select(func.count(func.distinct(Attendance.user_id)))
            .where(and_(
                Attendance.date == report_date,
                Attendance.check_in.isnot(None),
                Attendance.check_out.is_(None),
            ))
        )
        checked_in = checked_in_count.scalar_one()

        # Users who have at least one completed session today but no open session
        users_with_records = await self.db.execute(
            select(func.count(func.distinct(Attendance.user_id)))
            .where(and_(Attendance.date == report_date, Attendance.check_in.isnot(None)))
        )
        total_with_records = users_with_records.scalar_one()
        checked_out = total_with_records - checked_in

        return {
            "not_checked_in": total_count - total_with_records,
            "checked_in": checked_in,
            "checked_out": checked_out,
        }

    async def get_for_export(
        self,
        user_id: int | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        status: AttendanceStatus | None = None,
        department: str | None = None,
        manager_id: int | None = None,
    ) -> list[tuple]:
        query = (
            select(Attendance, User)
            .join(User, Attendance.user_id == User.id)
        )
        if user_id is not None:
            query = query.where(Attendance.user_id == user_id)
        if manager_id is not None:
            query = query.where(or_(User.manager_id == manager_id, Attendance.user_id == manager_id))
        if start_date is not None:
            query = query.where(Attendance.date >= start_date)
        if end_date is not None:
            query = query.where(Attendance.date <= end_date)
        if status is not None:
            query = query.where(Attendance.status == status)
        if department is not None:
            query = query.where(User.department == department)
        query = query.order_by(Attendance.date.desc(), Attendance.id.desc())
        result = await self.db.execute(query)
        return result.all()

    async def create(self, attendance: Attendance) -> Attendance:
        self.db.add(attendance)
        await self.db.flush()
        await self.db.refresh(attendance)
        return attendance

    async def update(self, attendance: Attendance, data: dict) -> Attendance:
        for key, value in data.items():
            if value is not None:
                setattr(attendance, key, value)
        await self.db.flush()
        await self.db.refresh(attendance)
        return attendance
        await self.db.refresh(attendance)
        return attendance
