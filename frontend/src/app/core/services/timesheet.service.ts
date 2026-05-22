// File: frontend/src/app/core/services/timesheet.service.ts
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  Timesheet,
  TimesheetCreate,
  TimesheetStatus,
  WeeklyTimesheetResponse,
  WeeklyTimesheetSaveRequest,
  PaginatedTimesheetResponse,
} from '../models/timesheet.model';

@Injectable({ providedIn: 'root' })
export class TimesheetService {
  private readonly apiUrl = `${environment.apiUrl}/timesheets`;
  readonly timesheets = signal<Timesheet[]>([]);
  readonly totalEntries = signal<number>(0);
  readonly totalHours = signal<number>(0);

  constructor(private http: HttpClient) { }

  getAll(status?: TimesheetStatus, start_date?: string, end_date?: string, skip: number = 0, limit: number = 100): Observable<PaginatedTimesheetResponse> {
    const params: string[] = [`skip=${skip}`, `limit=${limit}`];
    if (status) params.push(`status=${encodeURIComponent(status)}`);
    if (start_date) params.push(`start_date=${encodeURIComponent(start_date)}`);
    if (end_date) params.push(`end_date=${encodeURIComponent(end_date)}`);
    const url = `${this.apiUrl}/?${params.join('&')}`;
    return this.http.get<PaginatedTimesheetResponse>(url).pipe(tap(res => {
      this.timesheets.set(res.items);
      this.totalEntries.set(res.total);
    }));
  }

  getMyTimesheets(skip: number = 0, limit: number = 100): Observable<PaginatedTimesheetResponse> {
    return this.http.get<PaginatedTimesheetResponse>(`${this.apiUrl}/me?skip=${skip}&limit=${limit}`).pipe(tap(res => {
      this.timesheets.set(res.items);
      this.totalEntries.set(res.total);
    }));
  }

  getApproval(start_date?: string, end_date?: string, name_search?: string, skip: number = 0, limit: number = 100): Observable<PaginatedTimesheetResponse> {
    const params: string[] = [`skip=${skip}`, `limit=${limit}`];
    if (start_date) params.push(`start_date=${encodeURIComponent(start_date)}`);
    if (end_date) params.push(`end_date=${encodeURIComponent(end_date)}`);
    if (name_search) params.push(`name_search=${encodeURIComponent(name_search)}`);
    return this.http.get<PaginatedTimesheetResponse>(`${this.apiUrl}/approval?${params.join('&')}`);
  }

  getApproved(start_date?: string, end_date?: string, name_search?: string, skip: number = 0, limit: number = 100): Observable<PaginatedTimesheetResponse> {
    const params: string[] = [`skip=${skip}`, `limit=${limit}`];
    if (start_date) params.push(`start_date=${encodeURIComponent(start_date)}`);
    if (end_date) params.push(`end_date=${encodeURIComponent(end_date)}`);
    if (name_search) params.push(`name_search=${encodeURIComponent(name_search)}`);
    return this.http.get<PaginatedTimesheetResponse>(`${this.apiUrl}/approved?${params.join('&')}`);
  }

  getRejected(start_date?: string, end_date?: string, name_search?: string, skip: number = 0, limit: number = 100): Observable<PaginatedTimesheetResponse> {
    const params: string[] = [`skip=${skip}`, `limit=${limit}`];
    if (start_date) params.push(`start_date=${encodeURIComponent(start_date)}`);
    if (end_date) params.push(`end_date=${encodeURIComponent(end_date)}`);
    if (name_search) params.push(`name_search=${encodeURIComponent(name_search)}`);
    return this.http.get<PaginatedTimesheetResponse>(`${this.apiUrl}/rejected?${params.join('&')}`);
  }

  getMyApproval(start_date?: string, end_date?: string, name_search?: string, skip: number = 0, limit: number = 100): Observable<PaginatedTimesheetResponse> {
    const params: string[] = [`skip=${skip}`, `limit=${limit}`];
    if (start_date) params.push(`start_date=${encodeURIComponent(start_date)}`);
    if (end_date) params.push(`end_date=${encodeURIComponent(end_date)}`);
    if (name_search) params.push(`name_search=${encodeURIComponent(name_search)}`);
    return this.http.get<PaginatedTimesheetResponse>(`${this.apiUrl}/me/approval?${params.join('&')}`);
  }

