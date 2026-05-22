import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, signal, computed } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { AttendanceService } from '../../core/services/attendance.service';
import { TaskService } from '../../core/services/task.service';
import { TimesheetService } from '../../core/services/timesheet.service';
import { LeaveService } from '../../core/services/leave.service';
import { UserService } from '../../core/services/user.service';
import { DashboardCardComponent } from '../../shared/components/dashboard-card.component';
import { DataTableComponent, TableColumn, TableAction } from '../../shared/components/data-table.component';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { ToastService } from '../../shared/components/toast.service';
import { AttendanceReport, MyAttendanceStatus } from '../../core/models/attendance.model';
import { Timesheet } from '../../core/models/timesheet.model';
import { LeaveFairnessReport, TaskDistributionEntry } from '../../core/models/governance.model';
import { CalendarDays, CalendarOff, ClipboardList, Clock, Hourglass, Mail, UserCheck, Users, XCircle, CheckCircle, Timer, MoreHorizontal, Circle, Plus, LucideAngularModule, Download, SlidersHorizontal, TrendingUp, TrendingDown, Activity, Search, LogIn, LogOut, Building2, Hospital, TentTree } from 'lucide-angular';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';
import { GovernanceService } from '../../core/services/governance.service';
import { environment } from '../../../environments/environment';
import { RouterLink } from '@angular/router';
import { RouteAccessService } from '../../core/auth/route-access.service';
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule, DashboardCardComponent, DataTableComponent, ReactiveFormsModule, FormsModule,
    LucideAngularModule, BaseChartDirective,
    RouterLink
  ],
  templateUrl: `./dashboard.component.html`,
})
export class DashboardComponent implements OnInit {
  // Lucide icon references
  usersIcon = Users;
  userCheckIcon = UserCheck;
  xCircleIcon = XCircle;
  tentTreeIcon = TentTree;
  calendarOffIcon = CalendarOff;
  clipboardListIcon = ClipboardList;
  hourglassIcon = Hourglass;
  mailIcon = Mail;
  calendarDaysIcon = CalendarDays;
  clockIcon = Clock;
  checkCircleIcon = CheckCircle;
  clipboardIcon = ClipboardList;
  calendarIcon = CalendarDays;
  timerIcon = Timer;
  moreIcon = MoreHorizontal;
  circleIcon = Circle;
  plusIcon = Plus;
  downloadIcon = Download;
  filterIcon = SlidersHorizontal;
  trendUpIcon = TrendingUp;
  trendDownIcon = TrendingDown;
  activityIcon = Activity;
  searchIcon = Search;
  logInIcon = LogIn;
  logOutIcon = LogOut;
  buildingIcon = Building2;
  hospitalIcon = Hospital;

  report = signal<AttendanceReport[]>([]);
  myAttendanceStatus = signal<MyAttendanceStatus | null>(null);
  checkForm: FormGroup;
  approvalTab = signal<'timesheets' | 'leaves'>('timesheets');
  hrTaskDistribution = signal<TaskDistributionEntry[]>([]);
  leaveFairnessReport = signal<LeaveFairnessReport | null>(null);
  hrTimesheets = signal<Timesheet[]>([]);

  // Trend data
  trendLabels = signal<string[]>([]);
  trendPresent = signal<number[]>([]);
  trendAbsent = signal<number[]>([]);

