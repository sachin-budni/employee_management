// File: frontend/src/app/core/auth/auth.service.ts
import { Injectable, signal, computed } from '@angular/core';
import { HttpClient, HttpRequest, HttpHandlerFn, HttpEvent } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, firstValueFrom, BehaviorSubject, throwError, filter, take, switchMap, catchError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginRequest, TokenResponse, DecodedToken, User, UserRole } from '../models/user.model';
import { RouteAccessService } from './route-access.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = `${environment.apiUrl}/auth`;

  // --- Signals ---
  private readonly _user = signal<User | null>(null);
  private readonly _authenticated = signal(false);

  readonly user = this._user.asReadonly();
  readonly loggedIn = this._authenticated.asReadonly();
  readonly userRole = computed<UserRole | null>(() => this._user()?.role ?? null);
  readonly fullName = computed(() => {
    const u = this._user();
    if (!u) return '';
    return [u.first_name, u.last_name].filter(Boolean).join(' ');
  });

  // --- Token refresh coordination ---
  private refreshInFlight = false;
  private refreshResult$ = new BehaviorSubject<string | null>(null);

  // --- Initialization ---
  readonly ready: Promise<void>;

  constructor(private http: HttpClient, private router: Router, private routeAccess: RouteAccessService) {
    this.ready = this.bootstrap();
  }

  // ────────────────────────────────────────────
  //  Public API
  // ────────────────────────────────────────────

  login(credentials: LoginRequest): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap(tokens => {
        if (tokens.must_reset_password) return;
        this.storeTokens(tokens);
        this.setSessionFromToken(tokens.access_token);
        this.fetchProfile();
      }),
    );
  }

  resetPassword(token: string, newPassword: string): Observable<{ detail: string }> {
    return this.http.post<{ detail: string }>(`${this.apiUrl}/reset-password`, {
      token,
      new_password: newPassword,
    });
  }

  logout(): void {
    this.clearSession();
    this.routeAccess.reset();
    this.router.navigate(['/login']);
  }

  getAccessToken(): string | null {
    return localStorage.getItem('access_token');
  }

  isLoggedIn(): boolean {
    const token = this.getAccessToken();
    return !!token && !this.isExpired(token);
  }

  hasRole(roles: UserRole[]): boolean {
    const decoded = this.decodeJwt(this.getAccessToken());
    return !!decoded && roles.includes(decoded.role);
  }

  /**
   * Called by the interceptor before each request.
   * If the access token is expired but a refresh token exists, refreshes proactively.
   * Concurrent callers share a single in-flight refresh.
   */
  ensureFreshToken(): Observable<string> {
    const accessToken = this.getAccessToken();
    if (accessToken && !this.isExpired(accessToken)) {
      return new Observable(sub => { sub.next(accessToken); sub.complete(); });
    }

    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken || this.isExpired(refreshToken)) {
      this.logout();
      return throwError(() => new Error('Session expired'));
    }

    if (!this.refreshInFlight) {
      this.refreshInFlight = true;
      this.refreshResult$.next(null);

      this.doRefresh().subscribe({
        next: newToken => {
          this.setSessionFromToken(newToken);
          this.refreshInFlight = false;
          this.refreshResult$.next(newToken);
        },
        error: err => {
          this.refreshInFlight = false;
          this.refreshResult$.next(null);
          this.logout();
        },
      });
    }

    return this.refreshResult$.pipe(
      filter((t): t is string => t !== null),
      take(1),
    );
  }

  /**
   * Called by the JWT interceptor on 401.
   * Refreshes the access token once; queues concurrent callers.
   */
  handle401(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = true;
      this.refreshResult$.next(null);

      return this.doRefresh().pipe(
        switchMap(newToken => {
          this.refreshInFlight = false;
          this.refreshResult$.next(newToken);
          return next(this.cloneWithToken(req, newToken));
        }),
        catchError(err => {
          this.refreshInFlight = false;
          this.refreshResult$.next(null);
          this.logout();
          return throwError(() => err);
        }),
      );
    }

    // Another refresh is already in progress — wait for it
    return this.refreshResult$.pipe(
      filter((t): t is string => t !== null),
      take(1),
      switchMap(token => next(this.cloneWithToken(req, token))),
    );
  }

  // ────────────────────────────────────────────
  //  Bootstrap (runs once on app start)
  // ────────────────────────────────────────────

  private async bootstrap(): Promise<void> {
    const accessToken = this.getAccessToken();
    const refreshToken = localStorage.getItem('refresh_token');

    // No tokens at all — nothing to restore
    if (!accessToken && !refreshToken) return;

    // Valid access token — restore immediately
    if (accessToken && !this.isExpired(accessToken)) {
      this.setSessionFromToken(accessToken);
      await this.fetchProfile();
      return;
    }

    // Access token expired/missing but refresh token is still valid — refresh
    if (refreshToken && !this.isExpired(refreshToken)) {
      try {
        const tokens = await firstValueFrom(
          this.http.post<TokenResponse>(`${this.apiUrl}/refresh`, { refresh_token: refreshToken }),
        );
        this.storeTokens(tokens);
        this.setSessionFromToken(tokens.access_token);
        await this.fetchProfile();
      } catch {
        this.clearSession();
      }
      return;
    }

    // Both tokens expired
    this.clearSession();
  }

  // ────────────────────────────────────────────
  //  Token helpers
  // ────────────────────────────────────────────

  private storeTokens(tokens: TokenResponse): void {
    localStorage.setItem('access_token', tokens.access_token);
    localStorage.setItem('refresh_token', tokens.refresh_token);
  }

  private clearSession(): void {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    this._user.set(null);
    this._authenticated.set(false);
  }

  /**
   * Decode JWT claims and set authenticated + user signals instantly.
   * The JWT contains: sub, employee_id, role, first_name, last_name.
   */
  private setSessionFromToken(token: string): void {
    const payload = this.decodeJwt(token);
    if (!payload) {
      this.clearSession();
      return;
    }

    this._authenticated.set(true);
    this._user.set({
      id: Number(payload.sub),
      employee_id: payload.employee_id,
      role: payload.role,
      first_name: payload.first_name || payload.employee_id,
      last_name: payload.last_name || '',
      email: '',
      department: null,
      designation: null,
      phone: null,
      avatar_url: null,
      is_active: true,
      date_of_birth: null,
      date_of_joining: null,
      created_at: '',
      updated_at: '',
    } as User);
  }

  /** Fetch full user profile; updates user signal when done. */
  private async fetchProfile(): Promise<void> {
    try {
      const user = await firstValueFrom(this.http.get<User>(`${this.apiUrl}/me`));
      this._user.set(user);
    } catch {
      // Profile fetch failed but we already have JWT-based data — keep it.
    }
  }

  private doRefresh(): Observable<string> {
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token'));
    }
    return this.http.post<TokenResponse>(`${this.apiUrl}/refresh`, { refresh_token: refreshToken }).pipe(
      tap(tokens => this.storeTokens(tokens)),
      switchMap(tokens => [tokens.access_token]),
    );
  }

  private cloneWithToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
    return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  private decodeJwt(token: string | null): DecodedToken | null {
    if (!token) return null;
    try {
      return JSON.parse(atob(token.split('.')[1]));
    } catch {
      return null;
    }
  }

  private isExpired(token: string): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp * 1000 <= Date.now();
    } catch {
      return true;
    }
  }
}
