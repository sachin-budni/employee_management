// File: frontend/src/app/core/models/attendance.model.ts
export type AttendanceStatus = 'Present' | 'Absent' | 'HalfDay' | 'Late' | 'OnLeave';

export type WorkLocation = 'Corporate Office' | 'Health Center' | 'Work From Home';

export interface Attendance {
  id: number;
  user_id: number;
  date: string;
  check_in: string | null;
  check_out: string | null;
  status: AttendanceStatus;
  work_location: WorkLocation | null;
  work_hours: number | null;
  notes: string | null;
  marked_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceReport {
  total_employees: number;
  present: number;
  absent: number;
  half_day: number;
  late: number;
  on_leave: number;
  date: string;
  wfh_hours?: number;
  leave_hours?: number;
  total_hours?: number;
  leakage_hours?: number;
}

export interface CheckInRequest {
  employee_id: string;
  notes?: string;
}

export interface LocationHours {
  location: string;
  hours: number;
}

export interface MyAttendanceStatus {
  status: 'checked-in' | 'checked-out' | 'not-checked-in';
  check_in_time: string | null;
  check_out_time: string | null;
  work_location?: WorkLocation | null;
  location_hours?: LocationHours[];
}

export interface AttendanceAnalyticsSummary {
  wfh_hours: number;
  wfh_count: number;
  leave_hours: number;
  leave_count: number;
  leakage_hours: number;
  expected_hours: number;
  actual_hours: number;
  office_hours_per_day: number;
  period_start: string;
  period_end: string;
}
