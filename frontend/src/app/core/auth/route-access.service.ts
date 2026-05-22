import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { UserRole } from '../models/user.model';
import {
  canAccessProtectedRoute,
  DEFAULT_ROUTE_ROLE_ACCESS,
  firstAccessibleRoute,
  ProtectedAppRoute,
  RouteRoleAccessMap,
} from './route-access';

interface RouteAccessResponse {
  route_access: Record<string, UserRole[]>;
}

@Injectable({ providedIn: 'root' })
export class RouteAccessService {
  private readonly apiUrl = `${environment.apiUrl}/office-settings/route-access`;
  readonly routeAccess = signal<RouteRoleAccessMap>(DEFAULT_ROUTE_ROLE_ACCESS);
  readonly loaded = signal(false);
  private loadPromise: Promise<void> | null = null;

  constructor(private http: HttpClient) {}

  ensureLoaded(force = false): Promise<void> {
    if (!force && this.loaded()) {
      return Promise.resolve();
    }

    if (!force && this.loadPromise) {
      return this.loadPromise;
    }

    this.loadPromise = firstValueFrom(this.http.get<RouteAccessResponse>(this.apiUrl))
      .then((response) => {
        this.routeAccess.set(this.normalizeRouteAccess(response.route_access));
        this.loaded.set(true);
      })
      .catch(() => {
        this.routeAccess.set(DEFAULT_ROUTE_ROLE_ACCESS);
        this.loaded.set(true);
      })
      .finally(() => {
        this.loadPromise = null;
      });

    return this.loadPromise;
  }

  updateRouteAccess(routeAccess: RouteRoleAccessMap): Promise<void> {
    return firstValueFrom(
      this.http.patch<RouteAccessResponse>(this.apiUrl, { route_access: routeAccess }),
    ).then((response) => {
      this.routeAccess.set(this.normalizeRouteAccess(response.route_access));
    });
  }

  reload(): Promise<void> {
    this.loaded.set(false);
    return this.ensureLoaded(true);
  }

  reset(): void {
    this.routeAccess.set(DEFAULT_ROUTE_ROLE_ACCESS);
    this.loaded.set(false);
    this.loadPromise = null;
  }

  canAccess(route: ProtectedAppRoute, role: UserRole | null | undefined): boolean {
    return canAccessProtectedRoute(route, role, this.routeAccess());
  }

  firstAccessibleRoute(role: UserRole | null | undefined): ProtectedAppRoute {
    return firstAccessibleRoute(role, this.routeAccess());
  }

  private normalizeRouteAccess(routeAccess: Record<string, UserRole[]> | null | undefined): RouteRoleAccessMap {
    const normalized: RouteRoleAccessMap = {
      '/dashboard': [...DEFAULT_ROUTE_ROLE_ACCESS['/dashboard']],
      '/attendance': [...DEFAULT_ROUTE_ROLE_ACCESS['/attendance']],
      '/tasks': [...DEFAULT_ROUTE_ROLE_ACCESS['/tasks']],
      '/timesheets': [...DEFAULT_ROUTE_ROLE_ACCESS['/timesheets']],
      '/reports': [...DEFAULT_ROUTE_ROLE_ACCESS['/reports']],
      '/leaves': [...DEFAULT_ROUTE_ROLE_ACCESS['/leaves']],
      '/holidays': [...DEFAULT_ROUTE_ROLE_ACCESS['/holidays']],
      '/employees': [...DEFAULT_ROUTE_ROLE_ACCESS['/employees']],
      '/profile': [...DEFAULT_ROUTE_ROLE_ACCESS['/profile']],
    };

    if (!routeAccess) {
      return normalized;
    }

    for (const route of Object.keys(normalized) as ProtectedAppRoute[]) {
      const roles = routeAccess[route];
      if (Array.isArray(roles)) {
        normalized[route] = roles.filter((role, index, list) => list.indexOf(role) === index);
      }
    }

    return normalized;
  }
}
