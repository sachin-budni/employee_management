// File: frontend/src/app/core/services/task.service.ts
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Task, TaskCreate, TaskUpdate, TaskStatus } from '../models/task.model';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly apiUrl = `${environment.apiUrl}/tasks`;
  readonly tasks = signal<Task[]>([]);

  constructor(private http: HttpClient) { }

  getAll(status?: TaskStatus, projectId?: number): Observable<Task[]> {
    let params = new URLSearchParams();
    if (status) params.append('status', status);
    if (projectId) params.append('project_id', projectId.toString());
    const url = params.toString() ? `${this.apiUrl}/?${params.toString()}` : this.apiUrl + "/";
    return this.http.get<Task[]>(url).pipe(tap(t => this.tasks.set(t)));
  }

  getMyTasks(projectId?: number): Observable<Task[]> {
    const url = projectId ? `${this.apiUrl}/me?project_id=${projectId}` : `${this.apiUrl}/me`;
    return this.http.get<Task[]>(url).pipe(tap(t => this.tasks.set(t)));
  }

  fetchMyTasks(projectId?: number): Observable<Task[]> {
    const url = projectId ? `${this.apiUrl}/me?project_id=${projectId}` : `${this.apiUrl}/me`;
    return this.http.get<Task[]>(url);
  }

  getSummary(): Observable<Record<string, number>> {
    return this.http.get<Record<string, number>>(`${this.apiUrl}/summary/`);
  }

  create(data: TaskCreate): Observable<Task> {
    return this.http.post<Task>(this.apiUrl + "/", data);
  }

  update(id: number, data: TaskUpdate): Observable<Task> {
    return this.http.patch<Task>(`${this.apiUrl}/${id}`, data);
  }

  updateStatus(id: number, status: TaskStatus): Observable<Task> {
    return this.http.patch<Task>(`${this.apiUrl}/${id}/status`, { status });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