  getMyApproved(start_date?: string, end_date?: string, name_search?: string, skip: number = 0, limit: number = 100): Observable<PaginatedTimesheetResponse> {
    const params: string[] = [`skip=${skip}`, `limit=${limit}`];
    if (start_date) params.push(`start_date=${encodeURIComponent(start_date)}`);
    if (end_date) params.push(`end_date=${encodeURIComponent(end_date)}`);
    if (name_search) params.push(`name_search=${encodeURIComponent(name_search)}`);
    return this.http.get<PaginatedTimesheetResponse>(`${this.apiUrl}/me/approved?${params.join('&')}`);
  }

  getMyRejected(start_date?: string, end_date?: string, name_search?: string, skip: number = 0, limit: number = 100): Observable<PaginatedTimesheetResponse> {
    const params: string[] = [`skip=${skip}`, `limit=${limit}`];
    if (start_date) params.push(`start_date=${encodeURIComponent(start_date)}`);
    if (end_date) params.push(`end_date=${encodeURIComponent(end_date)}`);
    if (name_search) params.push(`name_search=${encodeURIComponent(name_search)}`);
    return this.http.get<PaginatedTimesheetResponse>(`${this.apiUrl}/me/rejected?${params.join('&')}`);
  }

  getMyWeekTimesheets(weekStart: string): Observable<WeeklyTimesheetResponse> {
    return this.http.get<WeeklyTimesheetResponse>(`${this.apiUrl}/me/week?week_start=${weekStart}`);
  }

  getAllWeekTimesheets(weekStart: string): Observable<WeeklyTimesheetResponse> {
    return this.http.get<WeeklyTimesheetResponse>(`${this.apiUrl}/week?week_start=${weekStart}`);
  }

  saveMyWeekTimesheets(data: WeeklyTimesheetSaveRequest): Observable<WeeklyTimesheetResponse> {
    return this.http.put<WeeklyTimesheetResponse>(`${this.apiUrl}/me/week`, data);
  }

  create(data: TimesheetCreate): Observable<Timesheet> {
    return this.http.post<Timesheet>(this.apiUrl + "/", data);
  }

  approve(id: number, status: TimesheetStatus): Observable<Timesheet> {
    return this.http.patch<Timesheet>(`${this.apiUrl}/${id}/approve`, { status });
  }

  reject(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}/reject`);
  }

  rejectBulk(ids: number[]): Observable<{ deleted: number }> {
    return this.http.post<{ deleted: number }>(`${this.apiUrl}/reject`, { timesheet_ids: ids });
  }

  approveBulk(ids: number[]): Observable<{ approved: number }> {
    return this.http.post<{ approved: number }>(`${this.apiUrl}/approve`, { timesheet_ids: ids });
  }

  exportExcel(timesheet_ids: number[]): Observable<Blob> {
    return this.http.post(`${this.apiUrl}/export/excel`, { timesheet_ids }, {
      responseType: 'blob'
    });
  }

  exportApprovedExcel(start_date?: string, end_date?: string, name_search?: string): Observable<Blob> {
    const params: string[] = [];
    if (start_date) params.push(`start_date=${encodeURIComponent(start_date)}`);
    if (end_date) params.push(`end_date=${encodeURIComponent(end_date)}`);
    if (name_search) params.push(`name_search=${encodeURIComponent(name_search)}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    return this.http.get(`${this.apiUrl}/export/approved/excel${qs}`, { responseType: 'blob' });
  }

  exportMyApprovedExcel(start_date?: string, end_date?: string, name_search?: string): Observable<Blob> {
    const params: string[] = [];
    if (start_date) params.push(`start_date=${encodeURIComponent(start_date)}`);
    if (end_date) params.push(`end_date=${encodeURIComponent(end_date)}`);
    if (name_search) params.push(`name_search=${encodeURIComponent(name_search)}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    return this.http.get(`${this.apiUrl}/me/export/approved/excel${qs}`, { responseType: 'blob' });
  }
}
