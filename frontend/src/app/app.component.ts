// File: frontend/src/app/app.component.ts
import { Component, signal, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastComponent } from './shared/components/toast.component';
import { AuthService } from './core/auth/auth.service';
import { RouteAccessService } from './core/auth/route-access.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ToastComponent],
  template: `
    @if (loading()) {
      <div class="flex h-screen items-center justify-center bg-gray-50">
        <div class="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-600"></div>
      </div>
    } @else {
      <router-outlet />
    }
    <app-toasts />
  `,
})
export class AppComponent implements OnInit {
  loading = signal(true);

  constructor(public auth: AuthService, private routeAccess: RouteAccessService) {}

  async ngOnInit() {
    await this.auth.ready;
    if (this.auth.loggedIn()) {
      await this.routeAccess.ensureLoaded();
    }
    this.loading.set(false);
  }
}
