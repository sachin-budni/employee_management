import { Component } from '@angular/core';
import { ToastService } from './toast.service';
import { AlertTriangle, CheckCircle2, Info, LucideAngularModule, X, XCircle } from 'lucide-angular';

@Component({
  selector: 'app-toasts',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <div class="fixed top-4 right-4 z-[100] space-y-2 max-w-sm">
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="flex items-start gap-3 p-4 rounded-lg shadow-lg border text-sm animate-slide-in"
          [class]="getToastClass(toast.type)"
          (click)="toastService.remove(toast.id)">
          <lucide-icon [img]="getIconName(toast.type)" [size]="20" class="flex-shrink-0 mt-0.5"></lucide-icon>
          <div class="flex-1 min-w-0">
            <p class="font-medium">{{ getTitle(toast.type) }}</p>
            <p class="text-sm mt-0.5 opacity-90">{{ toast.message }}</p>
          </div>
          <button class="flex-shrink-0 opacity-60 hover:opacity-100">
            <lucide-icon [img]="x" [size]="16"></lucide-icon>
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastComponent {
  x = X;
  constructor(public toastService: ToastService) { }

  getToastClass(type: string): string {
    const map: Record<string, string> = {
      success: 'bg-green-50 border-green-200 text-green-800',
      error: 'bg-red-50 border-red-200 text-red-800',
      warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
      info: 'bg-blue-50 border-blue-200 text-blue-800',
    };
    return map[type] || map['info'];
  }

  getTitle(type: string): string {
    const map: Record<string, string> = {
      success: 'Success',
      error: 'Error',
      warning: 'Warning',
      info: 'Info',
    };
    return map[type] || 'Info';
  }

  getIconName(type: string): any {
    const map: Record<string, any> = {
      success: CheckCircle2,
      error: XCircle,
      warning: AlertTriangle,
      info: Info,
    };
    return map[type] || Info;
  }
}
