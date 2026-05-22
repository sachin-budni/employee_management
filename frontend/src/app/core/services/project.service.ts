import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { Project, ProjectCreate } from '../models/project.model';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly apiUrl = `${environment.apiUrl}/projects/`;
  readonly projects = signal<Project[]>([]);

  constructor(private http: HttpClient) { }

  getAll(): Observable<Project[]> {
    return this.http.get<Project[]>(this.apiUrl).pipe(
      tap((data) => this.projects.set(data))
    );
  }

  getMyProjects(): Observable<Project[]> {
    return this.http.get<Project[]>(`${this.apiUrl}my-projects`).pipe(
      tap((data) => this.projects.set(data))
    );
  }

  create(data: ProjectCreate): Observable<Project> {
    return this.http.post<Project>(this.apiUrl, data);
  }
}
