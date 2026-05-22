// File: frontend/src/app/core/models/holiday.model.ts
export interface Holiday {
  id: number;
  name: string;
  date: string;
  description: string | null;
  is_optional: boolean;
  created_at: string;
  updated_at: string;
}

export interface HolidayCreate {
  name: string;
  date: string;
  description?: string;
  is_optional?: boolean;
}
