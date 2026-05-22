import type { AttendanceStatus, WorkLocation } from './attendance.model';
import type { TimesheetStatus } from './timesheet.model';

export interface ReportQuery {
  start_date?: string;
  end_date?: string;
  user_id?: number;
  user_ids?: number[];
  status?: string | string[];
  department?: string;
  search?: string;
  check_in?: string;
  check_out?: string;
  location?: string;
  project_ids?: number[];
  task_ids?: number[];
  activities?: string[];
  skip?: number;
  limit?: number;
}

export interface AttendanceReportRow {
  id: number;
  user_id: number;
  employee_id: string;
  employee_name: string;
  department: string | null;
  designation: string | null;
  date: string;
  check_in: string | null;
  check_out: string | null;
  work_location: WorkLocation | null;
  status: AttendanceStatus;
  work_hours: number;
  notes: string | null;
}

export interface PaginatedAttendanceReportResponse {
  total: number;
  total_hours: number;
  items: AttendanceReportRow[];
}

export interface TimesheetReportRow {
  id: number;
  user_id: number;
  employee_id: string;
  employee_name: string;
  department: string | null;
  designation: string | null;
  date: string;
  project_id: number | null;
  project_name: string | null;
  task_id: number | null;
  task_name: string | null;
  activity: string | null;
  description: string | null;
  hours: number;
  status: TimesheetStatus;
  approved_by: number | null;
  approved_by_name: string | null;
  approved_at: string | null;
}

export interface PaginatedTimesheetReportResponse {
  total: number;
  total_hours: number;
  items: TimesheetReportRow[];
}

export interface ReportEmployeeOption {
  id: number;
  employee_id: string;
  employee_name: string;
  email: string;
  department: string | null;
  designation: string | null;
}
