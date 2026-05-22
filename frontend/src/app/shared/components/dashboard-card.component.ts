import { Component, computed, input } from '@angular/core';
import { Info, LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-dashboard-card',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-medium text-gray-500">{{ title() }}</p>
          <p class="text-3xl font-bold text-gray-900 mt-1">{{ value() }}</p>
          @if (trend() !== null) {
            <p class="text-sm mt-2" [class]="trend()! >= 0 ? 'text-green-600' : 'text-red-600'">
              {{ trend()! >= 0 ? '+' : '' }}{{ trend() }}% from last period
            </p>
          }
        </div>
        <div class="w-14 h-14 rounded-xl flex items-center justify-center"
          [class]="colorClass()">
          <lucide-icon [img]="icon()" [size]="28"></lucide-icon>
        </div>
      </div>
    </div>
  `,
})
export class DashboardCardComponent {
  title = input<string>('');
  value = input<string | number>(0);
  icon = input<any>(Info);
  trend = input<number | null>(null);
  color = input<'blue' | 'green' | 'red' | 'yellow' | 'purple'>('blue');

  colorClass = computed(() => {
    const map: Record<string, string> = {
      blue: 'bg-blue-100 text-blue-600',
      green: 'bg-green-100 text-green-600',
      red: 'bg-red-100 text-red-600',
      yellow: 'bg-yellow-100 text-yellow-600',
      purple: 'bg-purple-100 text-purple-600',
    };
    return map[this.color()];
  });
}
