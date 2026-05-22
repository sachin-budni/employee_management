import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AttendanceConsistencyReport,
  LeaveFairnessReport,
  ManagerApprovalReport,
  OvertimeReport,
  TaskDistributionReport,
} from '../models/governance.model';

@Injectable({ providedIn: 'root' })
export class GovernanceService {
  private readonly apiUrl = `${environment.apiUrl}/governance`;

  constructor(private http: HttpClient) {}

  getLeaveFairness(): Observable<LeaveFairnessReport> {
    return this.http.get<LeaveFairnessReport>(`${this.apiUrl}/leave-fairness`);
  }

  getManagerApprovals(): Observable<ManagerApprovalReport> {
    return this.http.get<ManagerApprovalReport>(`${this.apiUrl}/manager-approvals`);
  }

  getAttendanceConsistency(): Observable<AttendanceConsistencyReport> {
    return this.http.get<AttendanceConsistencyReport>(`${this.apiUrl}/attendance-consistency`);
  }

  getTaskDistribution(): Observable<TaskDistributionReport> {
    return this.http.get<TaskDistributionReport>(`${this.apiUrl}/task-distribution`);
  }

  getOvertimeReport(params?: {
    period_start?: string;
    period_end?: string;
    threshold_hours?: number;
  }): Observable<OvertimeReport> {
    let httpParams = new HttpParams();
    if (params?.period_start) httpParams = httpParams.set('period_start', params.period_start);
    if (params?.period_end) httpParams = httpParams.set('period_end', params.period_end);
    if (params?.threshold_hours != null) httpParams = httpParams.set('threshold_hours', params.threshold_hours);
    return this.http.get<OvertimeReport>(`${this.apiUrl}/overtime-report`, { params: httpParams });
  }
}
