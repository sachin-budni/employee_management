// File: frontend/src/app/core/models/user.model.ts
export type UserRole = 'Admin' | 'HR' | 'Super Manager' | 'Manager' | 'Employee' | 'Reception';
export type WorkLocation = 'Corporate Office' | 'Health Center';

export interface ManagerBrief {
  id: number;
  employee_id: string;
  first_name: string;
  last_name: string | null;
}

export interface User {
  id: number;
  employee_id: string;
  email: string;
  first_name: string;
  last_name: string | null;
  role: UserRole;
  department: string | null;
  designation: string | null;
  phone: string | null;
  work_location: WorkLocation | null;
  avatar_url: string | null;
  is_active: boolean;
  date_of_birth: string | null;
  date_of_joining: string | null;
  manager_id: number | null;
  manager: ManagerBrief | null;
  created_at: string;
  updated_at: string;
}

export interface UserCreate {
  employee_id: string;
  email: string;
  first_name: string;
  last_name?: string;
  role: UserRole;
  department?: string;
  designation?: string;
  phone?: string;
  work_location?: WorkLocation;
  date_of_birth?: string;
  date_of_joining?: string;
  manager_id?: number | null;
}

export interface UserUpdate {
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: UserRole;
  department?: string;
  designation?: string;
  phone?: string;
  work_location?: WorkLocation | null;
  is_active?: boolean;
  date_of_birth?: string;
  date_of_joining?: string;
  manager_id?: number | null;
}

export interface UserPasswordResetResponse {
  detail: string;
  temporary_password: string;
  must_reset_password: boolean;
}

export interface PaginatedUsers {
  items: User[];
  total: number;
  skip: number;
  limit: number;
}

export interface UserListParams {
  skip?: number;
  limit?: number;
  search?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  must_reset_password?: boolean;
  reset_token?: string;
}

export interface DecodedToken {
  employee_id: string;
  role: UserRole;
  sub: string;
  first_name: string;
  last_name: string | null;
  exp: number;
  type: string;
}
