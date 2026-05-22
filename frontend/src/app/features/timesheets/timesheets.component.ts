import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import * as XLSX from 'xlsx';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  ClipboardClock,
  Download,
  Filter,
  LoaderCircle,
  LucideAngularModule,
  Plus,
  Search,
  Timer,
  TriangleAlert,
  X,
} from 'lucide-angular';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { Task } from '../../core/models/task.model';
import { Timesheet, TimesheetStatus } from '../../core/models/timesheet.model';
import { TaskService } from '../../core/services/task.service';
import { TimesheetService } from '../../core/services/timesheet.service';
import { UserService } from '../../core/services/user.service';
import { ToastService } from '../../shared/components/toast.service';
import { WeekTimesheets } from '../week-timesheets/week-timesheets';

export type TimesheetTab = 'my-timesheet' | 'approval' | 'rejected' | 'approved';
export type ApprovalTab = 'pending' | 'approved' | 'rejected';

interface FilterValues {
  start_date: string;
  end_date: string;
  status: string;
}

type ReviewPeriod = 'day' | 'week' | 'month';
type ApprovalSummaryStatus = TimesheetStatus | 'Mixed';

interface TimesheetRow {
  id: number;
  userId: number;
  taskId: number | null;
  projectId: number | null;
  employeeId: string;
  name: string;
  avatarUrl: string | null;
  avatarGradient: string;
  initials: string;
  department: string;
  designation: string;
  date: string;
  taskName: string;
  projectName: string;
  activity: string;
  description: string;
  hours: number;
  status: TimesheetStatus;
  statusLabel: string;
  approvedAt: string | null;
}

interface StatCard {
  label: string;
  value: string;
  icon: typeof Timer;
  bgClass: string;
}

interface PeriodChip {
  key: string;
  label: string;
  sublabel: string;
  hours: number;
  tone: 'default' | 'focus' | 'danger';
}

interface ProjectAllocation {
  code: string;
  title: string;
  description: string;
  hours: number;
}

interface PeriodContext {
  startKey: string;
  endKey: string;
  summaryLabel: string;
  detailLabel: string;
  targetHours: number;
}

interface ApprovalGroup {
  id: string;
  userId: number;
  employeeId: string;
  name: string;
  avatarUrl: string | null;
  avatarGradient: string;
  initials: string;
  department: string;
  designation: string;
  status: ApprovalSummaryStatus;
  statusLabel: string;
  secondaryLabel: string;
  periodLabel: string;
  totalHours: number;
  overtimeHours: number;
  entries: TimesheetRow[];
  periodChips: PeriodChip[];
  allocations: ProjectAllocation[];
  pendingCount: number;
  actionableEntryIds: number[];
  allEntryIds: number[];
}

