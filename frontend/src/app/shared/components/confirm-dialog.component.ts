import { Component, Input, Output, EventEmitter } from '@angular/core';
import { AlertTriangle, LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    @if (visible) {
      <div class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto py-10">
        <div class="absolute inset-0 bg-black/50 backdrop-blur-sm" (click)="onCancel()"></div>
        <div class="relative bg-white rounded-xl shadow-2xl p-6 max-w-md w-full mx-4 animate-in">
          <!-- Warning Icon -->
          <div class="flex justify-center mb-4">
            <div class="w-12 h-12 rounded-full flex items-center justify-center"
              [class]="confirmType === 'danger' ? 'bg-red-100' : 'bg-indigo-100'">
              <lucide-icon [img]="alertTriangle" [size]="24"
                [class]="confirmType === 'danger' ? 'text-red-600' : 'text-indigo-600'"></lucide-icon>
            </div>
          </div>
          <h3 class="text-lg font-semibold text-gray-900 text-center">{{ title }}</h3>
          <p class="mt-2 text-sm text-gray-500 text-center">{{ message }}</p>
          <div class="mt-6 flex gap-3">
            <button
              (click)="onCancel()"
              class="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
              Cancel
            </button>
            <button
              (click)="onConfirm()"
              class="flex-1 px-4 py-2.5 text-sm font-medium text-white rounded-lg transition-colors"
              [class]="confirmType === 'danger' ? 'bg-red-600 hover:bg-red-700' : 'bg-indigo-600 hover:bg-indigo-700'">
              {{ confirmText }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  @Input() visible = false;
  @Input() title = 'Confirm';
  @Input() message = 'Are you sure?';
  @Input() confirmText = 'Confirm';
  @Input() confirmType: 'primary' | 'danger' = 'primary';
  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();
  alertTriangle = AlertTriangle;

  onConfirm(): void {
    this.confirmed.emit();
  }

  onCancel(): void {
    this.cancelled.emit();
  }
}
