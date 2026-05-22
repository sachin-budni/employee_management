// File: frontend/src/app/app.routes.ts
import { Routes } from '@angular/router';
import { adminGuard, protectedRouteGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent),
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./features/auth/reset-password.component').then(m => m.ResetPasswordComponent),
  },
  {
    path: 'unauthorized',
    loadComponent: () => import('./features/auth/unauthorized.component').then(m => m.UnauthorizedComponent),
  },
  {
    path: '',
    loadComponent: () => import('./shared/components/layout.component').then(m => m.LayoutComponent),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        canActivate: [protectedRouteGuard('/dashboard')],
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
      },
      {
        path: 'attendance',
        canActivate: [protectedRouteGuard('/attendance')],
        loadComponent: () => import('./features/attendance/attendance.component').then(m => m.AttendanceComponent),
      },
      {
        path: 'attendance/:id',
        canActivate: [protectedRouteGuard('/attendance')],
        loadComponent: () => import('./features/attendance/employee-attendance.component').then(m => m.EmployeeAttendanceComponent),
      },
      {
        path: 'tasks',
        canActivate: [protectedRouteGuard('/tasks')],
        loadComponent: () => import('./features/tasks/tasks.component').then(m => m.TasksComponent),
      },
      {
        path: 'timesheets',
        canActivate: [protectedRouteGuard('/timesheets')],
        loadComponent: () => import('./features/timesheets/timesheets.component').then(m => m.TimesheetsComponent),
      },
      {
        path: 'reports',
        canActivate: [protectedRouteGuard('/reports')],
        loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent),
      },
      {
        path: 'leaves',
        canActivate: [protectedRouteGuard('/leaves')],
        loadComponent: () => import('./features/leaves/leaves.component').then(m => m.LeavesComponent),
      },
      {
        path: 'holidays',
        canActivate: [protectedRouteGuard('/holidays')],
        loadComponent: () => import('./features/holidays/holidays.component').then(m => m.HolidaysComponent),
      },
      {
        path: 'employees',
        canActivate: [protectedRouteGuard('/employees')],
        loadComponent: () => import('./features/employees/employees.component').then(m => m.EmployeesComponent),
      },
      {
        path: 'profile',
        canActivate: [protectedRouteGuard('/profile')],
        loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent),
      },
      {
        path: 'settings',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent),
      },
    ],
  },
  { path: '**', redirectTo: '/dashboard' },
];
