// File: frontend/src/app/core/auth/auth.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { ProtectedAppRoute } from './route-access';
import { RouteAccessService } from './route-access.service';

export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  if (!auth.isLoggedIn()) {
    router.navigate(['/login']);
    return false;
  }
  if (auth.userRole() !== 'Admin' && auth.userRole() !== 'Super Manager') {
    router.navigate(['/unauthorized']);
    return false;
  }
  return true;
};

export const superManagerGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  if (!auth.isLoggedIn()) {
    router.navigate(['/login']);
    return false;
  }
  if (auth.userRole() !== 'Super Manager' && auth.userRole() !== 'Admin') {
    router.navigate(['/unauthorized']);
    return false;
  }
  return true;
};

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // Wait for token validation / refresh to finish before checking
  await auth.ready;

  if (auth.isLoggedIn()) {
    return true;
  }

  router.navigate(['/login']);
  return false;
};

export const protectedRouteGuard = (route: ProtectedAppRoute): CanActivateFn => {
  return async () => {
    const auth = inject(AuthService);
    const routeAccess = inject(RouteAccessService);
    const router = inject(Router);

    // Wait for token validation / refresh to finish before checking
    await auth.ready;

    if (!auth.isLoggedIn()) {
      router.navigate(['/login']);
      return false;
    }

    await routeAccess.ensureLoaded();

    if (routeAccess.canAccess(route, auth.userRole())) {
      return true;
    }

    router.navigate(['/unauthorized']);
    return false;
  };
};
