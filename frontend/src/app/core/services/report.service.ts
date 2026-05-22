import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  PaginatedAttendanceReportResponse,
  PaginatedTimesheetReportResponse,
  ReportEmployeeOption,
  ReportQuery,
} from '../models/report.model';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly apiUrl = `${environment.apiUrl}/reports`;

  constructor(private http: HttpClient) {}

  getAttendance(params: ReportQuery): Observable<PaginatedAttendanceReportResponse> {
    return this.http.get<PaginatedAttendanceReportResponse>(`${this.apiUrl}/attendance`, {
      params: this.toHttpParams(params),
    });
  }

  exportAttendance(params: ReportQuery): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/attendance/export`, {
      params: this.toHttpParams(params),
      responseType: 'blob',
    });
  }

  getTimesheets(params: ReportQuery): Observable<PaginatedTimesheetReportResponse> {
    return this.http.get<PaginatedTimesheetReportResponse>(`${this.apiUrl}/timesheets`, {
      params: this.toHttpParams(params),
    });
  }

  exportTimesheets(params: ReportQuery): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/timesheets/export`, {
      params: this.toHttpParams(params),
      responseType: 'blob',
    });
  }

  getEmployees(params: { search?: string; limit?: number } = {}): Observable<ReportEmployeeOption[]> {
    return this.http.get<ReportEmployeeOption[]>(`${this.apiUrl}/employees`, {
      params: this.toHttpParams(params),
    });
  }

  private toHttpParams(params: ReportQuery): HttpParams {
    let httpParams = new HttpParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        if (Array.isArray(value)) {
          for (const item of value) {
            httpParams = httpParams.append(key, String(item));
          }
        } else {
          httpParams = httpParams.set(key, String(value));
        }
      }
    }
    return httpParams;
  }
}
