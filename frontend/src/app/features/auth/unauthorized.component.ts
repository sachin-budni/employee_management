import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { LucideAngularModule, ShieldAlert } from 'lucide-angular';

@Component({
  selector: 'app-unauthorized',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  template: `
    <div class="min-h-screen flex items-center justify-center bg-gray-50">
      <div class="text-center">
        <div class="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
          <lucide-icon [img]="shieldAlert" [size]="32" class="text-red-400"></lucide-icon>
        </div>
        <h1 class="text-3xl font-bold text-gray-800">Access Denied</h1>
        <p class="text-gray-500 mt-2">You don't have permission to access this page.</p>
        <div class="mt-6 space-y-3">
          <a routerLink="/dashboard"
            class="inline-block px-6 py-2.5 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors">
            Go to Dashboard
          </a>
          <div>
            <button (click)="auth.logout()"
              class="text-sm text-gray-400 hover:text-gray-600 transition-colors">
              Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class UnauthorizedComponent {
  shieldAlert = ShieldAlert;

  constructor(public auth: AuthService) {}
}
