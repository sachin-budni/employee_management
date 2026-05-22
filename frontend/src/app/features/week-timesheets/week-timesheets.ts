import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, signal, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { Task } from '../../core/models/task.model';
import { Timesheet, WeeklyTimesheetEntry } from '../../core/models/timesheet.model';
import { TaskService } from '../../core/services/task.service';
import { TimesheetService } from '../../core/services/timesheet.service';
import { HolidayService } from '../../core/services/holiday.service';
import { ToastService } from '../../shared/components/toast.service';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  LucideAngularModule,
  Plus,
  Save,
  Trash2,
  Calendar,
} from 'lucide-angular';
import { forkJoin } from 'rxjs';
import { FormsModule } from '@angular/forms';

interface WeekDay {
  iso: string;
  label: string;
  dayName: string;
  dateNumber: string;
  isWeekend: boolean;
  isHoliday: boolean;
  holidayName?: string;
}

interface DraftWeekRow {
  id: string;
  projectId: number | null;
  projectName: string;
  taskId: number | null;
  taskName: string;
  activity: string;
  dayHours: Record<string, string>;
  approvedDays: Record<string, boolean>;
  rejectedDays: Record<string, boolean>;
}

interface WeekProjectOption {
  id: number;
  name: string;
}

interface WeekTaskOption {
  id: number;
  title: string;
}

