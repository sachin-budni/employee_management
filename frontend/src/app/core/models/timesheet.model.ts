// File: frontend/src/app/core/models/timesheet.model.ts
export type TimesheetStatus = 'Pending' | 'Approved' | 'Rejected';

export interface Timesheet {
  id: number;
  user_id: number;
  task_id: number | null;
  project_id?: number | null;
  task_name?: string | null;
  project_name?: string | null;
  date: string;
  hours: number;
  activity: string | null;
  description: string | null;
  status: TimesheetStatus;
  approved_by: number | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TimesheetCreate {
  task_id?: number;
  date: string;
  hours: number;
  activity?: string;
  description?: string;
}

export interface WeeklyTimesheetEntry {
  task_id: number;
  date: string;
  hours: number;
  activity: string;
  description?: string | null;
}

export interface WeeklyTimesheetSaveRequest {
  week_start: string;
  entries: WeeklyTimesheetEntry[];
}

export interface WeeklyTimesheetResponse {
  week_start: string;
  week_end: string;
  entries: Timesheet[];
}

export interface PaginatedTimesheetResponse {
  total: number;
  total_hours?: number;
  items: Timesheet[];
}
