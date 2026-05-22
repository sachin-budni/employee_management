// File: frontend/src/app/core/services/attendance.service.ts
import { Injectable, computed, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Attendance, AttendanceReport, CheckInRequest, MyAttendanceStatus, AttendanceAnalyticsSummary } from '../models/attendance.model';

@Injectable({ providedIn: 'root' })
export class AttendanceService {
  private readonly apiUrl = `${environment.apiUrl}/attendance`;
  readonly records = signal<Attendance[]>([]);
  readonly report = signal<AttendanceReport[]>([]);
  readonly todayReport = computed<AttendanceReport | null>(() => {
    const reports = this.report();
    if (!reports.length) return null;
    const today = new Date();
    const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    return reports.find(r => r.date === key) ?? reports[0] ?? null;
  });
  readonly analyticsSummary = signal<AttendanceAnalyticsSummary | null>(null);

  constructor(private http: HttpClient) { }

  checkIn(data: CheckInRequest): Observable<Attendance> {
    return this.http.post<Attendance>(`${this.apiUrl}/check-in`, data);
  }

  checkOut(data: CheckInRequest): Observable<Attendance> {
    return this.http.post<Attendance>(`${this.apiUrl}/check-out`, data);
  }

  getAll(params?: Record<string, string>): Observable<Attendance[]> {
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val) httpParams = httpParams.set(key, val);
      });
    }
    return this.http.get<Attendance[]>(this.apiUrl + "/", { params: httpParams }).pipe(
      tap(records => this.records.set(records))
    );
  }

  getMyAttendance(): Observable<Attendance[]> {
    return this.http.get<Attendance[]>(`${this.apiUrl}/me`).pipe(
      tap(records => this.records.set(records))
    );
  }

  getReport(params?: any): Observable<AttendanceReport[]> {
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') httpParams = httpParams.set(key, String(val));
      });
    }
    return this.http.get<AttendanceReport[]>(`${this.apiUrl}/report`, { params: httpParams }).pipe(
      tap(r => this.report.set(r))
    );
  }

  getMyStatus(): Observable<MyAttendanceStatus> {
    return this.http.get<MyAttendanceStatus>(`${this.apiUrl}/my-status`);
  }

  exportExcel(params?: Record<string, string>): Observable<Blob> {
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val) httpParams = httpParams.set(key, val);
      });
    }
    return this.http.get(`${this.apiUrl}/export`, { params: httpParams, responseType: 'blob' });
  }

  getAnalyticsSummary(params?: any): Observable<AttendanceAnalyticsSummary> {
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') httpParams = httpParams.set(key, String(val));
      });
    }
    return this.http.get<AttendanceAnalyticsSummary>(`${this.apiUrl}/analytics/summary`, { params: httpParams }).pipe(
      tap(summary => this.analyticsSummary.set(summary))
    );
  }
}
