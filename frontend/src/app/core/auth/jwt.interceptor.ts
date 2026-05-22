// File: frontend/src/app/core/auth/jwt.interceptor.ts
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  // Never attach tokens to auth endpoints
  if (req.url.includes('/auth/login') || req.url.includes('/auth/refresh') || req.url.includes('/auth/reset-password')) {
    return next(req);
  }

  const token = auth.getAccessToken();

  // No token at all — send as-is
  if (!token) {
    return next(req);
  }

  // Proactively refresh if expired, then attach the fresh token
  return auth.ensureFreshToken().pipe(
    switchMap(freshToken => {
      const cloned = req.clone({
        setHeaders: { Authorization: `Bearer ${freshToken}` },
      });
      return next(cloned);
    }),
    catchError((error: HttpErrorResponse) => {
      // Fallback: if somehow we still get a 401, try the reactive refresh
      if (error.status === 401) {
        return auth.handle401(req, next);
      }
      return throwError(() => error);
    }),
  );
};
