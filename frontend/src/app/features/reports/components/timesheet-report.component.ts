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
import { TimesheetStatus } from '../../../core/models/timesheet.model';
import { Project } from '../../../core/models/project.model';
import { Task } from '../../../core/models/task.model';
import {
  PaginatedTimesheetReportResponse,
  ReportEmployeeOption,
  ReportQuery,
  TimesheetReportRow,
} from '../../../core/models/report.model';
import { ReportService } from '../../../core/services/report.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ProjectService } from '../../../core/services/project.service';
import { TaskService } from '../../../core/services/task.service';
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
  selector: 'app-timesheet-report',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideAngularModule],
  templateUrl: './timesheet-report.component.html',
  styles: [`
    :host {
      display: block;
      font-family: inherit;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimesheetReportComponent implements OnInit {
  readonly timesheetResponse = signal<PaginatedTimesheetReportResponse>({ total: 0, total_hours: 0, items: [] });
  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly errorMessage = signal('');
  readonly page = signal(1);
  readonly pageSize = 25;
  readonly employeeOptions = signal<ReportEmployeeOption[]>([]);
  readonly employeeOptionsLoading = signal(false);
  readonly employeePickerOpen = signal(false);
  readonly timesheetSelectedEmployees = signal<ReportEmployeeOption[]>([]);
  readonly visibleFilters = signal<Set<string>>(new Set([]));
  readonly addFilterOpen = signal(false);

  // Multi-select state for project, task, activity
  readonly projectOptions = signal<Project[]>([]);
  readonly allTasks = signal<Task[]>([]);
  readonly taskOptions = computed(() => {
    const selectedProjectIds = this.selectedProjects().map(p => p.id);
    const tasks = this.allTasks();
    if (selectedProjectIds.length === 0) {
      return tasks;
    }
    return tasks.filter(t => selectedProjectIds.includes(t.project_id));
  });
  readonly selectedStatuses = signal<string[]>([]);
  readonly selectedProjects = signal<Project[]>([]);
  readonly selectedTasks = signal<Task[]>([]);
  readonly selectedActivities = signal<string[]>([]);
  readonly statusPickerOpen = signal(false);
  readonly projectPickerOpen = signal(false);
  readonly taskPickerOpen = signal(false);

  readonly availableStatuses = computed(() => {
    const selectedIds = new Set(this.selectedStatuses());
    return this.statusOptions.filter(o => o.value !== '' && !selectedIds.has(o.value));
  });
  readonly availableProjects = computed(() => {
    const selectedIds = new Set(this.selectedProjects().map(p => p.id));
    return this.projectOptions().filter(p => !selectedIds.has(p.id));
  });
  readonly availableTasks = computed(() => {
    const selectedIds = new Set(this.selectedTasks().map(t => t.id));
    return this.taskOptions().filter(t => !selectedIds.has(t.id));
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
    { value: 'Pending', label: 'Pending' },
    { value: 'Approved', label: 'Approved' },
    { value: 'Rejected', label: 'Rejected' },
  ];

  readonly timesheetRows = computed(() => this.timesheetResponse().items);
  readonly totalEntries = computed(() => this.timesheetResponse().total);
  readonly totalHours = computed(() => this.timesheetResponse().total_hours);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalEntries() / this.pageSize)));
  readonly currentPage = computed(() => Math.min(this.page(), this.totalPages()));
  readonly showingFrom = computed(() => this.totalEntries() ? (this.currentPage() - 1) * this.pageSize + 1 : 0);
  readonly showingTo = computed(() => Math.min(this.currentPage() * this.pageSize, this.totalEntries()));
  readonly selectedEmployees = computed(() => this.timesheetSelectedEmployees());
  readonly isEmployee = computed(() => this.authService.userRole() === 'Employee');
  readonly selectedEmployeeIds = computed(() => this.selectedEmployees().map((employee) => employee.id));
  readonly employeeSuggestions = computed(() => {
    const selected = new Set(this.selectedEmployeeIds());
    return this.employeeOptions().filter((employee) => !selected.has(employee.id));
  });

  readonly stats = computed<StatCard[]>(() => {
    const rows = this.timesheetRows();
    const approvedCount = rows.filter((row) => row.status === 'Approved').length;
    const pendingCount = rows.filter((row) => row.status === 'Pending').length;
    return [
      { label: 'Entries', value: this.totalEntries().toLocaleString(), subtext: 'Records' },
      { label: 'Logged Hours', value: this.totalHours().toFixed(1), subtext: 'Total' },
      { label: 'Approved', value: approvedCount.toLocaleString(), subtext: 'Page' },
      { label: 'Pending', value: pendingCount.toLocaleString(), subtext: 'Page' },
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
    private readonly projectService: ProjectService,
    private readonly taskService: TaskService,
    private readonly authService: AuthService,
    private readonly toast: ToastService,
  ) {
    const defaults = this.defaultFilters();
    this.filterForm = this.fb.group({
      start_date: [defaults.start_date],
      end_date: [defaults.end_date],
      department: [''],
      search: [''],
      status_search: [''],
      project_search: [''],
      task_search: [''],
      activity_input: [''],
    });
  }

  ngOnInit(): void {
    this.loadEmployeeOptions();
    this.loadProjectOptions();
    this.loadTaskOptions();
    this.loadReport();
  }

  applyFilters(): void {
    this.page.set(1);
    this.employeePickerOpen.set(false);
    this.statusPickerOpen.set(false);
    this.projectPickerOpen.set(false);
    this.taskPickerOpen.set(false);
    this.addFilterOpen.set(false);
    this.loadReport();
  }

  clearFilters(): void {
    this.filterForm.reset({ ...this.defaultFilters(), department: '', search: '', status_search: '', project_search: '', task_search: '', activity_input: '' });
    this.setSelectedEmployees([]);
    this.selectedStatuses.set([]);
    this.selectedProjects.set([]);
    this.selectedTasks.set([]);
    this.selectedActivities.set([]);
    this.employeePickerOpen.set(false);
    this.statusPickerOpen.set(false);
    this.projectPickerOpen.set(false);
    this.taskPickerOpen.set(false);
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
      } else if (filterName === 'project') {
        this.selectedProjects.set([]);
        this.selectedTasks.set([]);
        this.filterForm.patchValue({ project_search: '', task_search: '' });
        filters.delete('task');
      } else if (filterName === 'task') {
        this.selectedTasks.set([]);
        this.filterForm.patchValue({ task_search: '' });
      } else if (filterName === 'activity') {
        this.selectedActivities.set([]);
        this.filterForm.patchValue({ activity_input: '' });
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
    this.reports.exportTimesheets(params).subscribe({
      next: (blob) => {
        this.downloadBlob(blob, `timesheets_report_${new Date().toISOString().slice(0, 10)}.xlsx`);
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
    if (!target.closest('.project-picker-container')) {
      this.projectPickerOpen.set(false);
    }
    if (!target.closest('.task-picker-container')) {
      this.taskPickerOpen.set(false);
    }
    if (!target.closest('.add-filter-container')) {
      this.addFilterOpen.set(false);
    }
  }

  // Employee picker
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

  // Project multi-select
  openProjectPicker(): void {
    this.projectPickerOpen.set(true);
  }

  onProjectSearch(value: string): void {
    this.projectPickerOpen.set(true);
  }

  selectProject(project: Project): void {
    if (this.selectedProjects().some(p => p.id === project.id)) {
      return;
    }
    this.selectedProjects.set([...this.selectedProjects(), project]);
    this.filterForm.patchValue({ project_search: '' }, { emitEvent: false });
    // Remove tasks that no longer match selected projects
    const selectedProjectIds = this.selectedProjects().map(p => p.id);
    this.selectedTasks.set(this.selectedTasks().filter(t => selectedProjectIds.includes(t.project_id)));
  }

  removeProject(projectId: number): void {
    this.selectedProjects.set(this.selectedProjects().filter(p => p.id !== projectId));
    // Remove tasks that no longer match selected projects
    const selectedProjectIds = this.selectedProjects().map(p => p.id);
    if (selectedProjectIds.length > 0) {
      this.selectedTasks.set(this.selectedTasks().filter(t => selectedProjectIds.includes(t.project_id)));
    }
  }

  clearSelectedProjects(): void {
    this.selectedProjects.set([]);
    this.selectedTasks.set([]);
  }

  filteredProjectSuggestions(): Project[] {
    const searchVal = (this.filterForm.get('project_search')?.value || '').toLowerCase().trim();
    let options = this.availableProjects();
    if (searchVal) {
      options = options.filter(p => p.name.toLowerCase().includes(searchVal));
    }
    return options;
  }

  // Task multi-select
  openTaskPicker(): void {
    this.taskPickerOpen.set(true);
  }

  onTaskSearch(value: string): void {
    this.taskPickerOpen.set(true);
  }

  selectTask(task: Task): void {
    if (this.selectedTasks().some(t => t.id === task.id)) {
      return;
    }
    this.selectedTasks.set([...this.selectedTasks(), task]);
    this.filterForm.patchValue({ task_search: '' }, { emitEvent: false });
  }

  removeTask(taskId: number): void {
    this.selectedTasks.set(this.selectedTasks().filter(t => t.id !== taskId));
  }

  clearSelectedTasks(): void {
    this.selectedTasks.set([]);
  }

  filteredTaskSuggestions(): Task[] {
    const searchVal = (this.filterForm.get('task_search')?.value || '').toLowerCase().trim();
    let options = this.availableTasks();
    if (searchVal) {
      options = options.filter(t => t.title.toLowerCase().includes(searchVal));
    }
    return options;
  }

  // Activity multi-select
  addActivity(): void {
    const input = (this.filterForm.get('activity_input')?.value || '').trim();
    if (!input) {
      return;
    }
    const current = this.selectedActivities();
    if (!current.some(a => a.toLowerCase() === input.toLowerCase())) {
      this.selectedActivities.set([...current, input]);
    }
    this.filterForm.patchValue({ activity_input: '' });
  }

  onActivityKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.addActivity();
    }
  }

  removeActivity(activity: string): void {
    this.selectedActivities.set(this.selectedActivities().filter(a => a !== activity));
  }

  clearSelectedActivities(): void {
    this.selectedActivities.set([]);
  }

  timesheetStatusClass(status: TimesheetStatus): string {
    switch (status) {
      case 'Approved':
        return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100';
      case 'Pending':
        return 'bg-slate-50 text-slate-600 ring-1 ring-slate-100';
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

  employeeLabel(row: TimesheetReportRow): string {
    return `${row.employee_name} (${row.employee_id})`;
  }

  employeeMeta(employee: ReportEmployeeOption): string {
    return [employee.employee_id, employee.department, employee.designation].filter(Boolean).join(' - ');
  }

  private loadReport(): void {
    const params = this.buildQuery();
    this.loading.set(true);
    this.errorMessage.set('');

    this.reports.getTimesheets(params).subscribe({
      next: (response) => {
        this.timesheetResponse.set(response);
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
    const projectIds = this.selectedProjects().map(p => p.id);
    const taskIds = this.selectedTasks().map(t => t.id);
    const activities = this.selectedActivities();
    return {
      start_date: raw.start_date || undefined,
      end_date: raw.end_date || undefined,
      user_ids: selectedEmployeeIds.length ? selectedEmployeeIds : undefined,
      status: statuses.length ? statuses : undefined,
      department: raw.department || undefined,
      search: selectedEmployeeIds.length ? undefined : raw.search || undefined,
      project_ids: projectIds.length ? projectIds : undefined,
      task_ids: taskIds.length ? taskIds : undefined,
      activities: activities.length ? activities : undefined,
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
    this.timesheetSelectedEmployees.set(employees);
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

  private loadProjectOptions(): void {
    if (this.isEmployee()) {
      this.projectService.getMyProjects().subscribe({
        next: (projects) => this.projectOptions.set(projects),
        error: () => this.projectOptions.set([]),
      });
    } else {
      this.projectService.getAll().subscribe({
        next: (projects) => this.projectOptions.set(projects),
        error: () => this.projectOptions.set([]),
      });
    }
  }

  private loadTaskOptions(): void {
    if (this.isEmployee()) {
      this.taskService.getMyTasks().subscribe({
        next: (tasks) => this.allTasks.set(tasks),
        error: () => this.allTasks.set([]),
      });
    } else {
      this.taskService.getAll().subscribe({
        next: (tasks) => this.allTasks.set(tasks),
        error: () => this.allTasks.set([]),
      });
    }
  }
}
