// File: frontend/src/app/core/models/task.model.ts
export type TaskStatus = 'Pending' | 'InProgress' | 'Completed' | 'Cancelled';
export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export interface Assignee {
  id: number;
  name: string;
  employee_id: string;
}

export interface Task {
  id: number;
  title: string;
  description: string | null;
  project_id: number;
  project_name: string | null;
  assignees: Assignee[];
  assigned_by: number;
  status: TaskStatus;
  priority: TaskPriority;
  start_date: string | null;
  end_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskCreate {
  title: string;
  description?: string;
  project_id: number;
  assigned_to: number[];
  priority?: TaskPriority;
  start_date?: string;
  end_date?: string;
}

export interface TaskUpdate {
  title?: string;
  description?: string;
  assigned_to?: number[];
  priority?: TaskPriority;
  status?: TaskStatus;
  start_date?: string;
  end_date?: string;
}
