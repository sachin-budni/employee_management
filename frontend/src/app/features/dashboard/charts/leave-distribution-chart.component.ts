// File: frontend/src/app/features/dashboard/charts/leave-distribution-chart.component.ts
import { Component, Input, OnChanges } from '@angular/core';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';

@Component({
  selector: 'app-leave-distribution-chart',
  standalone: true,
  imports: [BaseChartDirective],
  template: `
    <div class="bg-white rounded-xl shadow-sm border p-6">
      <h3 class="text-lg font-semibold text-gray-800 mb-4">Leave Distribution</h3>
      @if (labels.length > 0) {
        <canvas baseChart
          [data]="chartData"
          [options]="chartOptions"
          type="bar">
        </canvas>
      } @else {
        <p class="text-gray-400 text-center py-8">No leave data</p>
      }
    </div>
  `,
})
export class LeaveDistributionChartComponent implements OnChanges {
  @Input() labels: string[] = [];
  @Input() leaveData: number[] = [];

  chartData: ChartConfiguration<'bar'>['data'] = { labels: [], datasets: [] };
  chartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      y: { beginAtZero: true, ticks: { stepSize: 1 } },
    },
  };

  ngOnChanges(): void {
    this.chartData = {
      labels: this.labels,
      datasets: [{
        data: this.leaveData,
        backgroundColor: ['#f59e0b', '#ef4444', '#3b82f6', '#ec4899', '#8b5cf6', '#6b7280', '#10b981'],
        borderRadius: 6,
      }],
    };
  }
}
