import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { AttendanceService } from '../../core/services/attendance.service';
import { UserService } from '../../core/services/user.service';
import { ToastService } from '../../shared/components/toast.service';
import { OfficeSettingsService, OfficeSettings } from '../../core/services/office-settings.service';
import { RouteAccessService } from '../../core/auth/route-access.service';
import { DataTableComponent, TableColumn, TableAction } from '../../shared/components/data-table.component';
import { Eye } from 'lucide-angular';

interface Stat {
  label: string;
  value: string;
  trend?: string;
  trendUp?: boolean;
  subtext?: string;
}

@Component({
  selector: 'app-attendance',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, DataTableComponent],
  templateUrl: './attendance.component.html',
  styles: [`
    :host {
      display: block;
      font-family: inherit;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceComponent implements OnInit {
  readonly showBatchUpdate = signal(false);
  readonly showSettingsModal = signal(false);
  readonly officeSettings = signal<OfficeSettings | null>(null);
  readonly savingSettings = signal(false);

  readonly attendanceForm: FormGroup;
  readonly settingsForm: FormGroup;

  readonly columns: TableColumn[] = [
    { key: 'employee_id', label: 'Emp ID', sortable: true },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'email', label: 'Email', sortable: true },
    { key: 'role', label: 'Role', type: 'badge' },
    // { key: 'department', label: 'Department' },
    { key: 'work_location', label: 'Location', type: 'badge' },
  ];

  readonly tableActions: TableAction[] = [
    { label: '', action: 'view-attendance', icon: Eye, color: 'blue' },
  ];

  readonly employees = computed(() => {
    return this.userService.users().map(u => ({
      ...u,
      name: `${u.first_name}${u.last_name ? ' ' + u.last_name : ''}`,
    }));
  });

  readonly dailyStats = computed<Stat[]>(() => {
    const report = this.attendanceService.todayReport();
    if (!report) return [];

    const cards: Stat[] = [
      { label: 'ON DUTY TODAY', value: (report.present + report.late + report.half_day).toLocaleString(), subtext: 'Current' },
      { label: 'LATE ARRIVALS', value: report.late.toLocaleString(), subtext: 'Today' },
    ];

    if (this.canAccessLeaves()) {
      cards.push({ label: 'ON LEAVE', value: report.on_leave.toLocaleString(), subtext: 'Active' });
    }

    cards.push({ label: 'ABSENT', value: report.absent.toLocaleString(), subtext: 'Today' });
    return cards;
  });

  readonly performanceStats = computed<Stat[]>(() => {
    const summary = this.attendanceService.analyticsSummary();
    if (!summary) return [];

    const monthlyExpected = summary.expected_hours || 0;
    const monthlyWfh = summary.wfh_hours || 0;
    const wfhCount = summary.wfh_count || 0;
    const monthlyOffice = summary.actual_hours || 0;
    const monthlyLeaves = summary.leave_hours || 0;
    const leaveCount = summary.leave_count || 0;
    const monthlyLeakage = summary.leakage_hours || 0;

    return [
      { label: 'EXPECTED HOURS', value: this.formatHHMM(monthlyExpected), subtext: 'Scheduled' },
      { label: 'OFFICE HOURS', value: this.formatHHMM(monthlyOffice), subtext: 'In-office' },
      { label: 'WFH HOURS', value: this.formatHHMM(monthlyWfh), subtext: `${wfhCount} days` },
      { label: 'LEAVES TAKEN', value: this.formatHHMM(monthlyLeaves), subtext: `${leaveCount} days` },
      { label: 'LEAKAGE HOURS', value: this.formatHHMM(monthlyLeakage), subtext: 'Deficit' },
    ];
  });

  constructor(
    private readonly fb: FormBuilder,
    public readonly attendanceService: AttendanceService,
    public readonly auth: AuthService,
    public readonly userService: UserService,
    private readonly toast: ToastService,
    public readonly officeSettingsService: OfficeSettingsService,
    private readonly routeAccess: RouteAccessService,
    private readonly router: Router,
  ) {
    this.attendanceForm = this.fb.group({
      employee_id: ['', Validators.required],
      notes: [''],
    });

    this.settingsForm = this.fb.group({
      check_in_time: ['09:00', Validators.required],
      check_out_time: ['18:00', Validators.required],
      late_threshold_minutes: [15, [Validators.required, Validators.min(0), Validators.max(120)]],
    });
  }

  ngOnInit(): void {
    if (!this.canViewAll()) {
      this.router.navigate(['/attendance', 'me']);
      return;
    }

    this.userService.getAll().subscribe({ error: () => this.toast.error('Failed to load employees') });
    this.attendanceService.getReport().subscribe({ error: () => this.toast.error('Failed to load attendance report') });
    this.attendanceService.getAnalyticsSummary().subscribe();
    this.officeSettingsService.get().subscribe({
      next: (s) => this.officeSettings.set(s),
      error: () => { },
    });
  }

  canViewAll(): boolean {
    return this.auth.hasRole(['HR', 'Super Manager', 'Manager', 'Admin', 'Reception']);
  }

  canBatchUpdate(): boolean {
    return this.auth.hasRole(['HR', 'Admin', 'Reception']);
  }

  canManageSettings(): boolean {
    return this.auth.hasRole(['HR', 'Admin']);
  }

  canAccessLeaves(): boolean {
    return this.routeAccess.canAccess('/leaves', this.auth.userRole());
  }

  openSettingsModal(): void {
    const s = this.officeSettings();
    if (s) this.settingsForm.patchValue(s);
    this.showSettingsModal.set(true);
  }

  saveSettings(): void {
    if (this.settingsForm.invalid) return;
    this.savingSettings.set(true);
    this.officeSettingsService.update(this.settingsForm.value).subscribe({
      next: (s) => {
        this.officeSettings.set(s);
        this.savingSettings.set(false);
        this.showSettingsModal.set(false);
        this.toast.success('Office timings updated');
      },
      error: (err) => {
        this.savingSettings.set(false);
        this.toast.error(err.error?.detail || 'Failed to update settings');
      },
    });
  }

  submitAttendanceUpdate(action: 'checkIn' | 'checkOut'): void {
    if (this.attendanceForm.invalid) {
      this.attendanceForm.markAllAsTouched();
      return;
    }

    const payload = {
      employee_id: this.attendanceForm.get('employee_id')?.value,
      notes: this.attendanceForm.get('notes')?.value || undefined,
    };

    const request$ = action === 'checkIn' ? this.attendanceService.checkIn(payload) : this.attendanceService.checkOut(payload);
    request$.subscribe({
      next: () => {
        this.toast.success(action === 'checkIn' ? 'Check-in recorded successfully' : 'Check-out recorded successfully');
        this.attendanceForm.reset();
        this.showBatchUpdate.set(false);
        this.attendanceService.getReport().subscribe();
      },
      error: (error) => this.toast.error(error.error?.detail || (action === 'checkIn' ? 'Check-in failed' : 'Check-out failed')),
    });
  }

  onTableAction(event: { action: string; row: any }): void {
    if (event.action === 'view-attendance') {
      this.router.navigate(['/attendance', event.row.id]);
    }
  }

  onSearchChange(term: string): void {
    this.userService.getAll({ search: term }).subscribe();
  }

  private formatHHMM(decimalHours: number): string {
    const totalMinutes = Math.round(decimalHours * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours.toString().padStart(2, '0')}h ${minutes.toString().padStart(2, '0')}m`;
  }
}
