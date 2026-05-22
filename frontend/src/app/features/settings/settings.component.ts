import { Component, OnInit, signal } from '@angular/core';
import { RouteAccessService } from '../../core/auth/route-access.service';
import { ALL_USER_ROLES, ProtectedAppRoute, RouteRoleAccessMap } from '../../core/auth/route-access';
import { ToastService } from '../../shared/components/toast.service';
import type { UserRole } from '../../core/models/user.model';
import { LucideAngularModule, Shield } from 'lucide-angular';

const ROUTE_LABELS: Record<ProtectedAppRoute, string> = {
  '/dashboard': 'Dashboard',
  '/attendance': 'Attendance',
  '/tasks': 'Modules',
  '/timesheets': 'Timesheets',
  '/reports': 'Reports',
  '/leaves': 'Leaves',
  '/holidays': 'Holidays',
  '/employees': 'Employees',
  '/profile': 'Profile',
};

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <div class="max-w-4xl mx-auto space-y-6">
      <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div class="flex items-center gap-3 mb-6 pb-6 border-b border-gray-100">
          <div class="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <lucide-icon [img]="shieldIcon" [size]="20" class="text-indigo-600"></lucide-icon>
          </div>
          <div>
            <h2 class="text-lg font-semibold text-gray-800">Page Access Control</h2>
            <p class="text-sm text-gray-500">Configure which roles can access each page</p>
          </div>
        </div>

        @if (localAccess()) {
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-gray-100">
                  <th class="text-left py-3 pr-6 font-medium text-gray-500 uppercase tracking-wider text-xs w-44">Page</th>
                  @for (role of roles; track role) {
                    <th class="py-3 px-4 font-medium text-gray-500 uppercase tracking-wider text-xs text-center">{{ role }}</th>
                  }
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-50">
                @for (route of routes; track route) {
                  <tr class="hover:bg-gray-50 transition-colors">
                    <td class="py-3.5 pr-6 font-medium text-gray-800">{{ routeLabels[route] }}</td>
                    @for (role of roles; track role) {
                      <td class="py-3.5 px-4 text-center">
                        <input
                          type="checkbox"
                          [checked]="isChecked(route, role)"
                          (change)="toggle(route, role)"
                          class="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="mt-6 flex justify-end">
            <button
              (click)="save()"
              [disabled]="saving()"
              class="px-5 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
              {{ saving() ? 'Saving...' : 'Save Changes' }}
            </button>
          </div>
        } @else {
          <div class="flex items-center justify-center py-12 text-gray-400 text-sm">Loading...</div>
        }
      </div>
    </div>
  `,
})
export class SettingsComponent implements OnInit {
  readonly shieldIcon = Shield;
  readonly routes = Object.keys(ROUTE_LABELS) as ProtectedAppRoute[];
  readonly roles = ALL_USER_ROLES;
  readonly routeLabels = ROUTE_LABELS;

  localAccess = signal<RouteRoleAccessMap | null>(null);
  saving = signal(false);

  constructor(
    private routeAccessService: RouteAccessService,
    private toast: ToastService,
  ) { }

  async ngOnInit(): Promise<void> {
    await this.routeAccessService.ensureLoaded();
    const current = this.routeAccessService.routeAccess();
    const copy = {} as RouteRoleAccessMap;
    for (const route of this.routes) {
      copy[route] = [...current[route]];
    }
    this.localAccess.set(copy);
  }

  isChecked(route: ProtectedAppRoute, role: UserRole): boolean {
    const access = this.localAccess();
    return !!access && access[route].includes(role);
  }

  toggle(route: ProtectedAppRoute, role: UserRole): void {
    const access = this.localAccess();
    if (!access) return;
    const copy = { ...access };
    const roles = [...copy[route]];
    const idx = roles.indexOf(role);
    if (idx >= 0) {
      roles.splice(idx, 1);
    } else {
      roles.push(role);
    }
    copy[route] = roles;
    this.localAccess.set(copy);
  }

  async save(): Promise<void> {
    const access = this.localAccess();
    if (!access) return;
    this.saving.set(true);
    try {
      await this.routeAccessService.updateRouteAccess(access);
      this.toast.success('Page access updated successfully');
    } catch {
      this.toast.error('Failed to update page access');
    } finally {
      this.saving.set(false);
    }
  }
}
