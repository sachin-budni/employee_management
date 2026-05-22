export interface LeaveFairnessEntry {
  department: string | null;
  total_requests: number;
  approved: number;
  rejected: number;
  pending: number;
  approval_rate: number;
}

export interface LeaveFairnessReport {
  by_department: LeaveFairnessEntry[];
  org_average_approval_rate: number;
}

export interface ManagerApprovalEntry {
  manager_id: number;
  manager_name: string;
  total_decisions: number;
  approved: number;
  rejected: number;
  approval_rate: number;
}

export interface ManagerApprovalReport {
  managers: ManagerApprovalEntry[];
  org_average_approval_rate: number;
}

export interface AttendanceConsistencyEntry {
  reception_user_id: number;
  reception_name: string;
  total_markings: number;
  present_count: number;
  late_count: number;
  absent_count: number;
  late_rate: number;
}

export interface AttendanceConsistencyReport {
  reception_staff: AttendanceConsistencyEntry[];
}

export interface TaskDistributionEntry {
  user_id: number;
  user_name: string;
  department: string | null;
  total_tasks: number;
  pending: number;
  in_progress: number;
  completed: number;
  overdue: number;
}

export interface TaskDistributionReport {
  distribution: TaskDistributionEntry[];
  avg_tasks_per_employee: number;
}

export interface OvertimeEntry {
  user_id: number;
  user_name: string;
  department: string | null;
  overtime_days: number;
  avg_work_hours: number;
  max_work_hours: number;
}

export interface OvertimeReport {
  employees: OvertimeEntry[];
  threshold_hours: number;
  period_start: string;
  period_end: string;
}
