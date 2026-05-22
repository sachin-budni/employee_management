import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { AttendanceStatus, AttendanceAnalyticsSummary } from '../../core/models/attendance.model';
import { AttendanceService } from '../../core/services/attendance.service';
import { UserService } from '../../core/services/user.service';
import { ToastService } from '../../shared/components/toast.service';
import { OfficeSettingsService, OfficeSettings } from '../../core/services/office-settings.service';
import { RouteAccessService } from '../../core/auth/route-access.service';

interface FilterValues {
  start_date: string;
  end_date: string;
  status: string;
}

interface AttendanceRow {
  id: number;
  employeeId: string;
  name: string;
  avatarUrl: string | null;
  avatarGradient: string;
  initials: string;
  department: string;
  workLocation: string;
  date: string;
  displayDate: string;
  checkIn: string;
  checkOut: string;
  status: AttendanceStatus;
  statusLabel: string;
  hours: number;
  hoursLabel: string;
}

interface Stat {
  label: string;
  value: string;
  trend?: string;
  trendUp?: boolean;
  subtext?: string;
}

import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-employee-attendance',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  templateUrl: './employee-attendance.component.html',
  styles: [`
    :host {
      display: block;
      font-family: inherit;
    }

    input[type="date"]::-webkit-calendar-picker-indicator {
      filter: invert(0.4) sepia(1) saturate(5) hue-rotate(200deg);
      cursor: pointer;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeAttendanceComponent implements OnInit {
  readonly pageSize = 10;
  readonly statusOptions = [
    { value: '', label: 'All Status' },
    { value: 'Present', label: 'Present' },
    { value: 'Late', label: 'Late' },
    { value: 'HalfDay', label: 'Half Day' },
    { value: 'OnLeave', label: 'On Leave' },
    { value: 'Absent', label: 'Absent' },
  ];

  readonly showBatchUpdate = signal(false);
  readonly showSettingsModal = signal(false);
  readonly exportingExcel = signal(false);
  readonly page = signal(1);
  readonly appliedFilters = signal<FilterValues>(this.emptyFilters());
  readonly filtersActive = computed(() => {
    const filters = this.appliedFilters();
    return filters.start_date !== this.getDefaultStartDate() ||
      filters.end_date !== this.getDefaultEndDate() ||
      !!filters.status;
  });
  readonly officeSettings = signal<OfficeSettings | null>(null);
  readonly savingSettings = signal(false);
  readonly individualSummary = signal<AttendanceAnalyticsSummary | null>(null);

  readonly attendanceForm: FormGroup;
  readonly filterForm: FormGroup;
  readonly settingsForm: FormGroup;

  readonly rows = computed<AttendanceRow[]>(() => {
    const userMap = new Map(this.userService.users().map((user) => [user.id, user]));
    const currentUser = this.auth.user();

    return this.attendanceService.records().map((record) => {
      const user = userMap.get(record.user_id) || (currentUser?.id === record.user_id ? currentUser : null);
      return {
        id: record.id,
        employeeId: user?.employee_id || `#${record.user_id}`,
        name: user ? `${user.first_name} ${user.last_name ?? ''}`.trim() : 'Unknown Employee',
        avatarUrl: user?.avatar_url || null,
        avatarGradient: this.avatarGradient(record.user_id),
        initials: this.initialsFor(user?.first_name, user?.last_name),
        department: user?.department || 'General',
        workLocation: record.work_location || '',
        date: record.date,
        displayDate: this.formatDate(record.date),
        checkIn: this.formatTime(record.check_in),
        checkOut: this.formatTime(record.check_out),
        status: record.status,
        statusLabel: this.statusText(record.status),
        hours: record.work_hours ?? 0,
        hoursLabel: this.formatHHMM(record.work_hours ?? 0),
      };
    });
  });

  readonly filteredRows = computed(() => {
    const filters = this.appliedFilters();
    return this.rows().filter((row) => {
      const matchesStart = !filters.start_date || row.date >= filters.start_date;
      const matchesEnd = !filters.end_date || row.date <= filters.end_date;
      const matchesStatus = !filters.status || row.status === filters.status;
      return matchesStart && matchesEnd && matchesStatus;
    });
  });

  readonly totalEntries = computed(() => this.filteredRows().length);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalEntries() / this.pageSize)));
  readonly currentPage = computed(() => Math.min(this.page(), this.totalPages()));
  readonly showingFrom = computed(() => this.totalEntries() ? (this.currentPage() - 1) * this.pageSize + 1 : 0);
  readonly showingTo = computed(() => Math.min(this.currentPage() * this.pageSize, this.totalEntries()));

  readonly paginatedRows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredRows().slice(start, start + this.pageSize);
  });

  readonly pageItems = computed<(number | '...')[]>(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);

    const items: (number | '...')[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    if (start > 2) items.push('...');
    for (let value = start; value <= end; value += 1) items.push(value);
    if (end < total - 1) items.push('...');
    items.push(total);
    return items;
  });

  readonly canAccessLeaves = computed(() => this.routeAccess.canAccess('/leaves', this.auth.userRole()));

  readonly stats = computed<Stat[]>(() => {
    const summary = this.individualSummary();
    if (!summary) return [];

    const expectedHours = summary.expected_hours || 0;
    const wfhHours = summary.wfh_hours || 0;
    const wfhCount = summary.wfh_count || 0;
    const officeHours = summary.actual_hours || 0;
    const leaveHours = summary.leave_hours || 0;
    const leaveCount = summary.leave_count || 0;
    const leakageHours = summary.leakage_hours || 0;

    return [
      { label: 'EXPECTED HOURS', value: this.formatHHMM(expectedHours), subtext: 'Scheduled' },
      { label: 'OFFICE HOURS', value: this.formatHHMM(officeHours), subtext: 'In-office' },
      { label: 'WFH HOURS', value: this.formatHHMM(wfhHours), subtext: `${wfhCount} days` },
      { label: 'LEAVES TAKEN', value: this.formatHHMM(leaveHours), subtext: `${leaveCount} days` },
      { label: 'LEAKAGE HOURS', value: this.formatHHMM(leakageHours), subtext: 'Deficit' },
    ];
  });

  readonly employeeName = computed(() => {
    const id = this.route.snapshot.paramMap.get('id');
    if (id === 'me') return `${this.auth.user()?.first_name} ${this.auth.user()?.last_name || ''}`.trim();
    const user = this.userService.users().find(u => u.id === Number(id));
    return user ? `${user.first_name} ${user.last_name || ''}`.trim() : 'Employee';
  });

  constructor(
    private readonly fb: FormBuilder,
    public readonly attendanceService: AttendanceService,
    public readonly auth: AuthService,
    public readonly userService: UserService,
    private readonly toast: ToastService,
    public readonly officeSettingsService: OfficeSettingsService,
    private readonly routeAccess: RouteAccessService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
  ) {
    this.attendanceForm = this.fb.group({
      employee_id: ['', Validators.required],
      notes: [''],
    });

    this.filterForm = this.fb.group({
      start_date: [this.getDefaultStartDate()],
      end_date: [this.getDefaultEndDate()],
      status: [''],
    });

    this.settingsForm = this.fb.group({
      check_in_time: ['09:00', Validators.required],
      check_out_time: ['18:00', Validators.required],
      late_threshold_minutes: [15, [Validators.required, Validators.min(0), Validators.max(120)]],
    });
  }

  ngOnInit(): void {
    if (this.canViewAll()) {
      this.userService.getAll().subscribe({ error: () => this.toast.error('Failed to load employees') });
    }
    const filters = this.appliedFilters();
    this.fetchAttendance(filters);
    if (this.canViewAll()) {
      this.attendanceService.getReport(filters).subscribe({ error: () => this.toast.error('Failed to load attendance report') });
    }

    // Load analytics summary for the performance cards
    const routeId = this.route.snapshot.paramMap.get('id');
    const analyticsParams: any = {
      start_date: filters.start_date || '',
      end_date: filters.end_date || '',
    };
    // Only pass user_id if viewing a specific employee (not 'me')
    if (routeId && routeId !== 'me') {
      analyticsParams.user_id = routeId;
    }
    this.attendanceService.getAnalyticsSummary(analyticsParams).subscribe({
      next: (summary) => this.individualSummary.set(summary),
    });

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

  openSettingsModal(): void {
    const s = this.officeSettings();
    if (s) {
      this.settingsForm.patchValue(s);
    }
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

  applyFilters(): void {
    const filters = this.readFilters();
    this.appliedFilters.set(filters);
    this.page.set(1);
    this.fetchAttendance(filters);
    this.refreshAnalytics(filters);
  }

  clearFilters(): void {
    const empty = this.emptyFilters();
    this.filterForm.reset(empty);
    this.appliedFilters.set(empty);
    this.page.set(1);
    this.fetchAttendance(empty);
    this.refreshAnalytics(empty);
    if (this.canViewAll()) this.attendanceService.getReport().subscribe();
  }

  private refreshAnalytics(filters: FilterValues): void {
    const routeId = this.route.snapshot.paramMap.get('id');
    const params: any = {
      start_date: filters.start_date || '',
      end_date: filters.end_date || '',
    };
    if (routeId && routeId !== 'me') {
      params.user_id = routeId;
    }
    this.attendanceService.getAnalyticsSummary(params).subscribe({
      next: (summary) => this.individualSummary.set(summary),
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
        this.fetchAttendance(this.appliedFilters());
        if (this.canViewAll() && !this.filtersActive()) this.attendanceService.getReport().subscribe();
      },
      error: (error) => this.toast.error(error.error?.detail || (action === 'checkIn' ? 'Check-in failed' : 'Check-out failed')),
    });
  }

  exportPdf(): void {
    if (typeof window !== 'undefined') window.print();
  }

  exportExcel(): void {
    const filters = this.appliedFilters();
    const params = this.queryParams(filters) || {};
    const employeeId = this.route.snapshot.paramMap.get('id');
    if (employeeId && employeeId !== 'me') {
      params['user_id'] = employeeId;
    }
    this.exportingExcel.set(true);
    this.attendanceService.exportExcel(params).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `attendance_${new Date().toISOString().split('T')[0]}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
        this.exportingExcel.set(false);
      },
      error: () => {
        this.toast.error('Failed to export Excel file');
        this.exportingExcel.set(false);
      },
    });
  }

  goToPage(pageNumber: number): void {
    if (pageNumber >= 1 && pageNumber <= this.totalPages()) {
      this.page.set(pageNumber);
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  previousPage(): void { this.goToPage(this.currentPage() - 1); }
  nextPage(): void { this.goToPage(this.currentPage() + 1); }

  getStatusClass(status: AttendanceStatus): string {
    switch (status) {
      case 'Present': return 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100';
      case 'Late': return 'bg-amber-50 text-amber-600 ring-1 ring-amber-100';
      case 'HalfDay': return 'bg-orange-50 text-orange-600 ring-1 ring-orange-100';
      case 'OnLeave': return 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100';
      default: return 'bg-rose-50 text-rose-600 ring-1 ring-rose-100';
    }
  }

  private fetchAttendance(filters?: FilterValues): void {
    const employeeId = this.route.snapshot.paramMap.get('id');
    const params = this.queryParams(filters) || {};

    if (employeeId && employeeId !== 'me') {
      params['user_id'] = employeeId;
      this.attendanceService.getAll(params).subscribe({ error: () => this.toast.error('Failed to load attendance records') });
      return;
    }

    if (this.canViewAll() && !employeeId) {
      this.attendanceService.getAll(params).subscribe({ error: () => this.toast.error('Failed to load attendance records') });
      return;
    }
    this.attendanceService.getMyAttendance().subscribe({ error: () => this.toast.error('Failed to load attendance records') });
  }

  private readFilters(): FilterValues {
    const raw = this.filterForm.getRawValue();
    return { start_date: raw.start_date || '', end_date: raw.end_date || '', status: raw.status || '' };
  }

  private emptyFilters(): FilterValues { return { start_date: this.getDefaultStartDate(), end_date: this.getDefaultEndDate(), status: '' }; }
  private hasAnyFilter(filters: FilterValues): boolean { return !!(filters.start_date || filters.end_date || filters.status); }

  private queryParams(filters?: FilterValues): Record<string, string> | undefined {
    if (!filters || !this.hasAnyFilter(filters)) return undefined;
    const params: Record<string, string> = {};
    if (filters.start_date) params['start_date'] = filters.start_date;
    if (filters.end_date) params['end_date'] = filters.end_date;
    if (filters.status) params['status'] = filters.status;
    return params;
  }

  private latestDate(rows: AttendanceRow[]): string | null { return rows.length ? rows.reduce((latest, row) => row.date > latest ? row.date : latest, rows[0].date) : null; }
  private previousDate(rows: AttendanceRow[]): string | null { const dates = [...new Set(rows.map((row) => row.date))].sort(); return dates.length > 1 ? dates[dates.length - 2] : null; }
  private isOnDuty(status: AttendanceStatus): boolean { return status === 'Present' || status === 'Late' || status === 'HalfDay'; }

  private buildTrend(current: number, previous: number): Pick<Stat, 'trend' | 'trendUp'> {
    if (previous === 0) return { trend: current === 0 ? '0%' : '+100%', trendUp: true };
    const delta = Math.round(((current - previous) / previous) * 100);
    return { trend: `${delta > 0 ? '+' : ''}${delta}%`, trendUp: delta >= 0 };
  }

  private statusText(status: AttendanceStatus): string {
    if (status === 'OnLeave') return 'ON LEAVE';
    if (status === 'HalfDay') return 'HALF DAY';
    return status.toUpperCase();
  }

  private formatDate(value: string): string {
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
  }

  private formatTime(value: string | null): string {
    if (!value) return '-- : --';
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(parsed);
    }
    const match = value.match(/^(\d{2}):(\d{2})/);
    if (!match) return value;
    const time = new Date();
    time.setHours(Number(match[1]), Number(match[2]), 0, 0);
    return new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(time);
  }

  private initialsFor(firstName?: string | null, lastName?: string | null): string { return `${firstName?.trim().charAt(0) || 'U'}${lastName?.trim().charAt(0) || 'N'}`.toUpperCase(); }

  private avatarGradient(userId: number): string {
    const palette = [
      'linear-gradient(135deg, #5b57e8 0%, #7f7cff 100%)',
      'linear-gradient(135deg, #ff7b72 0%, #ffb36a 100%)',
      'linear-gradient(135deg, #0ea5e9 0%, #22c55e 100%)',
      'linear-gradient(135deg, #f97316 0%, #ec4899 100%)',
    ];
    return palette[Math.abs(userId) % palette.length];
  }

  private getDefaultStartDate(): string {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}-01`;
  }

  private getDefaultEndDate(): string {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  goBack(): void {
    this.router.navigate(['/attendance']);
  }

  private formatHHMM(decimalHours: number): string {
    const totalMinutes = Math.round(decimalHours * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours.toString().padStart(2, '0')}h ${minutes.toString().padStart(2, '0')}m`;
  }
}