  currentPeriod = computed(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const sameMonth = start.getMonth() === end.getMonth();
    const fullFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
    const endFormatter = new Intl.DateTimeFormat('en-US', { month: sameMonth ? undefined : 'short', day: 'numeric', year: 'numeric' });
    return `${fullFormatter.format(start)} - ${endFormatter.format(end)}`;
  });

  allTaskPending = computed(() => {
    if (this.shouldUseGovernanceTaskData()) {
      return this.hrTaskDistribution().reduce((sum, entry) => sum + entry.pending, 0);
    }
    return this.taskService.tasks().filter(t => t.status === 'Pending').length;
  });
  allTaskInProgress = computed(() => {
    if (this.shouldUseGovernanceTaskData()) {
      return this.hrTaskDistribution().reduce((sum, entry) => sum + entry.in_progress, 0);
    }
    return this.taskService.tasks().filter(t => t.status === 'InProgress').length;
  });
  allTaskDone = computed(() => {
    if (this.shouldUseGovernanceTaskData()) {
      return this.hrTaskDistribution().reduce((sum, entry) => sum + entry.completed, 0);
    }
    return this.taskService.tasks().filter(t => t.status === 'Completed').length;
  });

  taskSuccessRate = computed(() => {
    const total = this.shouldUseGovernanceTaskData()
      ? this.hrTaskDistribution().reduce((sum, entry) => sum + entry.total_tasks, 0)
      : this.allTaskDone() + this.allTaskInProgress() + this.allTaskPending();
    if (total === 0) return 0;
    return Math.round((this.allTaskDone() / total) * 100);
  });

  taskDashOffset = computed(() => {
    const circumference = 238.76;
    return circumference - (circumference * this.taskSuccessRate() / 100);
  });

  // HR Timesheet chart data
  hrTsApproved = computed(() => this.hrTimesheets().filter(t => t.status === 'Approved').length);
  hrTsPending = computed(() => this.hrTimesheets().filter(t => t.status === 'Pending').length);
  hrTsRejected = computed(() => this.hrTimesheets().filter(t => t.status === 'Rejected').length);
  hrTsTotal = computed(() => this.hrTimesheets().length);
  hrTsTotalHours = computed(() => this.hrTimesheets().reduce((sum, t) => sum + t.hours, 0));
  hrTsApprovalRate = computed(() => {
    const total = this.hrTsTotal();
    if (total === 0) return 0;
    return Math.round((this.hrTsApproved() / total) * 100);
  });
  hrTsDashOffset = computed(() => {
    const circumference = 238.76;
    return circumference - (circumference * this.hrTsApprovalRate() / 100);
  });

  // HR Top performer by approved timesheet hours
  hrTopPerformer = computed(() => {
    const timesheets = this.hrTimesheets().filter(t => t.status === 'Approved');
    const users = this.userService.users();
    const userMap = new Map(users.map(u => [u.id, u]));
    const hoursMap = new Map<number, number>();

    for (const ts of timesheets) {
      hoursMap.set(ts.user_id, (hoursMap.get(ts.user_id) || 0) + ts.hours);
    }

    let winner: { name: string; hours: number } | null = null;
    for (const [userId, hours] of hoursMap.entries()) {
      const user = userMap.get(userId);
      if (!user) continue;
      const entry = { name: `${user.first_name} ${user.last_name ?? ''}`.trim(), hours };
      if (!winner || entry.hours > winner.hours) winner = entry;
    }

    return winner ?? { name: 'No data yet', hours: 0 };
  });

  hrTopPerformerInitials = computed(() => {
    const name = this.hrTopPerformer().name;
    if (name === 'No data yet') return '--';
    return name.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('');
  });

  avgPresentRate = computed(() => this.averagePercentage(this.trendPresent()));
  avgAbsentRate = computed(() => this.averagePercentage(this.trendAbsent()));

  resourceUtilization = computed(() => {
    const report = this.attendanceService.todayReport();
    if (!report?.total_employees) return 0;
    return Math.round((report.present / report.total_employees) * 100);
  });
  leaveApprovalRate = computed(() => {
    const rate = this.leaveFairnessReport()?.org_average_approval_rate ?? 0;
    return rate.toFixed(1);
  });
  leaveApprovalHighlight = computed(() => {
    const bestDepartment = this.leaveFairnessReport()?.by_department
      .slice()
      .sort((a, b) => b.approval_rate - a.approval_rate)[0];
    if (!bestDepartment) return 'Awaiting leave decision history from the backend.';
    return `${bestDepartment.department || 'Unassigned'} leads with ${bestDepartment.approval_rate.toFixed(1)}% approvals.`;
  });

  topPerformer = computed(() => {
    if (this.shouldUseGovernanceTaskData()) {
      let winner: { name: string; rate: number; completed: number } | null = null;

      for (const entry of this.hrTaskDistribution()) {
        if (entry.total_tasks === 0) continue;
        const rate = Math.round((entry.completed / entry.total_tasks) * 100);
        const candidate = {
          name: entry.user_name,
          rate,
          completed: entry.completed,
        };
        if (!winner || candidate.rate > winner.rate || (candidate.rate === winner.rate && candidate.completed > winner.completed)) {
          winner = candidate;
        }
      }

      return winner ?? { name: 'No data yet', rate: 0, completed: 0 };
    }

    const users = this.userService.users();
    const userMap = new Map(users.map(u => [u.id, u]));
    const scoreboard = new Map<number, { total: number; completed: number }>();

    for (const task of this.taskService.tasks()) {
      if (task.status === 'Cancelled') continue;
      for (const assignee of task.assignees) {
        const current = scoreboard.get(assignee.id) ?? { total: 0, completed: 0 };
        current.total += 1;
        if (task.status === 'Completed') current.completed += 1;
        scoreboard.set(assignee.id, current);
      }
    }

    let winner: { name: string; rate: number; completed: number } | null = null;

    for (const [userId, stats] of scoreboard.entries()) {
      const user = userMap.get(userId);
      if (!user || stats.total === 0) continue;
      const rate = Math.round((stats.completed / stats.total) * 100);
      const entry = {
        name: `${user.first_name} ${user.last_name ?? ''}`.trim(),
        rate,
        completed: stats.completed,
      };

      if (!winner || entry.rate > winner.rate || (entry.rate === winner.rate && entry.completed > winner.completed)) {
        winner = entry;
      }
    }

    return winner ?? { name: 'No data yet', rate: 0, completed: 0 };
  });

  topPerformerName = computed(() => this.topPerformer().name);
  topPerformerRate = computed(() => this.topPerformer().rate);
  topPerformerInitials = computed(() => {
    const name = this.topPerformer().name;
    if (name === 'No data yet') return '--';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0]?.toUpperCase() ?? '')
      .join('');
  });

  readonly inlineChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: { display: false },
    },
    elements: {
      line: {
        tension: 0.4,
        borderWidth: 3,
      },
      point: {
        radius: 0,
        hoverRadius: 4,
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: '#9ca3af',
          maxRotation: 0,
          autoSkip: true,
          maxTicksLimit: 6,
        },
      },
      y: {
        beginAtZero: true,
        suggestedMax: 100,
        border: { display: false },
        ticks: {
          color: '#9ca3af',
          stepSize: 20,
        },
        grid: {
          color: 'rgba(229, 231, 235, 0.7)',
          drawTicks: false,
        },
      },
    },
  };

  get inlineChartData(): ChartConfiguration<'line'>['data'] {
    return {
      labels: this.trendLabels(),
      datasets: [
        {
          data: this.trendPresent(),
          borderColor: '#5B5CE6',
          backgroundColor: 'rgba(91, 92, 230, 0.08)',
          fill: true,
        },
        {
          data: this.trendAbsent(),
          borderColor: 'rgba(239, 68, 68, 0.7)',
          backgroundColor: 'rgba(239, 68, 68, 0.04)',
          fill: true,
        },
      ],
    };
  }

  // Today's attendance enriched with employee names for Reception
  receptionSearch = signal('');

  todayAttendanceEnriched = computed(() => {
    const records = this.attendanceService.records().slice(0, 50);
    const users = this.userService.users();
    const userMap = new Map(users.map(u => [u.id, u]));
    return records.map(r => {
      const user = userMap.get(r.user_id);
      return {
        ...r,
        employee_id: user?.employee_id || `#${r.user_id}`,
        employee_name: user ? `${user.first_name} ${user.last_name ?? ''}`.trim() : 'Unknown',
      };
    });
  });

  filteredTodayAttendance = computed(() => {
    const search = this.receptionSearch().toLowerCase().trim();
    const rows = this.todayAttendanceEnriched();
    if (!search) return rows;
    return rows.filter(r => r.employee_name.toLowerCase().includes(search) || r.employee_id.toLowerCase().includes(search));
  });

  // Employee table data for Reception directory with today's attendance status
  employeeTableData = computed(() => {
    const records = this.attendanceService.records();
    const attendanceMap = new Map<number, { checked_in: boolean; checked_out: boolean; latest_at: number }>();
    for (const r of records) {
      const recordTime = new Date(r.updated_at || r.created_at).getTime();
      const existing = attendanceMap.get(r.user_id);
      if (existing && existing.latest_at > recordTime) continue;
      attendanceMap.set(r.user_id, {
        checked_in: !!r.check_in,
        checked_out: !!r.check_out,
        latest_at: recordTime,
      });
    }
    return this.userService.users()
      .filter(u => u.is_active && u.role !== 'Reception' && u.role !== 'Admin')
      .map(u => {
        const att = attendanceMap.get(u.id);
        let attendance_status = 'Not Marked';
        if (att?.checked_in && att?.checked_out) attendance_status = 'Checked Out';
        else if (att?.checked_in) attendance_status = 'Checked In';
        return {
          employee_id: u.employee_id,
          name: `${u.first_name} ${u.last_name ?? ''}`.trim(),
          role: u.role,
          department: u.department || '—',
          work_location: u.work_location || '—',
          attendance_status,
        };
      });
  });

  employeeColumns: TableColumn[] = [
    { key: 'employee_id', label: 'Emp ID', sortable: true },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'role', label: 'Role', type: 'badge', sortable: true },
    { key: 'department', label: 'Department', sortable: true },
    { key: 'work_location', label: 'Work Location', type: 'badge', sortable: true },
    { key: 'attendance_status', label: 'Today', type: 'badge', sortable: true },
  ];

  employeeActions: TableAction[] = [
    { label: 'Check In', action: 'checkin', color: 'green', show: (row) => row.attendance_status === 'Not Marked' || row.attendance_status === 'Checked Out' },
    { label: 'Check Out', action: 'checkout', color: 'red', show: (row) => row.attendance_status === 'Checked In' },
  ];

  // Approval columns
  timesheetApprovalColumns: TableColumn[] = [
    { key: 'employee_id', label: 'Emp ID', sortable: true },
    { key: 'employee_name', label: 'Name', sortable: true },
    { key: 'date', label: 'Date', sortable: true, type: 'datetime' },
    { key: 'hours', label: 'Hours', type: 'number' },
    { key: 'description', label: 'Description' },
    { key: 'status', label: 'Status', type: 'badge' },
  ];

  leaveApprovalColumns: TableColumn[] = [
    { key: 'employee_id', label: 'Emp ID', sortable: true },
    { key: 'employee_name', label: 'Name', sortable: true },
    { key: 'leave_type', label: 'Type', type: 'badge' },
    { key: 'start_date', label: 'From', sortable: true, type: 'date' },
    { key: 'end_date', label: 'To', type: 'date' },
    { key: 'reason', label: 'Reason' },
  ];

  approvalActions: TableAction[] = [
    { label: 'Approve', action: 'approve', color: 'green', show: (row) => row.status === 'Pending' },
    { label: 'Reject', action: 'reject', color: 'red', show: (row) => row.status === 'Pending' },
  ];

  leaveApprovalActions: TableAction[] = [];


  constructor(
    public auth: AuthService,
    public attendanceService: AttendanceService,
    public taskService: TaskService,
    public timesheetService: TimesheetService,
    public leaveService: LeaveService,
    public userService: UserService,
    private governanceService: GovernanceService,
    private toast: ToastService,
    private http: HttpClient,
    fb: FormBuilder,
    private routeAccess: RouteAccessService
  ) {
    this.checkForm = fb.group({
      employee_id: ['', Validators.required],
      notes: [''],
    });
  }

  accessLeaves = true;

  ngOnInit(): void {
    const role = this.auth.userRole();

    if (role && ['HR', 'Admin', 'Super Manager', 'Manager', 'Reception'].includes(role)) {
      this.attendanceService.getReport().subscribe(r => this.report.set(r));
    }

    if (role && ['Employee', 'Super Manager', 'Manager', 'HR'].includes(role)) {
      this.attendanceService.getMyStatus().subscribe({
        next: (s) => this.myAttendanceStatus.set(s),
        error: () => this.myAttendanceStatus.set(null),
      });
    }

    this.accessLeaves = this.routeAccess.canAccess('/leaves', role);
    console.log(this.accessLeaves);
    if (role === 'Reception') {
      this.userService.getAll().subscribe();
      const today = this.getLocalDateKey();
      this.attendanceService.getAll({ start_date: today, end_date: today }).subscribe();
    }

    if (role === 'Manager' || role === 'Super Manager') {
      this.userService.getAll().subscribe();
      this.taskService.getAll().subscribe();
      this.http.get<{ total: number; items: Timesheet[] }>(`${environment.apiUrl}/timesheets/?limit=500`).subscribe({
        next: (res) => this.hrTimesheets.set(res.items || []),
        error: () => this.hrTimesheets.set([]),
      });
    }

    if (role === 'Manager' || role === 'Super Manager' || role === 'Admin') {
      this.timesheetService.getAll('Pending').subscribe();
      if (this.accessLeaves) {
        this.leaveService.getAll().subscribe();
      }
    }

    if (role === 'Employee') {
      this.taskService.getMyTasks().subscribe();
      this.timesheetService.getMyTimesheets().subscribe();
      if (this.accessLeaves) {
        this.leaveService.getMyLeaves().subscribe();
      }
      this.attendanceService.getMyAttendance().subscribe();
    }

    if (role === 'HR' || role === 'Admin') {
      // this.userService.getAll().subscribe();
      if (this.accessLeaves) {
        this.leaveService.getAll().subscribe();
      }
      this.loadHrAnalytics();
    }

    if (role === 'Manager' || role === 'Super Manager' || role === 'HR' || role === 'Admin') {
      this.loadAttendanceTrendData();
    }
  }

  isRole(role: string): boolean {
    return this.auth.userRole() === role;
  }

  pendingLeavesCount = computed(() => 0);
  pendingTimesheets = computed(() => this.timesheetService.timesheets().filter(t => t.status === 'Pending').length);
  activeTasks = computed(() => this.taskService.tasks().filter(t => t.status !== 'Completed' && t.status !== 'Cancelled').length);

  pendingTimesheetsList = computed(() => {
    const users = this.userService.users();
    const userMap = new Map(users.map(u => [u.id, u]));
    return this.timesheetService.timesheets().filter(t => t.status === 'Pending').map(t => {
      const user = userMap.get(t.user_id);
      return { ...t, employee_id: user?.employee_id || `#${t.user_id}`, employee_name: user ? `${user.first_name} ${user.last_name ?? ''}`.trim() : 'Unknown' };
    });
  });
  pendingLeavesList = computed(() => []);

  // Employee computed values
  myPendingTasks = computed(() => this.taskService.tasks().filter(t => t.status === 'Pending').length);
  myApprovedLeaves = computed(() => {
    return this.leaveService.leaves().reduce((sum, l) => {
      const start = new Date(l.start_date);
      const end = new Date(l.end_date);
      const days = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      return sum + (days > 0 ? days : 1);
    }, 0);
  });
  myTaskTotal = computed(() => this.taskService.tasks().length);
  myTaskPending = computed(() => this.taskService.tasks().filter(t => t.status === 'Pending').length);
  myTaskInProgress = computed(() => this.taskService.tasks().filter(t => t.status === 'InProgress').length);
  myTaskCompleted = computed(() => this.taskService.tasks().filter(t => t.status === 'Completed').length);

  taskCompletionStr = computed(() => {
    const total = this.myTaskCompleted() + this.myTaskInProgress() + this.myTaskPending();
    if (total === 0) return '0';
    return Math.round((this.myTaskCompleted() / total) * 100).toString();
  });

  myMonthTimesheetCount = computed(() => {
    const ts = this.timesheetService.timesheets();
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const startOfMonth = new Date(year, month, 1);
    startOfMonth.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(23, 59, 59, 999);

    return ts.reduce((acc, t) => {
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

  dashOffset = computed(() => {
    const percentage = parseInt(this.taskCompletionStr(), 10) || 0;
    return 251.2 - (251.2 * percentage / 100);
  });

  currentWeekTimesheets = computed(() => {
    const ts = this.timesheetService.timesheets();
    const now = new Date();
    const day = now.getDay(); // 0 is Sunday, 1 is Monday...

    // Normalize to current week's Monday
    const startOfWeek = new Date(now);
    // If it's Sunday (0), go back 6 days. Else go back (day - 1) days.
    const diffToMonday = day === 0 ? 6 : day - 1;
    startOfWeek.setDate(now.getDate() - diffToMonday);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 4); // Friday
    endOfWeek.setHours(23, 59, 59, 999);

    const dailyHours = [0, 0, 0, 0, 0];
    let weekTotal = 0;

    ts.forEach(t => {
      // Safe parsing: YYYY-MM-DD to local date
      const parts = t.date.toString().split('-');
      if (parts.length !== 3) return;
      const d = new Date(+parts[0], +parts[1] - 1, +parts[2]);

      if (d >= startOfWeek && d <= endOfWeek) {
        const dayIdx = d.getDay() - 1; // 0 for Monday...
        if (dayIdx >= 0 && dayIdx <= 4) {
          dailyHours[dayIdx] += t.hours;
          weekTotal += t.hours;
        }
      }
    });

    return { dailyHours, weekTotal };
  });

  // Weekly Attendance Stats for Donut
  currentWeekAttendance = computed(() => {
    const records = this.attendanceService.records();
    const now = new Date();
    const day = now.getDay();
    const startOfWeek = new Date(now);
    const diffToMonday = day === 0 ? 6 : day - 1;
    startOfWeek.setDate(now.getDate() - diffToMonday);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 4);
    endOfWeek.setHours(23, 59, 59, 999);

    const stats = { present: 0, late: 0, absent: 0, leave: 0 };
    // Track days we've seen to avoid duplicates in the count
    const seenDays = new Set<string>();

    records.forEach(r => {
      const dateStr = r.date || (r.check_in ? r.check_in.split('T')[0] : '');
      if (!dateStr) return;

      const parts = dateStr.split('-');
      const d = new Date(+parts[0], +parts[1] - 1, +parts[2]);

      if (d >= startOfWeek && d <= endOfWeek) {
        const dateKey = dateStr;
        if (seenDays.has(dateKey)) return;
        seenDays.add(dateKey);

        if (r.status === 'Present') stats.present++;
        else if (r.status === 'Late') stats.late++;
        else if (r.status === 'Absent') stats.absent++;
        else if (r.status === 'OnLeave') stats.leave++;
      }
    });

    return stats;
  });

  attPresentDays = computed(() => this.currentWeekAttendance().present + this.currentWeekAttendance().late);
  attOnTime = computed(() => this.currentWeekAttendance().present);
  attLate = computed(() => this.currentWeekAttendance().late);

  attDashArray = computed(() => {
    const stats = this.currentWeekAttendance();
    const total = 5; // Working days
    const circumference = 251.2;
    return {
      present: `${(stats.present / total) * circumference} ${circumference}`,
      late: `${(stats.late / total) * circumference} ${circumference}`,
      absent: `${((stats.absent + stats.leave) / total) * circumference} ${circumference}`
    };
  });

  attDashOffset = computed(() => {
    const stats = this.currentWeekAttendance();
    const total = 5;
    const circumference = 251.2;
    const present = (stats.present / total) * circumference;
    const late = (stats.late / total) * circumference;

    return {
      present: 251.2,
      late: 251.2 - present,
      absent: 251.2 - present - late
    };
  });

  dailyAverage = computed(() => {
    return (this.currentWeekTimesheets().weekTotal / 5).toFixed(1);
  });

  myWeekHours = computed(() => {
    return this.currentWeekTimesheets().weekTotal.toFixed(1);
  });

  barHeights = computed(() => {
    const hours = this.currentWeekTimesheets().dailyHours;
    return hours.map(h => `${Math.min(200, Math.max(12, h * (200 / 12)))}px`); // Max 200px (12 hours base), min 12px for empty bar
  });

  totalLogged = computed(() => {
    return this.currentWeekTimesheets().weekTotal.toFixed(1);
  });

  overtime = computed(() => {
    const total = this.currentWeekTimesheets().weekTotal;
    return Math.max(0, total - 40).toFixed(1);
  });

  billable = computed(() => {
    return this.currentWeekTimesheets().weekTotal.toFixed(1);
  });

  productivity = computed(() => {
    const total = this.currentWeekTimesheets().weekTotal;
    if (total === 0) return '0';
    return this.taskCompletionStr(); // Using task completion as a metric for productivity
  });

  checkIn(): void {
    this.attendanceService.checkIn(this.checkForm.value).subscribe({
      next: () => {
        this.toast.success('Check-in recorded');
        this.checkForm.reset();
        this.refreshReceptionData();
      },
      error: (err) => this.toast.error(err.error?.detail || 'Check-in failed'),
    });
  }

  checkOut(): void {
    this.attendanceService.checkOut(this.checkForm.value).subscribe({
      next: () => {
        this.toast.success('Check-out recorded');
        this.checkForm.reset();
        this.refreshReceptionData();
      },
      error: (err) => this.toast.error(err.error?.detail || 'Check-out failed'),
    });
  }

  onEmployeeAction(event: { action: string; row: any }): void {
    const empId = event.row.employee_id;
    if (event.action === 'checkin') {
      this.attendanceService.checkIn({ employee_id: empId }).subscribe({
        next: () => {
          this.toast.success(`${event.row.name} checked in`);
          this.refreshReceptionData();
        },
        error: (err) => this.toast.error(err.error?.detail || 'Check-in failed'),
      });
    } else if (event.action === 'checkout') {
      this.attendanceService.checkOut({ employee_id: empId }).subscribe({
        next: () => {
          this.toast.success(`${event.row.name} checked out`);
          this.refreshReceptionData();
        },
        error: (err) => this.toast.error(err.error?.detail || 'Check-out failed'),
      });
    }
  }

  private refreshReceptionData(): void {
    this.attendanceService.getReport().subscribe(r => this.report.set(r));
    const today = this.getLocalDateKey();
    this.attendanceService.getAll({ start_date: today, end_date: today }).subscribe();
  }

  private getLocalDateKey(date: Date = new Date()): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private shouldUseGovernanceTaskData(): boolean {
    const role = this.auth.userRole();
    return role === 'HR' || role === 'Admin';
  }

  private averagePercentage(values: number[]): number {
    if (values.length === 0) return 0;
    const total = values.reduce((sum, value) => sum + value, 0);
    return Math.round(total / values.length);
  }

  private loadHrAnalytics(): void {
    this.governanceService.getTaskDistribution().subscribe({
      next: (taskDistribution) => this.hrTaskDistribution.set(taskDistribution.distribution),
      error: () => this.hrTaskDistribution.set([]),
    });

    if (this.accessLeaves) {
      this.governanceService.getLeaveFairness().subscribe({
        next: (leaveFairness) => this.leaveFairnessReport.set(leaveFairness),
        error: () => this.leaveFairnessReport.set(null),
      });
    } else {
      this.leaveFairnessReport.set(null);
    }

    // Load all timesheets directly (avoids overwriting pending-only service signal)
    this.http.get<{ total: number; items: Timesheet[] }>(`${environment.apiUrl}/timesheets/?limit=500`).subscribe({
      next: (res) => this.hrTimesheets.set(res.items || []),
      error: () => this.hrTimesheets.set([]),
    });
  }

  private loadAttendanceTrendData(): void {
    this.attendanceService.getReport().subscribe({
      next: (reports) => {
        const chronological = [...reports].sort((a, b) => a.date.localeCompare(b.date));
        this.trendLabels.set(chronological.map(report => this.formatTrendLabel(report.date)));
        this.trendPresent.set(chronological.map(report => this.toPercent(report.present, report.total_employees)));
        this.trendAbsent.set(chronological.map(report => this.toPercent(report.absent, report.total_employees)));
      },
      error: () => {
        this.trendLabels.set([]);
        this.trendPresent.set([]);
        this.trendAbsent.set([]);
      },
    });
  }

  private formatTrendLabel(dateValue: string): string {
    const date = new Date(dateValue);
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }

  private toPercent(value: number, total: number): number {
    if (total <= 0) return 0;
    return Math.round((value / total) * 100);
  }

  onTimesheetAction(event: { action: string; row: any }): void {
    if (event.action === 'approve') {
      this.timesheetService.approve(event.row.id, 'Approved').subscribe({
        next: () => {
          this.toast.success('Timesheet approved');
          this.timesheetService.getAll('Pending').subscribe();
        },
        error: (err) => this.toast.error(err.error?.detail || 'Approval failed'),
      });
    } else if (event.action === 'reject') {
      this.timesheetService.reject(event.row.id).subscribe({
        next: () => {
          this.toast.success('Timesheet rejected and deleted');
          this.timesheetService.getAll('Pending').subscribe();
        },
        error: (err) => this.toast.error(err.error?.detail || 'Rejection failed'),
      });
    }
  }

  onLeaveAction(event: { action: string; row: any }): void {
    // Leave approval flow removed (leaves are auto-approved).
  }

  formatTime(dateStr: string | null): string {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }

  formatDecimalToHHMM(decimalHours: number): string {
    const totalMinutes = Math.round(decimalHours * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }

  getStatusClass(status: string): string {
    const map: Record<string, string> = {
      Present: 'bg-green-100 text-green-700',
      Absent: 'bg-red-100 text-red-700',
      HalfDay: 'bg-amber-100 text-amber-700',
      Late: 'bg-orange-100 text-orange-700',
      OnLeave: 'bg-gray-100 text-gray-600',
    };
    return map[status] || 'bg-gray-100 text-gray-600';
  }
}
