import type { UserRole } from '../models/user.model';

export const ALL_USER_ROLES: UserRole[] = ['Admin', 'HR', 'Super Manager', 'Manager', 'Employee', 'Reception'];

export type ProtectedAppRoute =
  | '/dashboard'
  | '/attendance'
  | '/tasks'
  | '/timesheets'
  | '/reports'
  | '/leaves'
  | '/holidays'
  | '/employees'
  | '/profile';

export type RouteRoleAccessMap = Record<ProtectedAppRoute, UserRole[]>;

export const DEFAULT_ROUTE_ROLE_ACCESS: RouteRoleAccessMap = {
  '/dashboard': ALL_USER_ROLES,
  '/attendance': ['HR', 'Super Manager', 'Manager', 'Admin', 'Reception', 'Employee'],
  '/tasks': ['Super Manager', 'Manager', 'Employee', 'Admin'],
  '/timesheets': ['Super Manager', 'Manager', 'Employee', 'Admin'],
  '/reports': ['Admin', 'HR', 'Super Manager', 'Manager', 'Employee'],
  '/leaves': ['Admin', 'HR', 'Super Manager', 'Manager', 'Employee'],
  '/holidays': ['Admin', 'HR', 'Super Manager', 'Manager', 'Employee', 'Reception'],
  '/employees': ['HR', 'Admin', 'Super Manager'],
  '/profile': ALL_USER_ROLES,
};

export const ROUTE_ROLE_ACCESS = DEFAULT_ROUTE_ROLE_ACCESS;

export function canAccessProtectedRoute(
  route: ProtectedAppRoute,
  role: UserRole | null | undefined,
  routeAccessMap: RouteRoleAccessMap = DEFAULT_ROUTE_ROLE_ACCESS,
): boolean {
  return !!role && routeAccessMap[route].includes(role);
}

export function firstAccessibleRoute(
  role: UserRole | null | undefined,
  routeAccessMap: RouteRoleAccessMap = DEFAULT_ROUTE_ROLE_ACCESS,
): ProtectedAppRoute {
  if (!role) {
    return '/dashboard';
  }

  const orderedRoutes = Object.keys(routeAccessMap) as ProtectedAppRoute[];
  return orderedRoutes.find((route) => canAccessProtectedRoute(route, role, routeAccessMap)) ?? '/dashboard';
}
