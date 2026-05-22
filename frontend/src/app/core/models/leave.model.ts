// File: frontend/src/app/core/models/leave.model.ts
export type LeaveType = 'Normal Leave' | 'Work From Home';

export interface Leave {
  id: number;
  user_id: number;
  employee_id: string | null;
  employee_name: string | null;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  reason: string;
  created_at: string;
  updated_at: string;
}

export interface LeaveCreate {
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  reason: string;
}
