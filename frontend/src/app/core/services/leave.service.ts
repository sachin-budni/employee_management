// File: frontend/src/app/core/services/leave.service.ts
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Leave, LeaveCreate } from '../models/leave.model';



@Injectable({ providedIn: 'root' })
export class LeaveService {
  private readonly apiUrl = `${environment.apiUrl}/leaves`;
  readonly leaves = signal<Leave[]>([]);


  constructor(private http: HttpClient) { }

  getAll(): Observable<Leave[]> {
    return this.http.get<Leave[]>(this.apiUrl + '/').pipe(tap(l => this.leaves.set(l)));
  }

  getMyLeaves(): Observable<Leave[]> {
    return this.http.get<Leave[]>(`${this.apiUrl}/me`).pipe(tap(l => this.leaves.set(l)));
  }



  create(data: LeaveCreate): Observable<Leave> {
    return this.http.post<Leave>(this.apiUrl + '/', data);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
