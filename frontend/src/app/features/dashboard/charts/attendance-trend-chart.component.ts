// File: frontend/src/app/features/dashboard/charts/attendance-trend-chart.component.ts
import { Component, Input, OnChanges } from '@angular/core';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';

@Component({
  selector: 'app-attendance-trend-chart',
  standalone: true,
  imports: [BaseChartDirective],
  template: `
    <div class="bg-white rounded-xl shadow-sm border p-6">
      <h3 class="text-lg font-semibold text-gray-800 mb-4">Attendance Trend (Last 30 Days)</h3>
      @if (labels.length > 0) {
        <canvas baseChart
          [data]="chartData"
          [options]="chartOptions"
          type="line">
        </canvas>
      } @else {
        <p class="text-gray-400 text-center py-8">No data available</p>
      }
    </div>
  `,
})
export class AttendanceTrendChartComponent implements OnChanges {
  @Input() labels: string[] = [];
  @Input() presentData: number[] = [];
  @Input() absentData: number[] = [];

  chartData: ChartConfiguration<'line'>['data'] = { labels: [], datasets: [] };
  chartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' },
    },
    scales: {
      y: { beginAtZero: true, ticks: { stepSize: 1 } },
    },
  };

  ngOnChanges(): void {
    this.chartData = {
      labels: this.labels,
      datasets: [
        {
          label: 'Present',
          data: this.presentData,
          borderColor: '#22c55e',
          backgroundColor: 'rgba(34,197,94,0.1)',
          fill: true,
          tension: 0.4,
        },
        {
          label: 'Absent',
          data: this.absentData,
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239,68,68,0.1)',
          fill: true,
          tension: 0.4,
        },
      ],
    };
  }
}
