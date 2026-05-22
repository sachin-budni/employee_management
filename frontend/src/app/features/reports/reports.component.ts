import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, signal, viewChild } from '@angular/core';
import {
  ClipboardCheck,
  Clock,
  Download,
  LoaderCircle,
  LucideAngularModule,
  RefreshCw,
} from 'lucide-angular';
import { AttendanceReportComponent } from './components/attendance-report.component';
import { TimesheetReportComponent } from './components/timesheet-report.component';

type ReportTab = 'attendance' | 'timesheets';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    CommonModule,
    LucideAngularModule,
    AttendanceReportComponent,
    TimesheetReportComponent,
  ],
  templateUrl: './reports.component.html',
  styles: [`
    :host {
      display: block;
      font-family: inherit;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportsComponent {
  readonly activeTab = signal<ReportTab>('attendance');

  readonly attendanceIcon = ClipboardCheck;
  readonly timesheetIcon = Clock;
  readonly downloadIcon = Download;
  readonly loaderIcon = LoaderCircle;
  readonly refreshIcon = RefreshCw;

  // Query the active child component reactively
  readonly activeReportComponent = viewChild<any>('activeReportComponent');

  // Reactively track state from active child component
  readonly loading = computed(() => this.activeReportComponent()?.loading() ?? false);
  readonly exporting = computed(() => this.activeReportComponent()?.exporting() ?? false);
  readonly totalEntries = computed(() => this.activeReportComponent()?.totalEntries() ?? 0);

  setActiveTab(tab: ReportTab): void {
    if (this.activeTab() === tab) {
      return;
    }
    this.activeTab.set(tab);
  }

  refresh(): void {
    this.activeReportComponent()?.refresh();
  }

  exportReport(): void {
    this.activeReportComponent()?.exportReport();
  }
}
