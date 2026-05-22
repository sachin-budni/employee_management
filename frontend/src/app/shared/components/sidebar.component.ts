import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Building2, Calendar, ChevronLeft, ChevronRight, ClipboardCheck, ClipboardList, Clock, FileText, LayoutDashboard, LogOut, LucideAngularModule, Settings, Sparkles, User, Users } from 'lucide-angular';
import { ProtectedAppRoute } from '../../core/auth/route-access';
import { RouteAccessService } from '../../core/auth/route-access.service';

interface NavItem {
  label: string;
  route: ProtectedAppRoute;
  icon: any;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
    <aside
      class="bg-white border-r border-gray-200 transition-all duration-300 flex flex-col h-screen"
      [class.w-64]="!collapsed()"
      [class.w-[68px]]="collapsed()">

      <!-- Header -->
      <div class="flex items-center gap-3 px-4 py-5 border-b border-gray-100">
        @if (!collapsed()) {
          <div class="w-[210px] flex items-center justify-center flex-shrink-0">
            <img src="logo-new.png" alt="">
          </div>
        } @else {
          <div class="w-[40px] flex items-center justify-center flex-shrink-0">
            <img src="logo-title.png" alt="">
          </div>
        }
      </div>

      <!-- Navigation -->
      <nav class="flex-1 py-4 space-y-1 overflow-y-auto px-2">
        @for (item of filteredNavItems(); track item.route) {
          <a
            [routerLink]="item.route"
            routerLinkActive="bg-indigo-50 text-indigo-600 font-semibold"
            [routerLinkActiveOptions]="{ exact: item.route === '/dashboard' }"
            class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
            [class.justify-center]="collapsed()"
            [title]="collapsed() ? item.label : ''">
            <lucide-icon [img]="item.icon" [size]="20" class="flex-shrink-0"></lucide-icon>
            @if (!collapsed()) {
              <span>{{ item.label }}</span>
            }
          </a>
        }
        @if (auth.userRole() === 'Admin') {
          <a
            routerLink="/settings"
            routerLinkActive="bg-indigo-50 text-indigo-600 font-semibold"
            class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
            [class.justify-center]="collapsed()"
            [title]="collapsed() ? 'Settings' : ''">
            <lucide-icon [img]="settingsIcon" [size]="20" class="flex-shrink-0"></lucide-icon>
            @if (!collapsed()) {
              <span>Settings</span>
            }
          </a>
        }
      </nav>

      <!-- User Footer -->
      <div class="border-t border-gray-100 p-3">
        @if (!collapsed()) {
          <div class="flex items-center gap-3 px-2 py-2 mb-1">
            <div class="w-8 h-8 bg-indigo-500 text-white rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0">
              {{ getInitials() }}
            </div>
            <div class="min-w-0">
              <p class="text-sm font-medium text-gray-800 truncate">{{ auth.fullName() }}</p>
              <p class="text-xs text-gray-400">{{ auth.userRole() }}{{ auth.user()?.designation ? ' · ' + auth.user()!.designation : '' }}</p>
            </div>
          </div>
        }
        @if (!collapsed() && auth.user()?.manager) {
          <div class="flex items-center gap-2 px-3 py-2 mb-1 bg-indigo-50/50 rounded-lg">
            <div class="w-5 h-5 bg-indigo-100 text-indigo-500 rounded-full flex items-center justify-center flex-shrink-0">
              <lucide-icon [img]="userIcon" [size]="12"></lucide-icon>
            </div>
            <div class="min-w-0">
              <p class="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Reports To</p>
              <p class="text-xs font-semibold text-indigo-600 truncate">{{ auth.user()!.manager!.first_name }} {{ auth.user()!.manager!.last_name || '' }}</p>
            </div>
          </div>
        }
        <button
          (click)="auth.logout()"
          class="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-red-500 hover:bg-red-50 transition-colors"
          [class.justify-center]="collapsed()">
          <lucide-icon [img]="logOut" [size]="20" class="flex-shrink-0"></lucide-icon>
          @if (!collapsed()) {
            <span>Logout</span>
          }
        </button>
      </div>

      <!-- Collapse Toggle -->
      <button
        (click)="collapsed.set(!collapsed())"
        class="absolute top-5 -right-3 w-6 h-6 bg-white border border-gray-200 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-50 shadow-sm z-10">
        <lucide-icon [img]="collapsed() ? chevronRight : chevronLeft" [size]="14"></lucide-icon>
      </button>
    </aside>
  `,
  styles: [`
    :host { display: contents; }
    aside { position: relative; }
  `],
})
export class SidebarComponent {
  collapsed = signal(false);
  building = Building2;
  chevronLeft = ChevronLeft;
  chevronRight = ChevronRight;
  logOut = LogOut;
  settingsIcon = Settings;
  userIcon = User;
  private navItems: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: LayoutDashboard },
    { label: 'Attendance', route: '/attendance', icon: ClipboardCheck },
    { label: 'Modules', route: '/tasks', icon: ClipboardList },
    { label: 'Timesheets', route: '/timesheets', icon: Clock },
    { label: 'Reports', route: '/reports', icon: FileText },
    { label: 'Leaves / WFH', route: '/leaves', icon: Calendar },
    { label: 'Holidays', route: '/holidays', icon: Sparkles },
    { label: 'Employees', route: '/employees', icon: Users },
    { label: 'Profile', route: '/profile', icon: User },
  ];

  constructor(public auth: AuthService, private routeAccess: RouteAccessService) {
    void this.routeAccess.ensureLoaded();
  }

  filteredNavItems(): NavItem[] {
    const role = this.auth.userRole();
    if (!role) return [];
    return this.navItems.filter((item) => this.routeAccess.canAccess(item.route, role));
  }

  getInitials(): string {
    const user = this.auth.user();
    if (!user) return '?';
    const first = user.first_name?.[0] ?? '';
    const last = user.last_name?.[0] ?? '';
    return (first + last).toUpperCase() || '?';
  }
}