@Component({
  selector: 'app-timesheets',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, LucideAngularModule, WeekTimesheets],
  templateUrl: './timesheets.component.html',
  styles: [`
    :host {
      display: block;
      font-family: inherit;
    }

    .line-clamp-1 {
      display: -webkit-box;
      -webkit-line-clamp: 1;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .line-clamp-3 {
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimesheetsComponent implements OnInit {
  readonly activeTab = signal<TimesheetTab>('my-timesheet');
  readonly selectedRowIds = signal<Set<number>>(new Set());
  readonly isBulkActionBusy = signal(false);
  readonly approvalTab = signal<ApprovalTab>('pending');
  readonly pageSize = 15;
  readonly plusIcon = Plus;
  readonly downloadIcon = Download;
  readonly filterIcon = Filter;
  readonly previousIcon = ChevronLeft;
  readonly nextIcon = ChevronRight;
  readonly closeIcon = X;
  readonly searchIcon = Search;
  readonly calendarIcon = Calendar;
  readonly approveIcon = CircleCheck;
  readonly rejectIcon = X;
  readonly loaderIcon = LoaderCircle;
  readonly reviewPeriods: ReviewPeriod[] = ['day', 'week', 'month'];

  readonly activityOptions = [
    'Design',
    'Development',
    'Support',
    'Testing',
    'Meeting',
    'KT Session',
    'Learning & Development',
    'Research',
    'Deployment',
  ];

  readonly showForm = signal(false);
  readonly page = signal(1);
  readonly appliedFilters = signal<FilterValues>(this.emptyFilters());
  readonly dateRange = signal<'day' | 'week' | 'month' | ''>('');
  readonly nameSearch = signal('');

  readonly reviewSearch = signal('');
  readonly reviewDepartment = signal('');
  readonly reviewStatus = signal<ApprovalSummaryStatus | ''>('');
  readonly reviewPeriod = signal<ReviewPeriod>('week');
  readonly reviewAnchorDate = signal(this.startOfDay(new Date()));
  readonly selectedApprovalIds = signal<string[]>([]);
  readonly focusedApprovalId = signal('');
  readonly showApprovalModal = signal(false);
  readonly activeApprovalEntryId = signal<number | null>(null);
  readonly detailDismissed = signal(false);
  readonly reviewActionTarget = signal<string | null>(null);
  readonly reviewActionType = signal<'approve' | 'reject' | null>(null);

  readonly myTasks = signal<Task[]>([]);
  readonly taskSearch = signal('');
  readonly taskDropdownOpen = signal(false);
  readonly selectedTask = signal<Task | null>(null);

  readonly filteredTaskOptions = computed(() => {
    const search = this.taskSearch().toLowerCase();
    const tasks = this.myTasks();
    if (!search) {
      return tasks;
    }
    return tasks.filter((task) => task.title.toLowerCase().includes(search));
  });

  readonly reviewContext = computed(() => this.buildPeriodContext(this.reviewPeriod(), this.reviewAnchorDate()));
  readonly reviewDayInputValue = computed(() => this.localDateKey(this.reviewAnchorDate()));
  readonly reviewWeekInputValue = computed(() => this.formatWeekInputValue(this.reviewAnchorDate()));
  readonly reviewMonthInputValue = computed(() => this.formatMonthInputValue(this.reviewAnchorDate()));
  readonly reviewDepartmentOptions = computed(() => {
    const departments = new Set(
      this.approvalGroups()
        .map((group) => group.department)
        .filter(Boolean),
    );
    return Array.from(departments).sort((left, right) => left.localeCompare(right));
  });

  readonly entryForm: FormGroup;
  readonly approvalFilterForm: FormGroup;
  readonly approvedFilterForm: FormGroup;
  readonly rejectedFilterForm: FormGroup;

  get currentFilterForm(): FormGroup {
    const tab = this.activeTab();
    if (tab === 'rejected') return this.rejectedFilterForm;
    if (tab === 'approved') return this.approvedFilterForm;
    return this.approvalFilterForm;
  }

  readonly stats = computed<StatCard[]>(() => {
    const rows = this.filteredRows();
    const today = this.todayKey();
    const totalHours = rows.reduce((sum, row) => sum + row.hours, 0);
    const pending = rows.filter((row) => row.status === 'Pending').length;
    const approvedToday = rows.filter(
      (row) => row.status === 'Approved' && row.approvedAt?.slice(0, 10) === today,
    ).length;
    const flagged = rows.filter((row) => row.status === 'Rejected').length;

    return [
      {
        label: 'Total Hours',
        value: totalHours.toFixed(1),
        icon: Timer,
        bgClass: 'bg-slate-100 text-slate-600',
      },
      {
        label: 'Pending Approval',
        value: pending.toString(),
        icon: ClipboardClock,
        bgClass: 'bg-indigo-100 text-indigo-600',
      },
      {
        label: 'Approved Today',
        value: approvedToday.toString(),
        icon: CircleCheck,
        bgClass: 'bg-emerald-100 text-emerald-600',
      },
      {
        label: 'Flagged Entries',
        value: flagged.toString(),
        icon: TriangleAlert,
        bgClass: 'bg-rose-100 text-rose-600',
      },
    ];
  });

  readonly rows = computed<TimesheetRow[]>(() => {
    const userMap = new Map(this.userService.users().map((user) => [user.id, user]));
    const taskMap = new Map(this.taskService.tasks().map((task) => [task.id, task]));
    const currentUser = this.auth.user();

    return this.timesheetService.timesheets().map((timesheet) => {
      const user = userMap.get(timesheet.user_id) || (currentUser?.id === timesheet.user_id ? currentUser : null);
      const task = timesheet.task_id ? taskMap.get(timesheet.task_id) : null;

      return {
        id: timesheet.id,
        userId: timesheet.user_id,
        taskId: timesheet.task_id,
        projectId: task?.project_id ?? timesheet.project_id ?? null,
        employeeId: user?.employee_id || `#${timesheet.user_id}`,
        name: user ? `${user.first_name} ${user.last_name ?? ''}`.trim() : 'Unknown Employee',
        avatarUrl: user?.avatar_url || null,
        avatarGradient: this.avatarGradient(timesheet.user_id),
        initials: this.initialsFor(user?.first_name, user?.last_name),
        department: user?.department || 'General',
        designation: user?.designation || user?.department || 'Team Member',
        date: timesheet.date,
        taskName: task?.title || timesheet.task_name || (timesheet.task_id ? `Task #${timesheet.task_id}` : 'General Operations'),
        projectName: task?.project_name || timesheet.project_name || 'General Operations',
        activity: timesheet.activity || '-',
        description: timesheet.description || 'No description provided',
        hours: timesheet.hours,
        status: timesheet.status,
        statusLabel: timesheet.status.toUpperCase(),
        approvedAt: timesheet.approved_at,
      };
    });
  });

  readonly filteredRows = computed(() => {
    const filters = this.appliedFilters();
    const search = this.nameSearch().toLowerCase().trim();
    return this.rows().filter((row) => {
      if (row.status !== 'Pending') return false;
      const matchesSearch = !search || row.name.toLowerCase().includes(search) || row.employeeId.toLowerCase().includes(search);
      const matchesStart = !filters.start_date || row.date >= filters.start_date;
      const matchesEnd = !filters.end_date || row.date <= filters.end_date;
      return matchesSearch && matchesStart && matchesEnd;
    });
  });

  readonly approvalGroups = computed<ApprovalGroup[]>(() => {
    const context = this.reviewContext();
    const period = this.reviewPeriod();
    const groupedRows = new Map<number, TimesheetRow[]>();

    for (const row of this.rows()) {
      if (row.date < context.startKey || row.date > context.endKey) {
        continue;
      }
      const currentRows = groupedRows.get(row.userId) || [];
      currentRows.push(row);
      groupedRows.set(row.userId, currentRows);
    }

    return Array.from(groupedRows.values())
      .map((rows) => this.buildApprovalGroup(rows, context, period))
      .sort((left, right) => {
        const statusRank = this.reviewStatusRank(left.status) - this.reviewStatusRank(right.status);
        if (statusRank !== 0) {
          return statusRank;
        }
        const hoursRank = right.totalHours - left.totalHours;
        if (hoursRank !== 0) {
          return hoursRank;
        }
        return left.name.localeCompare(right.name);
      });
  });

  readonly approvedReviewEntries = computed(() => {
    const filters = this.appliedFilters();
    const search = this.nameSearch().toLowerCase().trim();
    return this.rows()
      .filter((row) => {
        if (row.status !== 'Approved') return false;
        const matchesSearch = !search || row.name.toLowerCase().includes(search) || row.employeeId.toLowerCase().includes(search);
        const matchesStart = !filters.start_date || row.date >= filters.start_date;
        const matchesEnd = !filters.end_date || row.date <= filters.end_date;
        return matchesSearch && matchesStart && matchesEnd;
      })
      .sort((left, right) => right.date.localeCompare(left.date));
  });

  readonly rejectedReviewEntries = computed(() => {
    const filters = this.appliedFilters();
    const search = this.nameSearch().toLowerCase().trim();
    return this.rows()
      .filter((row) => {
        if (row.status !== 'Rejected') return false;
        const matchesSearch = !search || row.name.toLowerCase().includes(search) || row.employeeId.toLowerCase().includes(search);
        const matchesStart = !filters.start_date || row.date >= filters.start_date;
        const matchesEnd = !filters.end_date || row.date <= filters.end_date;
        return matchesSearch && matchesStart && matchesEnd;
      })
      .sort((left, right) => right.date.localeCompare(left.date));
  });

  readonly myRejectedEntries = computed(() => {
    const currentUser = this.auth.user();
    const userId = currentUser?.id;
    if (!userId) return [];
    
    const filters = this.appliedFilters();
    const search = this.nameSearch().toLowerCase().trim();
    return this.rows()
      .filter((row) => {
        if (row.userId !== userId || row.status !== 'Rejected') return false;
        const matchesSearch = !search || row.name.toLowerCase().includes(search) || row.employeeId.toLowerCase().includes(search);
        const matchesStart = !filters.start_date || row.date >= filters.start_date;
        const matchesEnd = !filters.end_date || row.date <= filters.end_date;
        return matchesSearch && matchesStart && matchesEnd;
      })
      .sort((left, right) => right.date.localeCompare(left.date));
  });

  readonly myApprovedEntries = computed(() => {
    const currentUser = this.auth.user();
    const userId = currentUser?.id;
    if (!userId) return [];

    const filters = this.appliedFilters();
    const search = this.nameSearch().toLowerCase().trim();
    return this.rows()
      .filter((row) => {
        if (row.userId !== userId || row.status !== 'Approved') return false;
        const matchesSearch = !search || row.name.toLowerCase().includes(search) || row.employeeId.toLowerCase().includes(search);
        const matchesStart = !filters.start_date || row.date >= filters.start_date;
        const matchesEnd = !filters.end_date || row.date <= filters.end_date;
        return matchesSearch && matchesStart && matchesEnd;
      })
      .sort((left, right) => right.date.localeCompare(left.date));
  });

  readonly filteredApprovalGroups = computed(() => {
    const search = this.reviewSearch().trim().toLowerCase();
    const department = this.reviewDepartment();
    const status = this.reviewStatus();

    return this.approvalGroups().filter((group) => {
      const matchesSearch = !search
        || group.name.toLowerCase().includes(search)
        || group.employeeId.toLowerCase().includes(search)
        || group.designation.toLowerCase().includes(search);
      const matchesDepartment = !department || group.department === department;
      const matchesStatus = !status || group.status === status;
      return matchesSearch && matchesDepartment && matchesStatus;
    });
  });

  readonly selectedApprovalCount = computed(() => this.selectedApprovalIds().length);
  readonly detailApproval = computed(() => {
    if (this.detailDismissed()) {
      return null;
    }

    const approvals = this.filteredApprovalGroups();
    const focusedId = this.focusedApprovalId();
    return approvals.find((group) => group.id === focusedId) || approvals[0] || null;
  });
  readonly modalApproval = computed(() => {
    if (!this.showApprovalModal()) {
      return null;
    }
    const focusedId = this.focusedApprovalId();
    return this.approvalGroups().find((group) => group.id === focusedId) || null;
  });
  readonly modalActiveEntry = computed(() => {
    const group = this.modalApproval();
    if (!group) {
      return null;
    }

    const activeId = this.activeApprovalEntryId();
    return group.entries.find((entry) => entry.id === activeId) || group.entries[0] || null;
  });
  readonly modalReviewCounts = computed(() => {
    const group = this.modalApproval();
    const counts = { approved: 0, rejected: 0, pending: 0 };

    if (!group) {
      return counts;
    }

    for (const entry of group.entries) {
      if (entry.status === 'Approved') {
        counts.approved += 1;
      } else if (entry.status === 'Rejected') {
        counts.rejected += 1;
      } else {
        counts.pending += 1;
      }
    }

    return counts;
  });
  readonly modalReviewSummary = computed(() => {
    const counts = this.modalReviewCounts();
    return `${counts.rejected} Reject, ${counts.approved} Approve, ${counts.pending} Pending`;
  });

  readonly currentTabRows = computed(() => {
    const tab = this.activeTab();
    if (tab === 'rejected') {
      return this.canReview() ? this.rejectedReviewEntries() : this.myRejectedEntries();
    }
    if (tab === 'approved') {
      return this.canReview() ? this.approvedReviewEntries() : this.myApprovedEntries();
    }
    if (tab === 'approval') {
      return this.filteredRows();
    }
    return [];
  });

  readonly totalEntries = computed(() => this.timesheetService.totalEntries());
  readonly totalHours = computed(() => this.timesheetService.totalHours());
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalEntries() / this.pageSize)));
  readonly currentPage = computed(() => Math.min(this.page(), this.totalPages()));
  readonly showingFrom = computed(() => (this.totalEntries() ? (this.currentPage() - 1) * this.pageSize + 1 : 0));
  readonly showingTo = computed(() => Math.min(this.currentPage() * this.pageSize, this.totalEntries()));

  readonly paginatedRows = computed(() => this.currentTabRows());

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
    public readonly timesheetService: TimesheetService,
    public readonly taskService: TaskService,
    public readonly auth: AuthService,
    private readonly userService: UserService,
    private readonly toast: ToastService,
  ) {
    this.entryForm = this.fb.group({
      date: [this.todayKey(), Validators.required],
      hours: [null, [Validators.required, Validators.min(0.5), Validators.max(24)]],
      task_id: [null, Validators.required],
      activity: ['', Validators.required],
      description: [''],
    });

    const commonFilterConfig = {
      start_date: [''],
      end_date: [''],
      status: [''],
    };

    this.approvalFilterForm = this.fb.group({ ...commonFilterConfig });
    this.approvedFilterForm = this.fb.group({ ...commonFilterConfig });
    this.rejectedFilterForm = this.fb.group({ ...commonFilterConfig });
  }

  ngOnInit(): void {
    if (this.canViewAll()) {
      this.userService.getAll().subscribe({ error: () => this.toast.error('Failed to load employees') });
      this.fetchTimesheetsForTab(this.activeTab());
      this.taskService.getAll().subscribe({ error: () => this.toast.error('Failed to load tasks') });
      return;
    }

    this.taskService.getMyTasks().subscribe({
      next: (tasks) => this.myTasks.set(tasks),
      error: () => this.toast.error('Failed to load tasks'),
    });

    this.fetchTimesheetsForTab(this.activeTab());
  }

  setActiveTab(tab: TimesheetTab): void {
    if (this.activeTab() === tab) return;
    this.activeTab.set(tab);
    this.page.set(1);
    this.fetchTimesheetsForTab(tab);
  }

  canViewAll(): boolean {
    return this.auth.hasRole(['Super Manager', 'Manager', 'Admin']);
  }

  canReview(): boolean {
    return this.canViewAll();
  }

  fetchTimesheetsForTab(tab: TimesheetTab): void {
    const { start_date, end_date } = this.readFilters();
    const nameSearch = this.nameSearch().trim();
    const skip = (this.page() - 1) * this.pageSize;
    const limit = this.pageSize;

    if (tab === 'my-timesheet') {
      this.timesheetService.getMyTimesheets(skip, limit).subscribe({
        next: (data) => {
          this.timesheetService.timesheets.set(data.items);
          this.timesheetService.totalEntries.set(data.total);
        },
        error: () => this.toast.error('Failed to load timesheets')
      });
      return;
    }
    
    if (tab === 'approval') {
      const apiCall = this.canReview() 
        ? this.timesheetService.getApproval(start_date || undefined, end_date || undefined, nameSearch || undefined, skip, limit)
        : this.timesheetService.getMyApproval(start_date || undefined, end_date || undefined, nameSearch || undefined, skip, limit);
      apiCall.subscribe({
        next: (data) => { this.timesheetService.timesheets.set(data.items); this.timesheetService.totalEntries.set(data.total); },
        error: () => this.toast.error('Failed to load timesheets')
      });
    } else if (tab === 'approved') {
      const apiCall = this.canReview() 
        ? this.timesheetService.getApproved(start_date || undefined, end_date || undefined, nameSearch || undefined, skip, limit)
        : this.timesheetService.getMyApproved(start_date || undefined, end_date || undefined, nameSearch || undefined, skip, limit);
      apiCall.subscribe({
        next: (data) => { this.timesheetService.timesheets.set(data.items); this.timesheetService.totalEntries.set(data.total); this.timesheetService.totalHours.set(data.total_hours || 0); },
        error: () => this.toast.error('Failed to load timesheets')
      });
    } else if (tab === 'rejected') {
      const apiCall = this.canReview() 
        ? this.timesheetService.getRejected(start_date || undefined, end_date || undefined, nameSearch || undefined, skip, limit)
        : this.timesheetService.getMyRejected(start_date || undefined, end_date || undefined, nameSearch || undefined, skip, limit);
      apiCall.subscribe({
        next: (data) => { this.timesheetService.timesheets.set(data.items); this.timesheetService.totalEntries.set(data.total); },
        error: () => this.toast.error('Failed to load timesheets')
      });
    }
  }

  setReviewPeriod(period: ReviewPeriod): void {
    if (this.reviewPeriod() === period) {
      return;
    }

    this.reviewPeriod.set(period);
    this.resetReviewUiState();
  }

  shiftReviewWindow(offset: number): void {
    const current = this.startOfDay(this.reviewAnchorDate());
    const next = new Date(current);

    if (this.reviewPeriod() === 'day') {
      next.setDate(next.getDate() + offset);
    } else if (this.reviewPeriod() === 'week') {
      next.setDate(next.getDate() + offset * 7);
    } else {
      next.setDate(1);
      next.setMonth(next.getMonth() + offset);
    }

    this.reviewAnchorDate.set(this.startOfDay(next));
    this.resetReviewUiState();
  }

  jumpToCurrentReviewWindow(): void {
    this.reviewAnchorDate.set(this.startOfDay(new Date()));
    this.resetReviewUiState();
  }

  updateReviewDay(value: string): void {
    if (!value) {
      return;
    }

    this.reviewAnchorDate.set(this.parseDateKey(value));
    this.resetReviewUiState();
  }

  updateReviewWeek(value: string): void {
    const next = this.parseWeekInputValue(value);
    if (!next) {
      return;
    }

    this.reviewAnchorDate.set(next);
    this.resetReviewUiState();
  }

  updateReviewMonth(value: string): void {
    const next = this.parseMonthInputValue(value);
    if (!next) {
      return;
    }

    this.reviewAnchorDate.set(next);
    this.resetReviewUiState();
  }

  updateReviewSearch(value: string): void {
    this.reviewSearch.set(value);
    this.resetReviewUiState();
  }

  updateReviewDepartment(value: string): void {
    this.reviewDepartment.set(value);
    this.resetReviewUiState();
  }

  updateReviewStatus(value: ApprovalSummaryStatus | ''): void {
    this.reviewStatus.set(value);
    this.resetReviewUiState();
  }

  clearReviewFilters(): void {
    this.reviewSearch.set('');
    this.reviewDepartment.set('');
    this.reviewStatus.set('');
    this.resetReviewUiState();
  }

  selectApprovalCard(groupId: string): void {
    this.focusedApprovalId.set(groupId);
    this.detailDismissed.set(false);
  }

  openApprovalDetails(groupId: string): void {
    this.focusedApprovalId.set(groupId);
    this.detailDismissed.set(false);
    const group = this.approvalGroups().find((value) => value.id === groupId);
    this.activeApprovalEntryId.set(group?.entries[0]?.id ?? null);
    this.showApprovalModal.set(true);
  }

  closeApprovalModal(): void {
    this.showApprovalModal.set(false);
    this.activeApprovalEntryId.set(null);
  }

  discardApprovalDraft(): void {
    this.closeApprovalModal();
  }

  selectApprovalEntry(entryId: number): void {
    this.activeApprovalEntryId.set(entryId);
  }

  entryReviewTarget(entryId: number): string {
    return `entry-${entryId}`;
  }

  finalizeApprovalReview(): void {
    const group = this.modalApproval();
    if (!group) {
      return;
    }
    this.reviewGroups([group], 'approve', `modal-${group.id}`);
  }

  modalStatusClass(status: TimesheetStatus): string {
    switch (status) {
      case 'Approved':
        return 'bg-[#8ef0a7] text-[#167c33]';
      case 'Rejected':
        return 'bg-[#ffd7d2] text-[#c53324]';
      default:
        return 'bg-[#dce7ff] text-[#335aa8]';
    }
  }

  closeApprovalDetails(): void {
    this.detailDismissed.set(true);
  }

  toggleApprovalSelection(group: ApprovalGroup, event?: Event): void {
    event?.stopPropagation();

    if (!group.actionableEntryIds.length) {
      this.toast.info('Only pending approval entries can be selected.');
      return;
    }

    this.selectedApprovalIds.update((selected) => {
      if (selected.includes(group.id)) {
        return selected.filter((id) => id !== group.id);
      }
      return [...selected, group.id];
    });
  }

  isApprovalSelected(groupId: string): boolean {
    return this.selectedApprovalIds().includes(groupId);
  }

  approveSelected(): void {
    const groups = this.approvalGroups().filter((group) => this.selectedApprovalIds().includes(group.id));
    this.reviewGroups(groups, 'approve', 'bulk');
  }

  rejectSelected(): void {
    const groups = this.approvalGroups().filter((group) => this.selectedApprovalIds().includes(group.id));
    this.reviewGroups(groups, 'reject', 'bulk');
  }

  approveGroup(group: ApprovalGroup, event?: Event): void {
    event?.stopPropagation();
    this.reviewGroups([group], 'approve', group.id);
  }

  rejectGroup(group: ApprovalGroup, event?: Event): void {
    event?.stopPropagation();
    this.reviewGroups([group], 'reject', group.id);
  }

  isReviewActionBusy(target: string, action: 'approve' | 'reject'): boolean {
    return this.reviewActionTarget() === target && this.reviewActionType() === action;
  }

  isAnyReviewActionBusy(): boolean {
    return this.reviewActionType() !== null;
  }

  approvalCardClass(group: ApprovalGroup): string {
    if (this.focusedApprovalId() === group.id && !this.detailDismissed()) {
      return 'border-[#c6d8ff] shadow-[0_30px_80px_rgba(30,70,140,0.14)] ring-2 ring-[#d8e5ff]';
    }
    if (this.isApprovalSelected(group.id)) {
      return 'border-[#c6d8ff] shadow-[0_22px_60px_rgba(30,70,140,0.12)]';
    }
    return 'border-white/80 shadow-[0_22px_60px_rgba(31,52,94,0.08)] hover:border-[#d7e3f6] hover:shadow-[0_26px_70px_rgba(31,52,94,0.12)]';
  }

  approvalBadgeClass(status: ApprovalSummaryStatus): string {
    switch (status) {
      case 'Approved':
        return 'bg-[#eef2ea] text-[#6e7a70]';
      case 'Rejected':
        return 'bg-[#ffeceb] text-[#ca2b1d]';
      case 'Mixed':
        return 'bg-[#fff4df] text-[#b87400]';
      default:
        return 'bg-[#dbe7ff] text-[#254d95]';
    }
  }

  approvalChipClass(chip: PeriodChip): string {
    switch (chip.tone) {
      case 'danger':
        return 'border border-[#ffd4cf] bg-[#fff1ef] text-[#b3261e]';
      case 'focus':
        return 'border border-[#c8d7ff] bg-[#dfe8ff] text-[#19428f]';
      default:
        return 'border border-[#edf0f5] bg-[#f7f8fb] text-[#33435f]';
    }
  }

  detailNote(group: ApprovalGroup): string {
    if (group.actionableEntryIds.length > 0) {
      return `Changes will be logged and a notification will be sent to ${group.name}.`;
    }
    if (group.status === 'Approved') {
      return 'This approval has already been confirmed and recorded in the audit trail.';
    }
    if (group.status === 'Rejected') {
      return 'This timesheet has already been rejected and the employee has been notified.';
    }
    return 'Review history is locked because there are no pending entries in this selection.';
  }

  detailPrimaryLabel(group: ApprovalGroup): string {
    if (group.actionableEntryIds.length > 0) {
      return 'Approve Entry';
    }
    if (group.status === 'Approved') {
      return 'Approved';
    }
    if (group.status === 'Rejected') {
      return 'Rejected';
    }
    return 'Review Locked';
  }

  applyFilters(): void {
    this.appliedFilters.set(this.readFilters());
    this.page.set(1);
    this.fetchTimesheetsForTab(this.activeTab());
  }

  clearFilters(): void {
    const empty = this.emptyFilters();
    this.currentFilterForm.reset(empty);
    this.appliedFilters.set(empty);
    this.dateRange.set('');
    this.nameSearch.set('');
    this.page.set(1);
    this.fetchTimesheetsForTab(this.activeTab());
  }

  setDateRange(range: 'day' | 'week' | 'month'): void {
    if (this.dateRange() === range) {
      this.dateRange.set('');
      this.currentFilterForm.patchValue({ start_date: '', end_date: '' });
      this.applyFilters();
      return;
    }

    const today = this.startOfDay(new Date());
    const end = this.todayKey();
    let start: string;

    if (range === 'day') {
      start = end;
    } else if (range === 'week') {
      start = this.localDateKey(this.startOfWeek(today));
    } else {
      start = this.localDateKey(new Date(today.getFullYear(), today.getMonth(), 1));
    }

    this.dateRange.set(range);
    this.currentFilterForm.patchValue({ start_date: start, end_date: end });
    this.applyFilters();
  }

  openLogForm(): void {
    this.entryForm.reset({
      date: this.todayKey(),
      hours: null,
      task_id: null,
      activity: '',
      description: '',
    });
    this.taskSearch.set('');
    this.selectedTask.set(null);
    this.taskDropdownOpen.set(false);
    this.showForm.set(true);
  }

  closeLogForm(): void {
    this.showForm.set(false);
    this.taskDropdownOpen.set(false);
  }

  onTaskSearchFocus(): void {
    this.taskDropdownOpen.set(true);
  }

  onTaskSearchBlur(): void {
    setTimeout(() => this.taskDropdownOpen.set(false), 200);
    this.entryForm.get('task_id')!.markAsTouched();
  }

  selectTask(task: Task): void {
    this.selectedTask.set(task);
    this.taskSearch.set(task.title);
    this.entryForm.patchValue({ task_id: task.id });
    this.taskDropdownOpen.set(false);
  }

  clearTaskSelection(): void {
    this.selectedTask.set(null);
    this.taskSearch.set('');
    this.entryForm.patchValue({ task_id: null });
  }

  submitTimesheet(): void {
    if (this.entryForm.invalid) {
      this.entryForm.markAllAsTouched();
      return;
    }

    this.timesheetService.create(this.entryForm.value).subscribe({
      next: () => {
        this.toast.success('Timesheet entry logged');
        this.closeLogForm();
        this.refreshTimesheets();
      },
      error: (error) => this.toast.error(error.error?.detail || 'Failed to log hours'),
    });
  }

  reviewEntry(row: TimesheetRow, action: 'approve' | 'reject'): void {
    const target = this.entryReviewTarget(row.id);
    this.reviewActionTarget.set(target);
    this.reviewActionType.set(action);

    const request$: any = action === 'reject'
      ? this.timesheetService.reject(row.id)
      : this.timesheetService.approve(row.id, 'Approved');

    request$.subscribe({
      next: () => {
        this.reviewActionTarget.set(null);
        this.reviewActionType.set(null);
        this.toast.success(action === 'reject' ? 'Timesheet rejected' : 'Timesheet approved');
        this.refreshTimesheets();
      },
      error: (error: any) => {
        this.reviewActionTarget.set(null);
        this.reviewActionType.set(null);
        this.toast.error(error.error?.detail || 'Action failed');
      },
    });
  }

  exportPdf(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  exportExcelData(approval: ApprovalGroup): void {
    const timesheetIds = approval.entries.map(e => e.id);
    this.timesheetService.exportExcel(timesheetIds).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const safeName = approval.name.replace(/[^a-zA-Z0-9]/g, '_');
        const safePeriod = approval.periodLabel.replace(/[^a-zA-Z0-9]/g, '_');
        a.download = `TimeEntries_${safeName}_${safePeriod}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        this.toast.success('Excel downloaded successfully');
      },
      error: () => this.toast.error('Failed to export Excel data')
    });
  }

  // --- Bulk Selection & Approval ---

  toggleRowSelection(id: number): void {
    const current = new Set(this.selectedRowIds());
    if (current.has(id)) {
      current.delete(id);
    } else {
      current.add(id);
    }
    this.selectedRowIds.set(current);
  }

  toggleAllRows(event: any): void {
    if (event.target.checked) {
      const pendingIds = this.filteredRows()
        .filter(r => r.status === 'Pending')
        .map(r => r.id);
      this.selectedRowIds.set(new Set(pendingIds));
    } else {
      this.selectedRowIds.set(new Set());
    }
  }

  isAllPendingSelected(): boolean {
    const pendingIds = this.filteredRows()
      .filter(r => r.status === 'Pending')
      .map(r => r.id);
    if (pendingIds.length === 0) return false;

    const selected = this.selectedRowIds();
    return pendingIds.every(id => selected.has(id));
  }

  bulkApprove(): void {
    const ids = Array.from(this.selectedRowIds());
    if (ids.length === 0) return;

    this.isBulkActionBusy.set(true);
    this.timesheetService.approveBulk(ids).subscribe({
      next: (res) => {
        this.toast.success(`Successfully approved ${res.approved} timesheets`);
        this.selectedRowIds.set(new Set());
        this.isBulkActionBusy.set(false);
        this.refreshTimesheets();
      },
      error: (err) => {
        this.toast.error(err.error?.detail || 'Bulk approve failed');
        this.isBulkActionBusy.set(false);
      }
    });
  }

  goToPage(pageNumber: number): void {
    if (pageNumber >= 1 && pageNumber <= this.totalPages()) {
      this.page.set(pageNumber);
      this.fetchTimesheetsForTab(this.activeTab());
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  previousPage(): void {
    this.goToPage(this.currentPage() - 1);
  }

  nextPage(): void {
    this.goToPage(this.currentPage() + 1);
  }

  statusClass(status: TimesheetStatus): string {
    switch (status) {
      case 'Approved':
        return 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100';
      case 'Pending':
        return 'bg-slate-50 text-slate-500 ring-1 ring-slate-100';
      default:
        return 'bg-rose-50 text-rose-600 ring-1 ring-rose-100';
    }
  }

  statusDotClass(status: TimesheetStatus): string {
    switch (status) {
      case 'Approved':
        return 'bg-emerald-500';
      case 'Pending':
        return 'bg-slate-400';
      default:
        return 'bg-rose-500';
    }
  }

  private resetReviewUiState(): void {
    this.selectedApprovalIds.set([]);
    this.focusedApprovalId.set('');
    this.detailDismissed.set(false);
    this.showApprovalModal.set(false);
    this.activeApprovalEntryId.set(null);
  }

  private reviewGroups(groups: ApprovalGroup[], action: 'approve' | 'reject', target: string): void {
    if (this.reviewActionType()) {
      return;
    }

    const entryIds = Array.from(
      new Set(
        groups.flatMap((group) => group.actionableEntryIds),
      ),
    );

    if (entryIds.length === 0) {
      this.toast.info(`No pending entries are available to ${action}.`);
      return;
    }

    this.reviewActionTarget.set(target);
    this.reviewActionType.set(action);

    const request$: any = action === 'reject'
      ? this.timesheetService.rejectBulk(entryIds)
      : forkJoin(entryIds.map((id) => this.timesheetService.approve(id, 'Approved')));

    request$.subscribe({
      next: () => {
        this.reviewActionTarget.set(null);
        this.reviewActionType.set(null);
        this.selectedApprovalIds.set([]);
        if (target.startsWith('modal-')) {
          this.closeApprovalModal();
        }
        this.toast.success(
          `${action === 'approve' ? 'Approved' : 'Rejected'} ${entryIds.length} pending entr${entryIds.length === 1 ? 'y' : 'ies'}.`,
        );
        this.refreshTimesheets();
      },
      error: (error: any) => {
        this.reviewActionTarget.set(null);
        this.reviewActionType.set(null);
        this.toast.error(error.error?.detail || `Failed to ${action} the selected entries.`);
      },
    });
  }

  private refreshTimesheets(): void {
    this.fetchTimesheetsForTab(this.activeTab());
  }

  private readFilters(): FilterValues {
    const raw = this.currentFilterForm.getRawValue();
    return {
      start_date: raw.start_date || '',
      end_date: raw.end_date || '',
      status: raw.status || '',
    };
  }

  private emptyFilters(): FilterValues {
    return {
      start_date: '',
      end_date: '',
      status: '',
    };
  }

  private todayKey(): string {
    return this.localDateKey(new Date());
  }

  private initialsFor(firstName?: string | null, lastName?: string | null): string {
    return `${firstName?.trim().charAt(0) || 'U'}${lastName?.trim().charAt(0) || 'N'}`.toUpperCase();
  }

  private avatarGradient(userId: number): string {
    const palette = [
      'linear-gradient(135deg, #5b57e8 0%, #7f7cff 100%)',
      'linear-gradient(135deg, #ff7b72 0%, #ffb36a 100%)',
      'linear-gradient(135deg, #0ea5e9 0%, #22c55e 100%)',
      'linear-gradient(135deg, #f97316 0%, #ec4899 100%)',
    ];
    return palette[Math.abs(userId) % palette.length];
  }

  private buildApprovalGroup(rows: TimesheetRow[], context: PeriodContext, period: ReviewPeriod): ApprovalGroup {
    const sortedRows = rows.slice().sort((left, right) => left.date.localeCompare(right.date));
    const firstRow = sortedRows[0];
    const totalHours = this.roundToSingleDecimal(sortedRows.reduce((sum, row) => sum + row.hours, 0));
    const overtimeHours = this.roundToSingleDecimal(Math.max(0, totalHours - context.targetHours));
    const pendingEntries = sortedRows.filter((row) => row.status === 'Pending');
    const status = this.aggregateApprovalStatus(sortedRows);

    return {
      id: `${period}-${firstRow.userId}`,
      userId: firstRow.userId,
      employeeId: firstRow.employeeId,
      name: firstRow.name,
      avatarUrl: firstRow.avatarUrl,
      avatarGradient: firstRow.avatarGradient,
      initials: firstRow.initials,
      department: firstRow.department,
      designation: firstRow.designation,
      status,
      statusLabel: status.toUpperCase(),
      secondaryLabel: `${firstRow.department} - ${firstRow.designation}`,
      periodLabel: context.detailLabel,
      totalHours,
      overtimeHours,
      entries: sortedRows,
      periodChips: this.buildPeriodChips(sortedRows, context, period),
      allocations: this.buildAllocations(sortedRows),
      pendingCount: pendingEntries.length,
      actionableEntryIds: pendingEntries.map((row) => row.id),
      allEntryIds: sortedRows.map((row) => row.id),
    };
  }

  private aggregateApprovalStatus(rows: TimesheetRow[]): ApprovalSummaryStatus {
    const statuses = new Set(rows.map((row) => row.status));
    if (statuses.has('Pending')) {
      return 'Pending';
    }
    if (statuses.size === 1) {
      return rows[0]?.status || 'Approved';
    }
    return 'Mixed';
  }

  private buildPeriodChips(rows: TimesheetRow[], context: PeriodContext, period: ReviewPeriod): PeriodChip[] {
    if (period === 'day') {
      const date = this.parseDateKey(context.startKey);
      const hours = this.roundToSingleDecimal(rows.reduce((sum, row) => sum + row.hours, 0));
      return [
        {
          key: context.startKey,
          label: date.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
          sublabel: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          hours,
          tone: hours > 9 ? 'danger' : 'focus',
        },
      ];
    }

    if (period === 'month') {
      const monthStart = this.parseDateKey(context.startKey);
      const monthEnd = this.parseDateKey(context.endKey);
      const slotCount = Math.ceil(monthEnd.getDate() / 7);
      const currentWeekOfMonth = Math.floor((new Date().getDate() - 1) / 7) + 1;
      const buckets = new Map<number, number>();

      for (const row of rows) {
        const date = this.parseDateKey(row.date);
        const bucket = Math.floor((date.getDate() - 1) / 7) + 1;
        buckets.set(bucket, this.roundToSingleDecimal((buckets.get(bucket) || 0) + row.hours));
      }

      return Array.from({ length: slotCount }, (_, index) => {
        const bucket = index + 1;
        const hours = buckets.get(bucket) || 0;
        return {
          key: `${context.startKey}-wk-${bucket}`,
          label: `WK ${bucket}`,
          sublabel: `${monthStart.toLocaleDateString('en-US', { month: 'short' })}`,
          hours,
          tone: hours > 40 ? 'danger' : bucket === currentWeekOfMonth ? 'focus' : 'default',
        };
      });
    }

    const weekStart = this.parseDateKey(context.startKey);
    return Array.from({ length: 5 }, (_, index) => {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + index);
      const key = this.localDateKey(date);
      const hours = this.roundToSingleDecimal(
        rows
          .filter((row) => row.date === key)
          .reduce((sum, row) => sum + row.hours, 0),
      );

      return {
        key,
        label: date.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
        sublabel: date.toLocaleDateString('en-US', { day: '2-digit' }),
        hours,
        tone: hours > 9 ? 'danger' : key === this.todayKey() && hours > 0 ? 'focus' : 'default',
      };
    });
  }

  private buildAllocations(rows: TimesheetRow[]): ProjectAllocation[] {
    const allocations = new Map<string, ProjectAllocation>();

    for (const row of rows) {
      const allocationKey = `${row.projectId || 'general'}-${row.taskId || 'ops'}`;
      const existing = allocations.get(allocationKey);

      if (!existing) {
        allocations.set(allocationKey, {
          code: this.allocationCode(row),
          title: row.taskName,
          description: row.description,
          hours: row.hours,
        });
        continue;
      }

      existing.hours = this.roundToSingleDecimal(existing.hours + row.hours);
      if (existing.description === 'No description provided' && row.description !== 'No description provided') {
        existing.description = row.description;
      }
    }

    return Array.from(allocations.values())
      .sort((left, right) => right.hours - left.hours)
      .slice(0, 4);
  }

  private allocationCode(row: TimesheetRow): string {
    if (row.projectId) {
      return `#PRJ-${String(row.projectId).padStart(4, '0')}`;
    }
    if (row.taskId) {
      return `#TSK-${String(row.taskId).padStart(4, '0')}`;
    }
    return `#OPS-${String(row.userId).padStart(4, '0')}`;
  }

  private buildPeriodContext(period: ReviewPeriod, anchor: Date): PeriodContext {
    const today = this.startOfDay(anchor);

    if (period === 'day') {
      const todayKey = this.localDateKey(today);
      return {
        startKey: todayKey,
        endKey: todayKey,
        summaryLabel: `Today - ${this.formatLongDate(today)}`,
        detailLabel: this.formatLongDate(today),
        targetHours: 8,
      };
    }

    if (period === 'month') {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      return {
        startKey: this.localDateKey(start),
        endKey: this.localDateKey(end),
        summaryLabel: `${today.toLocaleDateString('en-US', { month: 'long' })} ${today.getFullYear()}`,
        detailLabel: `${today.toLocaleDateString('en-US', { month: 'long' })} ${today.getFullYear()}`,
        targetHours: this.workingDaysInRange(start, end) * 8,
      };
    }

    const start = this.startOfWeek(today);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return {
      startKey: this.localDateKey(start),
      endKey: this.localDateKey(end),
      summaryLabel: `Week of ${this.formatMonthDay(start)}`,
      detailLabel: `Week of ${this.formatMonthDay(start)} (${this.formatMonthDay(start)} - ${this.formatMonthDay(end)})`,
      targetHours: 40,
    };
  }

  private workingDaysInRange(start: Date, end: Date): number {
    let count = 0;
    const current = new Date(start);

    while (current <= end) {
      const day = current.getDay();
      if (day !== 0 && day !== 6) {
        count += 1;
      }
      current.setDate(current.getDate() + 1);
    }

    return count;
  }

  private reviewStatusRank(status: ApprovalSummaryStatus): number {
    switch (status) {
      case 'Pending':
        return 0;
      case 'Mixed':
        return 1;
      case 'Rejected':
        return 2;
      default:
        return 3;
    }
  }

  private startOfWeek(date: Date): Date {
    const normalized = this.startOfDay(date);
    const day = normalized.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    normalized.setDate(normalized.getDate() + diff);
    return normalized;
  }

  private startOfDay(date: Date): Date {
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  }

  private localDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private formatMonthInputValue(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }

  private formatWeekInputValue(date: Date): string {
    const monday = this.startOfWeek(date);
    const thursday = new Date(monday);
    thursday.setDate(monday.getDate() + 3);

    const isoYear = thursday.getFullYear();
    const januaryFourth = new Date(isoYear, 0, 4);
    const firstIsoWeek = this.startOfWeek(januaryFourth);
    const diffInDays = Math.round((monday.getTime() - firstIsoWeek.getTime()) / 86400000);
    const isoWeek = Math.floor(diffInDays / 7) + 1;

    return `${isoYear}-W${String(isoWeek).padStart(2, '0')}`;
  }

  private parseDateKey(dateKey: string): Date {
    const [year, month, day] = dateKey.split('-').map(Number);
    return this.startOfDay(new Date(year, month - 1, day));
  }

  private parseMonthInputValue(value: string): Date | null {
    const match = /^(\d{4})-(\d{2})$/.exec(value);
    if (!match) {
      return null;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    return this.startOfDay(new Date(year, month - 1, 1));
  }

  private parseWeekInputValue(value: string): Date | null {
    const match = /^(\d{4})-W(\d{2})$/.exec(value);
    if (!match) {
      return null;
    }

    const isoYear = Number(match[1]);
    const isoWeek = Number(match[2]);
    const januaryFourth = new Date(isoYear, 0, 4);
    const firstIsoWeek = this.startOfWeek(januaryFourth);
    const monday = new Date(firstIsoWeek);
    monday.setDate(firstIsoWeek.getDate() + (isoWeek - 1) * 7);
    return this.startOfDay(monday);
  }

  private formatMonthDay(date: Date): string {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  private formatLongDate(date: Date): string {
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }

  exportApprovedTimesheets(): void {
    const entries = this.canReview() ? this.approvedReviewEntries() : this.myApprovedEntries();
    if (!entries.length) {
      this.toast.info('No approved timesheets available to export.');
      return;
    }

    const { start_date, end_date } = this.readFilters();
    const nameSearch = this.nameSearch().trim();

    const apiCall = this.canReview()
      ? this.timesheetService.exportApprovedExcel(start_date || undefined, end_date || undefined, nameSearch || undefined)
      : this.timesheetService.exportMyApprovedExcel(start_date || undefined, end_date || undefined, nameSearch || undefined);

    apiCall.subscribe({
      next: (blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const timestamp = new Date().toISOString().split('T')[0];
        const filename = this.canReview() ? `approved_timesheets_${timestamp}.xlsx` : `my_approved_timesheets_${timestamp}.xlsx`;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: () => this.toast.error('Failed to export timesheets')
    });
  }

  private roundToSingleDecimal(value: number): number {
    return Math.round(value * 10) / 10;
  }
}