@Component({
  selector: 'app-week-timesheets',
  standalone: true,
  imports: [CommonModule, LucideAngularModule, FormsModule],
  templateUrl: './week-timesheets.html',
  styleUrl: './week-timesheets.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WeekTimesheets implements OnInit {
  public readonly auth = inject(AuthService);
  public readonly taskService = inject(TaskService);
  public readonly timesheetService = inject(TimesheetService);
  public readonly holidayService = inject(HolidayService);
  private readonly toast = inject(ToastService);

  readonly weeklyTargetHours = 40;
  readonly maxDailyHours = 9;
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

  readonly previousIcon = ChevronLeft;
  readonly nextIcon = ChevronRight;
  readonly saveIcon = Save;
  readonly exportIcon = FileSpreadsheet;
  readonly downloadIcon = Download;
  readonly addRowIcon = Plus;
  readonly removeRowIcon = Trash2;
  readonly loaderIcon = LoaderCircle;
  readonly calendarIcon = Calendar;

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly weekStart = signal(this.startOfWeek(new Date()));
  readonly loadedEntryCount = signal(0);
  private readonly myTasks = signal<Task[]>([]);

  readonly weekDays = computed<WeekDay[]>(() => {
    const start = this.weekStart();
    const holidays = this.holidayService.holidays();

    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const iso = this.localDateKey(date);
      const holiday = holidays.find(h => h.date === iso && !h.is_optional);

      return {
        iso,
        label: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        dayName: date.toLocaleDateString('en-US', { weekday: 'short' }),
        dateNumber: String(date.getDate()),
        isWeekend: index >= 5,
        isHoliday: !!holiday,
        holidayName: holiday?.name,
      };
    });
  });

  readonly draftRows = signal<DraftWeekRow[]>([this.createDraftRow()]);

  readonly taskOptions = computed(() => {
    return this.myTasks()
      .slice()
      .sort((left, right) => left.title.localeCompare(right.title));
  });

  readonly projectOptions = computed(() => {
    const projects = new Map<number, WeekProjectOption>();

    for (const task of this.taskOptions()) {
      if (!projects.has(task.project_id)) {
        projects.set(task.project_id, {
          id: task.project_id,
          name: this.projectNameForTask(task),
        });
      }
    }

    return Array.from(projects.values()).sort((left, right) => {
      const nameCompare = left.name.localeCompare(right.name);
      if (nameCompare !== 0) {
        return nameCompare;
      }
      return left.id - right.id;
    });
  });

  readonly employeeId = computed(() => this.auth.user()?.employee_id || 'Unavailable');
  readonly employeeName = computed(() => this.auth.fullName() || 'User');
  readonly weekLabel = computed(() => `Week of ${this.formatWeekLabel(this.weekStart())}`);
  readonly isCurrentWeek = computed(() => {
    return this.localDateKey(this.startOfWeek(new Date())) === this.localDateKey(this.weekStart());
  });

  readonly monthTimesheetCount = computed(() => {
    const ts = this.timesheetService.timesheets();
    const currentUserId = this.auth.user()?.id;
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const startOfMonth = new Date(year, month, 1);
    startOfMonth.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(23, 59, 59, 999);

    return ts.reduce((acc, t) => {
      if (currentUserId && t.user_id !== currentUserId) return acc;
      const parts = t.date.toString().split('-');
      if (parts.length === 3) {
        const d = new Date(+parts[0], +parts[1] - 1, +parts[2]);
        if (d >= startOfMonth && d <= today) {
          return acc + 1;
        }
      }
      return acc;
    }, 0);
  });

  readonly monthTotalHours = computed(() => {
    const ts = this.timesheetService.timesheets();
    const currentUserId = this.auth.user()?.id;
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const startOfMonth = new Date(year, month, 1);
    startOfMonth.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(23, 59, 59, 999);

    return ts.reduce((acc, t) => {
      if (currentUserId && t.user_id !== currentUserId) return acc;
      const parts = t.date.toString().split('-');
      if (parts.length === 3) {
        const d = new Date(+parts[0], +parts[1] - 1, +parts[2]);
        if (d >= startOfMonth && d <= today) {
          return acc + (t.hours || 0);
        }
      }
      return acc;
    }, 0);
  });

  readonly dayTotals = computed<Record<string, number>>(() => {
    const totals = this.createNumericDayMap();

    for (const row of this.draftRows()) {
      for (const day of this.weekDays()) {
        totals[day.iso] = this.roundToSingleDecimal(totals[day.iso] + this.parseHourValue(row.dayHours[day.iso]));
      }
    }

    return totals;
  });

  readonly weekTotal = computed(() => this.sumNumericRecord(this.dayTotals()));
  readonly progressLabel = computed(() => `${this.formatHours(this.weekTotal())} / ${this.weeklyTargetHours} hrs`);
  readonly draftHasHours = computed(() => {
    return this.draftRows().some((row) =>
      this.weekDays().some((day) => this.parseHourValue(row.dayHours[day.iso]) > 0)
    );
  });
  readonly canSaveWeek = computed(() => this.draftHasHours() || this.loadedEntryCount() > 0);

  ngOnInit(): void {
    this.holidayService.getAll().subscribe();
    if (!this.auth.hasRole(['Super Manager', 'Manager', 'Admin'])) {
      this.timesheetService.getMyTimesheets().subscribe();
    }
    this.loadWeekData();
  }

  addDraftRow(): void {
    this.draftRows.update((rows) => [...rows, this.createDraftRow()]);
  }

  removeDraftRow(rowId: string): void {
    this.draftRows.update((rows) => rows.filter((row) => row.id !== rowId));
  }

  changeWeek(offset: number): void {
    const next = new Date(this.weekStart());
    next.setDate(next.getDate() + offset * 7);
    this.weekStart.set(this.startOfWeek(next));
    this.loadWeekData();
  }

  hasApprovedDays(row: DraftWeekRow): boolean {
    return Object.values(row.approvedDays).some(Boolean);
  }

  isDayApproved(row: DraftWeekRow, dayIso: string): boolean {
    return !!row.approvedDays[dayIso];
  }

  isDayRejected(row: DraftWeekRow, dayIso: string): boolean {
    return !!row.rejectedDays[dayIso];
  }

  goToCurrentWeek(): void {
    this.weekStart.set(this.startOfWeek(new Date()));
    this.loadWeekData();
  }

  onProjectChange(rowId: string, projectId: number | null): void {
    const projectName = this.projectNameForId(projectId);

    this.draftRows.update((rows) =>
      rows.map((row) => {
        if (row.id !== rowId) return row;

        const nextRow = {
          ...row,
          projectId,
          projectName,
        };
        const filteredTasks = this.availableTaskOptions(nextRow);
        const taskStillValid = filteredTasks.some((task) => task.id === row.taskId);
        const nextTaskId = taskStillValid ? row.taskId : null;
        const nextTaskName = nextTaskId ? this.taskNameForId(nextTaskId) || row.taskName : '';
        const availableActivities = this.availableActivitiesForTask(nextTaskId, row.id);
        const nextActivity = availableActivities.includes(row.activity)
          ? row.activity
          : (availableActivities[0] || this.activityOptions[0]);

        return {
          ...row,
          projectId,
          projectName,
          taskId: nextTaskId,
          taskName: nextTaskName,
          activity: nextActivity,
        };
      })
    );
  }

  onTaskChange(rowId: string, taskId: number | null): void {
    const task = taskId ? this.taskOptions().find((option) => option.id === taskId) : null;
    const availableActivities = this.availableActivitiesForTask(taskId, rowId);

    if (taskId && availableActivities.length === 0) {
      this.toast.warning('That task already uses all available activities in other rows.');
      return;
    }

    this.draftRows.update((rows) =>
      rows.map((row) => {
        if (row.id !== rowId) return row;

        const nextActivity = availableActivities.includes(row.activity)
          ? row.activity
          : (availableActivities[0] || this.activityOptions[0]);

        return {
          ...row,
          projectId: task?.project_id ?? row.projectId,
          taskId,
          projectName: task ? this.projectNameForTask(task) : row.projectName,
          taskName: task?.title || '',
          activity: nextActivity,
        };
      })
    );
  }

  onActivityChange(rowId: string, activity: string): void {
    const row = this.draftRows().find((value) => value.id === rowId);
    if (!row) return;

    if (row.taskId) {
      if (this.isTaskActivitySelectedElsewhere(row.taskId, activity, rowId)) {
        this.toast.warning('That task and activity combination is already selected in another row.');
        return;
      }
    }

    this.draftRows.update((rows) =>
      rows.map((row) => (row.id === rowId ? { ...row, activity } : row))
    );
  }

  onHoursChange(rowId: string, dayIso: string, rawValue: string | number | null): void {
    if (this.isWeekend(dayIso)) {
      return;
    }

    const sanitized = this.sanitizeHourInput(rawValue == null ? '' : `${rawValue}`, this.maxDailyHours);
    const requestedHours = this.parseHourValue(sanitized);
    const allowedHours = this.remainingDailyCapacity(dayIso, rowId);
    const nextValue =
      requestedHours > allowedHours
        ? (allowedHours > 0 ? `${allowedHours}` : '')
        : sanitized;

    if (requestedHours > allowedHours && requestedHours > 0) {
      this.toast.warning(
        `${this.dayLabel(dayIso)} can only have ${this.maxDailyHours} hours in total.`
      );
    }

    this.draftRows.update((rows) =>
      rows.map((row) => {
        if (row.id !== rowId) return row;
        return {
          ...row,
          dayHours: {
            ...row.dayHours,
            [dayIso]: nextValue,
          },
        };
      })
    );
  }

  saveWeekTimesheet(): void {
    if (this.saving()) return;

    const overLimitDay = this.weekDays().find(
      (day) => !day.isWeekend && this.dayTotals()[day.iso] > this.maxDailyHours
    );
    if (overLimitDay) {
      this.toast.warning(
        `${overLimitDay.dayName} ${overLimitDay.dateNumber} cannot exceed ${this.maxDailyHours} hours.`
      );
      return;
    }

    const usedTaskActivities = new Set<string>();
    for (const row of this.draftRows()) {
      if (!row.taskId || !row.activity) continue;

      const taskKey = this.normalizedTaskActivityKey(row.taskId, row.activity);
      if (!taskKey) continue;

      if (usedTaskActivities.has(taskKey)) {
        this.toast.warning('The same task with the same activity cannot be used in multiple rows.');
        return;
      }

      usedTaskActivities.add(taskKey);
    }

    const payloadMap = new Map<string, WeeklyTimesheetEntry>();
    let invalidRows = 0;

    for (const row of this.draftRows()) {
      const rowHasHours = this.weekDays().some((day) => this.parseHourValue(row.dayHours[day.iso]) > 0);
      if (!rowHasHours) continue;

      if (!row.taskId || !row.activity) {
        invalidRows += 1;
        continue;
      }

      for (const day of this.weekDays()) {
        const hours = this.parseHourValue(row.dayHours[day.iso]);
        if (hours <= 0) continue;

        const key = this.entryKey(row.taskId, row.activity, day.iso);
        const current = payloadMap.get(key);
        if (current) {
          current.hours = this.roundToSingleDecimal(current.hours + hours);
          continue;
        }

        payloadMap.set(key, {
          task_id: row.taskId,
          date: day.iso,
          hours,
          activity: row.activity,
          description: null,
        });
      }
    }

    if (invalidRows > 0) {
      this.toast.warning('Pick a task and activity for every row that has hours before saving.');
      return;
    }

    const payloads = Array.from(payloadMap.values());
    if (payloads.length === 0 && this.loadedEntryCount() === 0) {
      this.toast.info('Enter hours in at least one cell before saving.');
      return;
    }

    this.saving.set(true);
    this.timesheetService.saveMyWeekTimesheets({
      week_start: this.localDateKey(this.weekStart()),
      entries: payloads,
    }).subscribe({
      next: (response) => {
        this.loadedEntryCount.set(response.entries.length);
        this.draftRows.set(this.buildDraftRowsFromEntries(response.entries, this.myTasks()));
        if (payloads.length === 0) {
          this.toast.success('Cleared the weekly timesheet entries for this week.');
        } else {
          this.toast.success(`Saved ${payloads.length} weekly timesheet entr${payloads.length === 1 ? 'y' : 'ies'}.`);
        }
        this.saving.set(false);
      },
      error: (error) => {
        this.saving.set(false);
        this.toast.error(error.error?.detail || 'Failed to save the weekly timesheet.');
      },
    });
  }

  // downloadAsExcel(): void {
  //   const header = [
  //     'Project Name',
  //     'Task Name',
  //     'Activity',
  //     ...this.weekDays().map((day) => `${day.dayName} ${day.dateNumber}`),
  //     'Total',
  //   ];

  //   const rows = [
  //     ...this.draftRows()
  //       .filter((row) => this.rowHasValue(row))
  //       .map((row) => [
  //         this.projectLabelForRow(row),
  //         this.taskLabelForDraft(row) || '-',
  //         row.activity || '-',
  //         ...this.weekDays().map((day) => {
  //           const hours = this.parseHourValue(row.dayHours[day.iso]);
  //           return hours > 0 ? this.formatHours(hours) : '-';
  //         }),
  //         this.formatHours(this.draftTotal(row)),
  //       ]),
  //     [
  //       'Daily Total',
  //       '',
  //       '',
  //       ...this.weekDays().map((day) => this.dayTotals()[day.iso] > 0 ? this.formatHours(this.dayTotals()[day.iso]) : '-'),
  //       this.formatHours(this.weekTotal()),
  //     ],
  //   ];

  //   const csv = [header, ...rows]
  //     .map((line) => line.map((value) => this.escapeCsv(value)).join(','))
  //     .join('\n');

  //   const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  //   const link = document.createElement('a');
  //   link.href = URL.createObjectURL(blob);
  //   link.download = `week-timesheet-${this.localDateKey(this.weekStart())}.csv`;
  //   link.click();
  //   URL.revokeObjectURL(link.href);
  // }

  taskOptionsForProject(projectId: number | null): Task[] {
    if (!projectId) return this.taskOptions();
    return this.taskOptions().filter((task) => task.project_id === projectId);
  }

  availableTaskOptions(row: DraftWeekRow): Task[] {
    return this.taskOptionsForProject(row.projectId).filter((task) => {
      return row.taskId === task.id || this.availableActivitiesForTask(task.id, row.id).length > 0;
    });
  }

  projectOptionsForRow(row: DraftWeekRow): WeekProjectOption[] {
    const options = this.projectOptions();
    if (!row.projectId || options.some((project) => project.id === row.projectId)) {
      return options;
    }
    return [
      {
        id: row.projectId,
        name: row.projectName || `Project ${row.projectId}`,
      },
      ...options,
    ];
  }

  taskOptionsForRow(row: DraftWeekRow): WeekTaskOption[] {
    const options = this.availableTaskOptions(row).map((task) => ({
      id: task.id,
      title: task.title,
    }));

    if (!row.taskId || options.some((task) => task.id === row.taskId)) {
      return options;
    }

    return [
      {
        id: row.taskId,
        title: row.taskName || `Task #${row.taskId}`,
      },
      ...options,
    ];
  }

  availableActivityOptions(row: DraftWeekRow): string[] {
    const availableActivities = this.availableActivitiesForTask(row.taskId, row.id);
    if (availableActivities.length === 0) {
      return this.activityOptions;
    }
    return availableActivities;
  }

  isWeekend(dayIso: string): boolean {
    return this.weekDays().some((day) => day.iso === dayIso && day.isWeekend);
  }

  remainingDailyCapacity(dayIso: string, rowId: string): number {
    if (this.isWeekend(dayIso)) {
      return 0;
    }

    const draftHoursFromOtherRows = this.draftRows().reduce((sum, row) => {
      if (row.id === rowId) {
        return sum;
      }
      return sum + this.parseHourValue(row.dayHours[dayIso]);
    }, 0);

    return this.roundToSingleDecimal(
      Math.max(0, this.maxDailyHours - draftHoursFromOtherRows)
    );
  }

  draftTotal(row: DraftWeekRow): number {
    return this.weekDays().reduce((sum, day) => sum + this.parseHourValue(row.dayHours[day.iso]), 0);
  }

  projectLabelForRow(row: DraftWeekRow): string {
    if (!row.projectId) {
      return row.projectName || '-';
    }
    return `${row.projectId} - ${row.projectName || `Project ${row.projectId}`}`;
  }

  taskLabelForDraft(row: DraftWeekRow): string {
    if (row.taskId && row.taskName) return `${row.taskId} - ${row.taskName}`;
    if (row.taskName) return row.taskName;
    if (!row.taskId) return '';
    return `${row.taskId} - ${this.taskOptions().find((task) => task.id === row.taskId)?.title || `Task ${row.taskId}`}`;
  }

  formatHours(value: number): string {
    if (Number.isInteger(value)) return `${value}`;
    return value.toFixed(1);
  }

  private loadWeekData(): void {
    this.loading.set(true);
    const weekStart = this.localDateKey(this.weekStart());
    forkJoin({
      tasks: this.taskService.fetchMyTasks(),
      week: this.timesheetService.getMyWeekTimesheets(weekStart),
    }).subscribe({
      next: ({ tasks, week }) => {
        this.myTasks.set(tasks);
        this.loadedEntryCount.set(week.entries.length);
        this.draftRows.set(this.buildDraftRowsFromEntries(week.entries, tasks));
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.toast.error(error.error?.detail || 'Failed to load weekly timesheet data.');
      },
    });
  }

  private resetDraftRows(): void {
    this.loadedEntryCount.set(0);
    this.draftRows.set([this.createDraftRow()]);
  }

  private createDraftRow(): DraftWeekRow {
    return {
      id: this.createRowId(),
      projectId: null,
      projectName: '',
      taskId: null,
      taskName: '',
      activity: this.activityOptions[0],
      dayHours: this.createStringDayMap(),
      approvedDays: {},
      rejectedDays: {},
    };
  }

  private createNumericDayMap(): Record<string, number> {
    return Object.fromEntries(this.weekDays().map((day) => [day.iso, 0]));
  }

  private createStringDayMap(): Record<string, string> {
    return Object.fromEntries(this.weekDays().map((day) => [day.iso, '']));
  }

  private projectNameForTask(task: Task): string {
    return task.project_name?.trim() || 'General';
  }

  private projectNameForId(projectId: number | null): string {
    if (!projectId) {
      return '';
    }
    return this.projectOptions().find((project) => project.id === projectId)?.name || '';
  }

  private taskNameForId(taskId: number | null): string {
    if (!taskId) {
      return '';
    }
    return this.taskOptions().find((task) => task.id === taskId)?.title || '';
  }

  private buildDraftRowsFromEntries(entries: Timesheet[], tasks: Task[]): DraftWeekRow[] {
    const taskMap = new Map(tasks.map((task) => [task.id, task]));
    const groupedRows = new Map<string, DraftWeekRow>();

    for (const entry of entries) {
      if (!entry.task_id) {
        continue;
      }

      const task = taskMap.get(entry.task_id);
      const activity = entry.activity || this.activityOptions[0];
      const rowKey = `${entry.task_id}|${this.normalizedActivity(activity)}`;
      const existingRow = groupedRows.get(rowKey) ?? {
        id: this.createRowId(),
        projectId: task?.project_id ?? entry.project_id ?? null,
        projectName: entry.project_name || (task ? this.projectNameForTask(task) : ''),
        taskId: entry.task_id,
        taskName: entry.task_name || task?.title || `Task #${entry.task_id}`,
        activity,
        dayHours: this.createStringDayMap(),
        approvedDays: {},
        rejectedDays: {},
      };

      existingRow.dayHours[entry.date.slice(0, 10)] = this.formatHours(entry.hours);
      existingRow.approvedDays[entry.date.slice(0, 10)] = entry.status === 'Approved';
      existingRow.rejectedDays[entry.date.slice(0, 10)] = entry.status === 'Rejected';
      groupedRows.set(rowKey, existingRow);
    }

    const rows = Array.from(groupedRows.values()).sort((left, right) => {
      const projectCompare = left.projectName.localeCompare(right.projectName);
      if (projectCompare !== 0) {
        return projectCompare;
      }

      const leftTaskName = this.taskLabelForDraft(left);
      const rightTaskName = this.taskLabelForDraft(right);
      const taskCompare = leftTaskName.localeCompare(rightTaskName);
      if (taskCompare !== 0) {
        return taskCompare;
      }

      return left.activity.localeCompare(right.activity);
    });

    return rows.length > 0 ? rows : [this.createDraftRow()];
  }

  private availableActivitiesForTask(taskId: number | null, rowId: string): string[] {
    if (!taskId) {
      return this.activityOptions;
    }

    return this.activityOptions.filter((activity) => {
      return !this.isTaskActivitySelectedElsewhere(taskId, activity, rowId);
    });
  }

  private isTaskActivitySelectedElsewhere(taskId: number, activity: string, rowId: string): boolean {
    const taskActivityKey = this.normalizedTaskActivityKey(taskId, activity);
    if (!taskActivityKey) {
      return false;
    }

    return this.draftRows().some((row) => {
      if (row.id === rowId || !row.taskId || !row.activity) {
        return false;
      }

      return this.normalizedTaskActivityKey(row.taskId, row.activity) === taskActivityKey;
    });
  }

  private normalizedActivity(activity: string | undefined): string {
    return activity?.trim().toLowerCase() || '';
  }

  private normalizedTaskActivityKey(taskId: number | null | undefined, activity: string | undefined): string {
    const normalizedActivity = this.normalizedActivity(activity);
    if (!taskId || !normalizedActivity) {
      return '';
    }
    return `${taskId}|${normalizedActivity}`;
  }

  private startOfWeek(date: Date): Date {
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    const day = normalized.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    normalized.setDate(normalized.getDate() + diff);
    return normalized;
  }

  private localDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private formatWeekLabel(date: Date): string {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  }

  private dayLabel(dayIso: string): string {
    const day = this.weekDays().find((value) => value.iso === dayIso);
    return day ? `${day.dayName} ${day.dateNumber}` : dayIso;
  }

  private parseHourValue(value: string): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return this.roundToSingleDecimal(Math.min(parsed, 24));
  }

  private sanitizeHourInput(value: string, max: number): string {
    const cleaned = value.replace(/[^0-9.]/g, '');
    if (!cleaned) return '';
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) return '';
    return `${this.roundToSingleDecimal(Math.min(Math.max(parsed, 0), max))}`;
  }

  private roundToSingleDecimal(value: number): number {
    return Math.round(value * 10) / 10;
  }

  private sumNumericRecord(record: Record<string, number>): number {
    return this.roundToSingleDecimal(
      Object.values(record).reduce((sum, value) => sum + value, 0)
    );
  }

  private rowHasValue(row: DraftWeekRow): boolean {
    return !!row.projectId || !!row.projectName || !!row.taskId || this.draftTotal(row) > 0;
  }

  private entryKey(taskId: number | null, activity: string, date: string): string {
    return `${taskId ?? 'general'}|${activity}|${date}`;
  }

  private escapeCsv(value: string): string {
    const normalized = `${value ?? ''}`.replace(/"/g, '""');
    return `"${normalized}"`;
  }

  private createRowId(): string {
    return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
}
