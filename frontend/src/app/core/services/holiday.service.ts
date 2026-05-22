// File: frontend/src/app/core/services/holiday.service.ts
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Holiday, HolidayCreate } from '../models/holiday.model';

@Injectable({ providedIn: 'root' })
export class HolidayService {
  private readonly apiUrl = `${environment.apiUrl}/holidays`;
  readonly holidays = signal<Holiday[]>([]);

  constructor(private http: HttpClient) { }

  getAll(year?: number): Observable<Holiday[]> {
    const url = year ? `${this.apiUrl}/?year=${year}` : this.apiUrl + "/";
    return this.http.get<Holiday[]>(url).pipe(tap(h => this.holidays.set(h)));
  }

  create(data: HolidayCreate): Observable<Holiday> {
    return this.http.post<Holiday>(this.apiUrl + "/", data);
  }

  update(id: number, data: Partial<HolidayCreate>): Observable<Holiday> {
    return this.http.patch<Holiday>(`${this.apiUrl}/${id}`, data);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
