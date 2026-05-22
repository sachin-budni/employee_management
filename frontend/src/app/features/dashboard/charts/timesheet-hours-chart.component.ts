// File: frontend/src/app/features/dashboard/charts/timesheet-hours-chart.component.ts
import { Component, Input, OnChanges } from '@angular/core';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';

@Component({
  selector: 'app-timesheet-hours-chart',
  standalone: true,
  imports: [BaseChartDirective],
  template: `
    <div class="bg-white rounded-xl shadow-sm border p-6">
      <h3 class="text-lg font-semibold text-gray-800 mb-4">Hours Logged This Week</h3>
      @if (labels.length > 0) {
        <canvas baseChart
          [data]="chartData"
          [options]="chartOptions"
          type="bar">
        </canvas>
      } @else {
        <p class="text-gray-400 text-center py-8">No timesheet data</p>
      }
    </div>
  `,
})
export class TimesheetHoursChartComponent implements OnChanges {
  @Input() labels: string[] = [];
  @Input() hoursData: number[] = [];

  chartData: ChartConfiguration<'bar'>['data'] = { labels: [], datasets: [] };
  chartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      y: { beginAtZero: true, title: { display: true, text: 'Hours' } },
    },
  };

  ngOnChanges(): void {
    this.chartData = {
      labels: this.labels,
      datasets: [{
        data: this.hoursData,
        backgroundColor: '#6366f1',
        borderRadius: 6,
      }],
    };
  }
}
