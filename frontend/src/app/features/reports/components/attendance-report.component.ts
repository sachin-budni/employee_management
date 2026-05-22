import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, HostListener, OnInit, computed, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  Calendar,
  ClipboardCheck,
  Clock,
  Download,
  Filter,
  LoaderCircle,
  LucideAngularModule,
  RefreshCw,
  Search,
  X,
} from 'lucide-angular';
import { AttendanceStatus } from '../../../core/models/attendance.model';
import {
  AttendanceReportRow,
  PaginatedAttendanceReportResponse,
  ReportEmployeeOption,
  ReportQuery,
} from '../../../core/models/report.model';
import { ReportService } from '../../../core/services/report.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../shared/components/toast.service';

interface StatusOption {
  value: string;
  label: string;
}

interface StatCard {
  label: string;
  value: string;
  subtext: string;
}

@Component({
  selector: 'app-attendance-report',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideAngularModule],
  templateUrl: './attendance-report.component.html',
  styles: [`
    :host {
      display: block;
      font-family: inherit;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceReportComponent implements OnInit {
  readonly attendanceResponse = signal<PaginatedAttendanceReportResponse>({ total: 0, total_hours: 0, items: [] });
  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly errorMessage = signal('');
  readonly page = signal(1);
  readonly pageSize = 25;
  readonly employeeOptions = signal<ReportEmployeeOption[]>([]);
  readonly employeeOptionsLoading = signal(false);
  readonly employeePickerOpen = signal(false);
  readonly attendanceSelectedEmployees = signal<ReportEmployeeOption[]>([]);
  readonly visibleFilters = signal<Set<string>>(new Set([]));
  readonly addFilterOpen = signal(false);
  readonly selectedStatuses = signal<string[]>([]);
  readonly statusPickerOpen = signal(false);

  readonly availableStatuses = computed(() => {
    const selectedIds = new Set(this.selectedStatuses());
    return this.statusOptions.filter(o => o.value !== '' && !selectedIds.has(o.value));
  });

  readonly calendarIcon = Calendar;
  readonly attendanceIcon = ClipboardCheck;
  readonly timesheetIcon = Clock;
  readonly downloadIcon = Download;
  readonly filterIcon = Filter;
  readonly loaderIcon = LoaderCircle;
  readonly refreshIcon = RefreshCw;
  readonly searchIcon = Search;
  readonly xIcon = X;

  readonly filterForm: FormGroup;

  readonly statusOptions: StatusOption[] = [
    { value: '', label: 'All Status' },
    { value: 'Present', label: 'Present' },
    { value: 'Late', label: 'Late' },
    { value: 'HalfDay', label: 'Half Day' },
    { value: 'OnLeave', label: 'On Leave' },
    { value: 'Absent', label: 'Absent' },
  ];

  readonly attendanceRows = computed(() => this.attendanceResponse().items);
  readonly totalEntries = computed(() => this.attendanceResponse().total);
  readonly totalHours = computed(() => this.attendanceResponse().total_hours);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalEntries() / this.pageSize)));
  readonly currentPage = computed(() => Math.min(this.page(), this.totalPages()));
  readonly showingFrom = computed(() => this.totalEntries() ? (this.currentPage() - 1) * this.pageSize + 1 : 0);
  readonly showingTo = computed(() => Math.min(this.currentPage() * this.pageSize, this.totalEntries()));
  readonly selectedEmployees = computed(() => this.attendanceSelectedEmployees());
  readonly isEmployee = computed(() => this.authService.userRole() === 'Employee');
  readonly selectedEmployeeIds = computed(() => this.selectedEmployees().map((employee) => employee.id));
  readonly employeeSuggestions = computed(() => {
    const selected = new Set(this.selectedEmployeeIds());
    return this.employeeOptions().filter((employee) => !selected.has(employee.id));
  });

  readonly stats = computed<StatCard[]>(() => {
    const rows = this.attendanceRows();
    const lateCount = rows.filter((row) => row.status === 'Late').length;
    const presentCount = rows.filter((row) => row.status === 'Present' || row.status === 'Late').length;
    return [
      { label: 'Entries', value: this.totalEntries().toLocaleString(), subtext: 'Records' },
      { label: 'Work Hours', value: this.formatHours(this.totalHours()), subtext: 'Total' },
      { label: 'Present', value: presentCount.toLocaleString(), subtext: 'Page' },
      { label: 'Late', value: lateCount.toLocaleString(), subtext: 'Page' },
    ];
  });

  readonly pageItems = computed<(number | '...')[]>(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    if (total <= 5) {
      return Array.from({ length: total }, (_, index) => index + 1);
    }

    const items: (number | '...')[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    if (start > 2) {
      items.push('...');
    }
    for (let value = start; value <= end; value += 1) {
      items.push(value);
    }
    if (end < total - 1) {
      items.push('...');
    }
    items.push(total);
    return items;
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly reports: ReportService,
    private readonly authService: AuthService,
    private readonly toast: ToastService,
  ) {
    const defaults = this.defaultFilters();
    this.filterForm = this.fb.group({
      start_date: [defaults.start_date],
      end_date: [defaults.end_date],
      status_search: [''],
      department: [''],
      search: [''],
      check_in: [''],
      check_out: [''],
      location: [''],
    });
  }

  ngOnInit(): void {
    this.loadEmployeeOptions();
    this.loadReport();
  }

  applyFilters(): void {
    this.page.set(1);
    this.employeePickerOpen.set(false);
    this.statusPickerOpen.set(false);
    this.addFilterOpen.set(false);
    this.loadReport();
  }

  clearFilters(): void {
    this.filterForm.reset({ ...this.defaultFilters(), status_search: '', department: '', search: '', check_in: '', check_out: '', location: '' });
    this.setSelectedEmployees([]);
    this.selectedStatuses.set([]);
    this.employeePickerOpen.set(false);
    this.statusPickerOpen.set(false);
    this.addFilterOpen.set(false);
    this.visibleFilters.set(new Set([]));
    this.page.set(1);
    this.loadReport();
  }

  toggleFilter(filterName: string): void {
    const filters = new Set(this.visibleFilters());
    if (filters.has(filterName)) {
      filters.delete(filterName);
      if (filterName === 'employee') {
        this.clearSelectedEmployees();
        this.filterForm.patchValue({ search: '' });
      } else if (filterName === 'status') {
        this.selectedStatuses.set([]);
        this.filterForm.patchValue({ status_search: '' });
      } else {
        this.filterForm.patchValue({ [filterName]: '' });
      }
    } else {
      filters.add(filterName);
    }
    this.visibleFilters.set(filters);
    this.addFilterOpen.set(false);
  }

  isFilterVisible(filterName: string): boolean {
    return this.visibleFilters().has(filterName);
  }

  toggleAddFilterMenu(): void {
    this.addFilterOpen.update(v => !v);
  }

  refresh(): void {
    this.loadReport();
  }

  exportReport(): void {
    const params = this.buildQuery();
    this.exporting.set(true);
    this.reports.exportAttendance(params).subscribe({
      next: (blob) => {
        this.downloadBlob(blob, `attendance_report_${new Date().toISOString().slice(0, 10)}.xlsx`);
        this.exporting.set(false);
      },
      error: (error) => {
        this.exporting.set(false);
        this.toast.error(error.error?.detail || 'Failed to export report');
      },
    });
  }

  goToPage(pageNumber: number): void {
    if (pageNumber < 1 || pageNumber > this.totalPages()) {
      return;
    }
    this.page.set(pageNumber);
    this.loadReport();
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  previousPage(): void {
    this.goToPage(this.currentPage() - 1);
  }

  nextPage(): void {
    this.goToPage(this.currentPage() + 1);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.employee-autocomplete-container')) {
      this.employeePickerOpen.set(false);
    }
    if (!target.closest('.status-picker-container')) {
      this.statusPickerOpen.set(false);
    }
    if (!target.closest('.add-filter-container')) {
      this.addFilterOpen.set(false);
    }
  }

  openEmployeePicker(): void {
    this.employeePickerOpen.set(true);
    this.loadEmployeeOptions(this.filterForm.get('search')?.value || '');
  }

  onEmployeeSearch(value: string): void {
    this.employeePickerOpen.set(true);
    this.loadEmployeeOptions(value);
  }

  selectEmployee(employee: ReportEmployeeOption): void {
    if (this.selectedEmployeeIds().includes(employee.id)) {
      return;
    }
    this.setSelectedEmployees([...this.selectedEmployees(), employee]);
    this.filterForm.patchValue({ search: '' }, { emitEvent: false });
    this.loadEmployeeOptions();
  }

  removeEmployee(employeeId: number): void {
    this.setSelectedEmployees(this.selectedEmployees().filter((employee) => employee.id !== employeeId));
  }

  clearSelectedEmployees(): void {
    this.setSelectedEmployees([]);
  }

  // Status multi-select
  openStatusPicker(): void {
    this.statusPickerOpen.set(true);
  }

  onStatusSearch(value: string): void {
    this.statusPickerOpen.set(true);
  }

  selectStatus(status: StatusOption): void {
    if (this.selectedStatuses().some(s => s === status.value)) {
      return;
    }
    this.selectedStatuses.set([...this.selectedStatuses(), status.value]);
    this.filterForm.patchValue({ status_search: '' }, { emitEvent: false });
  }

  removeStatus(statusValue: string): void {
    this.selectedStatuses.set(this.selectedStatuses().filter(s => s !== statusValue));
  }

  clearSelectedStatuses(): void {
    this.selectedStatuses.set([]);
  }

  filteredStatusSuggestions(): StatusOption[] {
    const searchVal = (this.filterForm.get('status_search')?.value || '').toLowerCase().trim();
    let options = this.availableStatuses();
    if (searchVal) {
      options = options.filter(o => o.label.toLowerCase().includes(searchVal));
    }
    return options;
  }

  attendanceStatusClass(status: AttendanceStatus): string {
    switch (status) {
      case 'Present':
        return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100';
      case 'Late':
        return 'bg-amber-50 text-amber-700 ring-1 ring-amber-100';
      case 'HalfDay':
        return 'bg-orange-50 text-orange-700 ring-1 ring-orange-100';
      case 'OnLeave':
        return 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100';
      default:
        return 'bg-rose-50 text-rose-700 ring-1 ring-rose-100';
    }
  }

  formatDate(value: string): string {
    const parsed = new Date(`${value}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      return value;
    }
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(parsed);
  }

  formatTime(value: string | null): string {
    if (!value) {
      return '--';
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return value;
    }
    return new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(parsed);
  }

  formatHours(decimalHours: number): string {
    const totalMinutes = Math.round(decimalHours * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours.toString().padStart(2, '0')}h ${minutes.toString().padStart(2, '0')}m`;
  }

  employeeLabel(row: AttendanceReportRow): string {
    return `${row.employee_name} (${row.employee_id})`;
  }

  employeeMeta(employee: ReportEmployeeOption): string {
    return [employee.employee_id, employee.department, employee.designation].filter(Boolean).join(' - ');
  }

  private loadReport(): void {
    const params = this.buildQuery();
    this.loading.set(true);
    this.errorMessage.set('');

    this.reports.getAttendance(params).subscribe({
      next: (response) => {
        this.attendanceResponse.set(response);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        const detail = error.error?.detail || 'Failed to load report';
        this.errorMessage.set(detail);
        this.toast.error(detail);
      },
    });
  }

  private buildQuery(): ReportQuery {
    const raw = this.filterForm.getRawValue();
    const selectedEmployeeIds = this.selectedEmployeeIds();
    const statuses = this.selectedStatuses();
    return {
      start_date: raw.start_date || undefined,
      end_date: raw.end_date || undefined,
      user_ids: selectedEmployeeIds.length ? selectedEmployeeIds : undefined,
      status: statuses.length ? statuses : undefined,
      department: raw.department || undefined,
      search: selectedEmployeeIds.length ? undefined : raw.search || undefined,
      check_in: raw.check_in || undefined,
      check_out: raw.check_out || undefined,
      location: raw.location || undefined,
      skip: (this.page() - 1) * this.pageSize,
      limit: this.pageSize,
    };
  }

  private loadEmployeeOptions(search = ''): void {
    this.employeeOptionsLoading.set(true);
    this.reports.getEmployees({ search: search.trim() || undefined, limit: 50 }).subscribe({
      next: (employees) => {
        this.employeeOptions.set(employees);
        this.employeeOptionsLoading.set(false);
      },
      error: () => {
        this.employeeOptions.set([]);
        this.employeeOptionsLoading.set(false);
      },
    });
  }

  private setSelectedEmployees(employees: ReportEmployeeOption[]): void {
    this.attendanceSelectedEmployees.set(employees);
  }

  private defaultFilters(): { start_date: string; end_date: string } {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return {
      start_date: `${year}-${month}-01`,
      end_date: `${year}-${month}-${day}`,
    };
  }

  private downloadBlob(blob: Blob, filename: string): void {
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.URL.revokeObjectURL(url);
  }
}
