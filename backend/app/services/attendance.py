from __future__ import annotations
from app import now_ist
# File: backend/app/services/attendance.py
from datetime import date, datetime, timezone, timedelta
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.attendance import Attendance, AttendanceStatus
from app.models.leave import LeaveType
from app.repositories.attendance import AttendanceRepository
from app.repositories.leave import LeaveRepository
from app.repositories.office_settings import OfficeSettingsRepository
from app.repositories.holiday import HolidayRepository
from app.repositories.user import UserRepository
from app.models.user import User
from app.schemas.attendance import AttendanceReport, DashboardStatusResponse, LocationHoursEntry, MyAttendanceStatusResponse, AttendanceAnalyticsSummary


class AttendanceService:
    def __init__(self, db: AsyncSession):
        self.repo = AttendanceRepository(db)
        self.user_repo = UserRepository(db)
        self.settings_repo = OfficeSettingsRepository(db)
        self.leave_repo = LeaveRepository(db)
        self.holiday_repo = HolidayRepository(db)

    async def check_in(self, employee_id: str, marked_by: User, notes: str | None = None) -> Attendance:
        user = await self.user_repo.get_by_employee_id(employee_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")

        today = date.today()

        # Block check-in if employee is on leave or WFH today
        active_leave = await self.leave_repo.get_overlapping_leave(user.id, today, today)
        if active_leave:
            if active_leave.leave_type == LeaveType.WorkFromHome:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Cannot check in: {user.first_name} is on Work From Home today ({active_leave.start_date} to {active_leave.end_date})"
                )
            else:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Cannot check in: {user.first_name} is on leave today ({active_leave.leave_type.value}, {active_leave.start_date} to {active_leave.end_date})"
                )

        open_session = await self.repo.get_open_session(user.id, today)
        if open_session:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already checked in, please check out first")

        now = now_ist()

        # If employee already has a completed session today, carry forward the first check-in's status
        first_record = await self.repo.get_first_by_user_and_date(user.id, today)
        if first_record:
            att_status = first_record.status
            combined_notes = notes or None
        else:
            # First check-in of the day: determine late status from office settings
            settings = await self.settings_repo.get()
            deadline = datetime.combine(today, settings.check_in_time)
            grace = deadline + timedelta(minutes=settings.late_threshold_minutes)
            att_status = AttendanceStatus.Late if now > grace else AttendanceStatus.Present

            late_note = f"Late check-in ({now.strftime('%I:%M %p')})" if att_status == AttendanceStatus.Late else None
            combined_notes = " | ".join(filter(None, [notes, late_note])) or None

        # Location is based on the reception/marker's assigned location, not the employee's
        attendance = Attendance(
            user_id=user.id,
            date=today,
            check_in=now,
            status=att_status,
            work_location=marked_by.work_location,
            notes=combined_notes,
            marked_by=marked_by.id,
        )
        return await self.repo.create(attendance)

    async def check_out(self, employee_id: str, marked_by: User, notes: str | None = None) -> Attendance:
        user = await self.user_repo.get_by_employee_id(employee_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")

        today = date.today()
        attendance = await self.repo.get_open_session(user.id, today)
        if not attendance:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No open check-in record for today")

        now = now_ist()
        work_hours = (now - attendance.check_in).total_seconds() / 3600

        # Detect early check-out based on office settings
        settings = await self.settings_repo.get()
        expected_out = datetime.combine(today, settings.check_out_time)
        early_note = f"Early check-out ({now.strftime('%I:%M %p')})" if now < expected_out else None

        note_parts = [attendance.notes or ""]
        if notes:
            note_parts.append(f"Checkout: {notes}")
        if early_note:
            note_parts.append(early_note)
        combined = " | ".join(filter(None, note_parts))

        update_data = {
            "check_out": now,
            "work_hours": round(work_hours, 2),
        }
        if combined:
            update_data["notes"] = combined

        return await self.repo.update(attendance, update_data)

    async def get_filtered(
        self,
        user_id: int | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        attendance_status: AttendanceStatus | None = None,
        department: str | None = None,
        skip: int = 0,
        limit: int = 100,
        manager_id: int | None = None,
    ) -> list[Attendance]:
        return await self.repo.get_filtered(
            user_id=user_id,
            start_date=start_date,
            end_date=end_date,
            status=attendance_status,
            department=department,
            skip=skip,
            limit=limit,
            manager_id=manager_id,
        )

    async def get_my_attendance(self, user_id: int, skip: int = 0, limit: int = 100) -> list[Attendance]:
        return await self.repo.get_filtered(user_id=user_id, skip=skip, limit=limit)

    async def get_dashboard_status(self) -> DashboardStatusResponse:
        today = date.today()
        counts = await self.repo.get_dashboard_counts(today)
        return DashboardStatusResponse(**counts)

    async def get_my_status(self, user_id: int) -> MyAttendanceStatusResponse:
        today = date.today()
        attendance = await self.repo.get_latest_by_user_and_date(user_id, today)

        # Compute location-wise hours for today
        location_hours = await self._compute_location_hours(user_id, today)

        if not attendance or not attendance.check_in:
            return MyAttendanceStatusResponse(status="not-checked-in", location_hours=location_hours)

        if attendance.check_out:
            return MyAttendanceStatusResponse(
                status="checked-out",
                check_in_time=attendance.check_in,
                check_out_time=attendance.check_out,
                work_location=attendance.work_location,
                location_hours=location_hours,
            )

        return MyAttendanceStatusResponse(
            status="checked-in",
            check_in_time=attendance.check_in,
            work_location=attendance.work_location,
            location_hours=location_hours,
        )

    async def _compute_location_hours(self, user_id: int, today: date) -> list[LocationHoursEntry]:
        from app.models.user import WorkLocation

        records = await self.repo.get_all_by_user_and_date(user_id, today)
        now = now_ist()
        # Always include both locations so frontend always shows both cards
        location_map: dict[str, float] = {loc.value: 0.0 for loc in WorkLocation}
        for r in records:
            loc = r.work_location.value if r.work_location else "Unknown"
            if r.work_hours:
                hours = float(r.work_hours)
            elif r.check_in and not r.check_out:
                hours = (now - r.check_in).total_seconds() / 3600
            else:
                hours = 0
            location_map[loc] = location_map.get(loc, 0) + hours
        # Only return known locations (exclude Unknown if 0)
        result = []
        for loc in WorkLocation:
            result.append(LocationHoursEntry(location=loc.value, hours=round(location_map.get(loc.value, 0), 2)))
        if location_map.get("Unknown", 0) > 0:
            result.append(LocationHoursEntry(location="Unknown", hours=round(location_map["Unknown"], 2)))
        return result

    async def export_excel(
        self,
        user_id: int | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        attendance_status: AttendanceStatus | None = None,
        department: str | None = None,
        manager_id: int | None = None,
    ) -> bytes:
        from io import BytesIO
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

        rows = await self.repo.get_for_export(
            user_id=user_id,
            start_date=start_date,
            end_date=end_date,
            status=attendance_status,
            department=department,
            manager_id=manager_id,
        )

        wb = Workbook()
        ws = wb.active
        ws.title = "Attendance"

        header_font = Font(bold=True, color="FFFFFF", size=11)
        header_fill = PatternFill(start_color="4F46E5", end_color="4F46E5", fill_type="solid")
        center = Alignment(horizontal="center", vertical="center")
        thin = Border(
            left=Side(style="thin", color="E2E8F0"),
            right=Side(style="thin", color="E2E8F0"),
            top=Side(style="thin", color="E2E8F0"),
            bottom=Side(style="thin", color="E2E8F0"),
        )
        alt_fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")
        status_fills = {
            "Present": PatternFill(start_color="D1FAE5", end_color="D1FAE5", fill_type="solid"),
            "Late": PatternFill(start_color="FEF3C7", end_color="FEF3C7", fill_type="solid"),
            "HalfDay": PatternFill(start_color="FED7AA", end_color="FED7AA", fill_type="solid"),
            "OnLeave": PatternFill(start_color="E0E7FF", end_color="E0E7FF", fill_type="solid"),
            "Absent": PatternFill(start_color="FFE4E6", end_color="FFE4E6", fill_type="solid"),
        }

        headers = ["Employee ID", "Name", "Department", "Location", "Date", "Check In", "Check Out", "Status", "Work Hours", "Notes"]
        col_widths = [14, 24, 18, 18, 14, 12, 12, 12, 14, 30]
        ws.append(headers)
        for col, (_, width) in enumerate(zip(headers, col_widths), start=1):
            cell = ws.cell(row=1, column=col)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = center
            cell.border = thin
            ws.column_dimensions[cell.column_letter].width = width
        ws.row_dimensions[1].height = 20

        def fmt_time(dt):
            if not dt:
                return ""
            return dt.astimezone().strftime("%I:%M %p")

        def fmt_duration(hours):
            if not hours:
                return ""
            h = int(hours)
            m = int((hours - h) * 60)
            return f"{h:02d}h {m:02d}m"

        for row_idx, row in enumerate(rows, start=2):
            att, user = row
            status_str = att.status.value
            data = [
                user.employee_id,
                f"{user.first_name} {user.last_name}",
                user.department or "",
                att.work_location.value if att.work_location else "",
                att.date.strftime("%Y-%m-%d"),
                fmt_time(att.check_in),
                fmt_time(att.check_out),
                status_str,
                fmt_duration(att.work_hours),
                att.notes or "",
            ]
            ws.append(data)
            row_fill = alt_fill if row_idx % 2 == 0 else None
            for col in range(1, len(headers) + 1):
                cell = ws.cell(row=row_idx, column=col)
                cell.border = thin
                cell.alignment = Alignment(vertical="center")
                if col == 8:
                    cell.fill = status_fills.get(status_str, PatternFill())
                elif row_fill:
                    cell.fill = row_fill

        ws.freeze_panes = "A2"
        buf = BytesIO()
        wb.save(buf)
        buf.seek(0)
        return buf.read()

    async def get_report(self, report_date: date) -> AttendanceReport:
        data = await self.repo.get_report(report_date)
        settings = await self.settings_repo.get()
        daily_hours = (settings.check_out_time.hour + settings.check_out_time.minute/60) - \
                      (settings.check_in_time.hour + settings.check_in_time.minute/60)
        
        is_holiday = await self.holiday_repo.get_by_date(report_date) is not None
        is_weekend = report_date.weekday() >= 5

        if is_holiday or is_weekend:
            data["leave_hours"] = 0.0
            expected_working_hours = 0.0
            data["leakage_hours"] = 0.0
        else:
            data["leave_hours"] = (data["on_leave"] + 0.5 * data["half_day"]) * daily_hours
            expected_working_hours = (data["total_employees"] - data["on_leave"]) * daily_hours
            data["leakage_hours"] = max(0, expected_working_hours - data["total_hours"])
        return AttendanceReport(**data)

    async def get_report_range(self, start_date: date, end_date: date, manager_id: int | None = None) -> list[AttendanceReport]:
        rows = await self.repo.get_report_range(start_date, end_date, manager_id=manager_id)
        settings = await self.settings_repo.get()
        daily_hours = (settings.check_out_time.hour + settings.check_out_time.minute/60) - \
                      (settings.check_in_time.hour + settings.check_in_time.minute/60)
        
        holidays = await self.holiday_repo.get_range(start_date, end_date)
        holiday_dates = {h.date for h in holidays}

        for row in rows:
            report_date = row["date"]
            is_holiday = report_date in holiday_dates
            is_weekend = report_date.weekday() >= 5

            if is_holiday or is_weekend:
                row["leave_hours"] = 0.0
                expected_working_hours = 0.0
                row["leakage_hours"] = 0.0
            else:
                row["leave_hours"] = (row["on_leave"] + 0.5 * row["half_day"]) * daily_hours
                expected_working_hours = (row["total_employees"] - row["on_leave"]) * daily_hours
                row["leakage_hours"] = max(0, expected_working_hours - row["total_hours"])
            
        return [AttendanceReport(**row) for row in rows]

    async def get_analytics_summary(self, start_date: date, end_date: date, user_id: int | None = None, manager_id: int | None = None) -> AttendanceAnalyticsSummary:
        data = await self.repo.get_analytics_summary(start_date, end_date, user_id, manager_id)
        settings = await self.settings_repo.get()
        
        # Calculate working days (excluding weekends and holidays)
        working_days = 0
        current = start_date
        holidays = await self.holiday_repo.get_range(start_date, end_date)
        holiday_dates = {h.date for h in holidays}

        while current <= end_date:
            if current.weekday() < 5 and current not in holiday_dates:
                working_days += 1
            current += timedelta(days=1)
            
        daily_hours = (settings.check_out_time.hour + settings.check_out_time.minute/60) - \
                      (settings.check_in_time.hour + settings.check_in_time.minute/60)
        
        expected_total = data["total_employees"] * working_days * daily_hours
        
        # WFH hours = wfh_days * daily_hours (from office settings)
        wfh_hours = data["wfh_count"] * daily_hours
        
        # Leave hours = leave_days * daily_hours
        leave_hours = (data["on_leave_count"] + 0.5 * data["half_day_count"]) * daily_hours
        
        # Office hours = actual attendance hours (check-in/check-out records)
        office_hours = data["total_hours"]
        
        # Leakage = expected - leave - wfh - actual office hours
        leakage = max(0, expected_total - leave_hours - wfh_hours - office_hours)
        
        return AttendanceAnalyticsSummary(
            wfh_hours=wfh_hours,
            wfh_count=data["wfh_count"],
            leave_hours=leave_hours,
            leave_count=data["on_leave_count"],
            leakage_hours=leakage,
            expected_hours=expected_total,
            actual_hours=office_hours,
            office_hours_per_day=daily_hours,
            period_start=start_date,
            period_end=end_date,
        )
