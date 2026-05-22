import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface OfficeSettings {
  check_in_time: string;
  check_out_time: string;
  late_threshold_minutes: number;
}

@Injectable({ providedIn: 'root' })
export class OfficeSettingsService {
  private readonly apiUrl = `${environment.apiUrl}/office-settings/`;
  readonly settings = signal<OfficeSettings | null>(null);

  constructor(private http: HttpClient) { }

  get(): Observable<OfficeSettings> {
    return this.http.get<OfficeSettings>(this.apiUrl).pipe(
      tap(s => this.settings.set(s))
    );
  }

  update(data: Partial<OfficeSettings>): Observable<OfficeSettings> {
    return this.http.patch<OfficeSettings>(this.apiUrl, data).pipe(
      tap(s => this.settings.set(s))
    );
  }
}
