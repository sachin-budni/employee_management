// File: frontend/src/app/features/dashboard/charts/task-completion-chart.component.ts
import { Component, Input, OnChanges } from '@angular/core';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';

@Component({
  selector: 'app-task-completion-chart',
  standalone: true,
  imports: [BaseChartDirective],
  template: `
    <div class="bg-white rounded-xl shadow-sm border p-6">
      <h3 class="text-lg font-semibold text-gray-800 mb-4">Task Completion</h3>
      @if (hasData()) {
        <canvas baseChart
          [data]="chartData"
          [options]="chartOptions"
          type="doughnut">
        </canvas>
      } @else {
        <p class="text-gray-400 text-center py-8">No tasks available</p>
      }
    </div>
  `,
})
export class TaskCompletionChartComponent implements OnChanges {
  @Input() pending = 0;
  @Input() inProgress = 0;
  @Input() completed = 0;

  chartData: ChartConfiguration<'doughnut'>['data'] = { labels: [], datasets: [] };
  chartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' },
    },
  };

  hasData(): boolean {
    return this.pending + this.inProgress + this.completed > 0;
  }

  ngOnChanges(): void {
    this.chartData = {
      labels: ['Pending', 'In Progress', 'Completed'],
      datasets: [{
        data: [this.pending, this.inProgress, this.completed],
        backgroundColor: ['#eab308', '#3b82f6', '#22c55e'],
        borderWidth: 0,
      }],
    };
  }
}
