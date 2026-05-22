// File: frontend/src/app/core/services/user.service.ts
import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ManagerBrief,
  PaginatedUsers,
  User,
  UserCreate,
  UserListParams,
  UserPasswordResetResponse,
  UserUpdate,
} from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly apiUrl = `${environment.apiUrl}/users`;
  readonly users = signal<User[]>([]);
  readonly total = signal<number>(0);

  constructor(private http: HttpClient) { }

  getAll(params: UserListParams = {}): Observable<PaginatedUsers> {
    const { skip = 0, limit = 500, search } = params;
    let httpParams = new HttpParams().set('skip', skip).set('limit', limit);
    if (search && search.trim()) {
      httpParams = httpParams.set('search', search.trim());
    }
    return this.http.get<PaginatedUsers>(this.apiUrl + '/', { params: httpParams }).pipe(
      tap((res) => {
        this.users.set(res.items);
        this.total.set(res.total);
      }),
    );
  }

  getManagers(): Observable<ManagerBrief[]> {
    return this.http.get<ManagerBrief[]>(`${this.apiUrl}/managers`);
  }

  create(data: UserCreate): Observable<User> {
    return this.http.post<User>(this.apiUrl + '/', data);
  }

  update(id: number, data: UserUpdate): Observable<User> {
    return this.http.patch<User>(`${this.apiUrl}/${id}`, data);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  resetPassword(id: number): Observable<UserPasswordResetResponse> {
    return this.http.post<UserPasswordResetResponse>(`${this.apiUrl}/${id}/reset-password`, {});
  }

  downloadTemplate(): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/bulk-upload/template`, { responseType: 'blob' });
  }

  bulkUpload(file: File): Observable<{ created: number; errors: { row: number; error: string }[] }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ created: number; errors: { row: number; error: string }[] }>(`${this.apiUrl}/bulk-upload`, formData);
  }
}

