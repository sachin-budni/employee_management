import { Component } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { filter } from 'rxjs';
import { signal } from '@angular/core';

@Component({
  selector: 'app-topbar',
  standalone: true,
  template: `
    <header class="bg-white border-b border-gray-200 px-6 h-16 flex items-center justify-between shadow-sm">
      <!-- Left: Page Title -->
      <div>
        <h1 class="text-xl font-semibold text-gray-800">{{ pageTitle() }}</h1>
      </div>

      <!-- Right: User Info -->
      <div class="flex items-center gap-4">
        <span class="text-sm text-gray-500 hidden md:block">Hello, {{ auth.fullName() }}</span>

        <!-- <div class="flex items-center gap-3">
          <div class="w-9 h-9 bg-indigo-500 text-white rounded-full flex items-center justify-center text-sm font-semibold">
            {{ getInitials() }}
          </div>
          <div class="hidden md:block">
            <p class="text-sm font-medium text-gray-700 leading-tight">{{ auth.fullName() }}</p>
            <p class="text-xs text-gray-400">{{ auth.userRole() }}{{ auth.user()?.designation ? ' · ' + auth.user()!.designation : '' }}</p>
          </div>
        </div> -->
      </div>
    </header>
  `,
})
export class TopBarComponent {
  pageTitle = signal('Dashboard');

  private routeTitles: Record<string, string> = {
    '/dashboard': 'Dashboard',
    '/attendance': 'Attendance Management',
    '/tasks': 'Task Management',
    '/timesheets': 'Timesheets',
    '/reports': 'Reports',
    '/leaves': 'Leave Management',
    '/holidays': 'Holiday Calendar',
    '/employees': 'Employee Management',
    '/profile': 'My Profile',
    '/unauthorized': 'Access Denied',
  };

  constructor(public auth: AuthService, private router: Router) {
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event) => {
      const url = (event as NavigationEnd).urlAfterRedirects || (event as NavigationEnd).url;
      this.pageTitle.set(this.routeTitles[url] || 'Dashboard');
    });
    // Set initial title
    const current = this.router.url;
    if (this.routeTitles[current]) {
      this.pageTitle.set(this.routeTitles[current]);
    }
  }

  getInitials(): string {
    const user = this.auth.user();
    if (!user) return '?';
    const first = user.first_name?.[0] ?? '';
    const last = user.last_name?.[0] ?? '';
    return (first + last).toUpperCase() || '?';
  }
}
