import { Component, OnInit, signal, computed } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { LeaveService } from '../../core/services/leave.service';
import { HolidayService } from '../../core/services/holiday.service';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../shared/components/toast.service';
import { DataTableComponent, TableColumn, TableAction } from '../../shared/components/data-table.component';
import { DatePickerComponent } from '../../shared/components/date-picker.component';
import { LucideAngularModule, Plus, X, Info, Trash2, Calendar } from 'lucide-angular';

@Component({
  selector: 'app-leaves',
  standalone: true,
  imports: [ReactiveFormsModule, DataTableComponent, DatePickerComponent, LucideAngularModule],
  template: `
    <div>
      <div class="flex items-center justify-between mb-6">
        <div>
          <h1 class="text-2xl font-bold text-gray-900">Leave / WFH Management</h1>
          <p class="text-sm text-gray-500 mt-1">Apply for leaves and track your requests</p>
        </div>
        <button (click)="openForm()"
          class="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors">
          <lucide-icon [img]="plus" [size]="16"></lucide-icon>
          Apply Leave / WFH
        </button>
      </div>

      <!-- Apply Leave Modal -->
      @if (showForm()) {
        <div class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 py-10 bg-gray-900/40 backdrop-blur-sm">
          <div class="bg-white rounded-[2rem] w-full max-w-lg shadow-[0_20px_60px_rgb(0,0,0,0.08)] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
            <div class="p-8 overflow-y-auto">
              <div class="flex items-start justify-between mb-8">
                <div>
                  <h2 class="text-2xl font-bold text-gray-900 mb-1">Apply Leave / WFH</h2>
                  <p class="text-sm text-gray-500">Submit your request for time off</p>
                </div>
                <button (click)="showForm.set(false)" class="text-gray-400 hover:text-gray-600 p-2 rounded-full hover:bg-gray-100 transition-colors">
                  <lucide-icon [img]="xIcon" [size]="20"></lucide-icon>
                </button>
              </div>

              <!-- Form -->
              <form [formGroup]="leaveForm" (ngSubmit)="applyLeave()" class="space-y-5">
                <div>
                  <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Type</label>
                  <select formControlName="leave_type" class="w-full bg-[#f8f9fc] border-none rounded-xl px-4 py-3.5 text-gray-700 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-colors">
                    @for (type of leaveTypes; track type) {
                      <option [value]="type">{{ type }}</option>
                    }
                  </select>
                </div>
                
                <div class="relative">
                <div class="grid grid-cols-2 gap-4">
                  <div>
                    <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Start Date</label>
                    <button type="button" (click)="openCalendar('start')"
                      class="w-full bg-[#f8f9fc] rounded-xl px-4 py-3.5 text-sm font-medium text-left flex items-center justify-between transition-colors"
                      [class]="activeCalendarField() === 'start' ? 'ring-2 ring-indigo-500 bg-white' : 'hover:bg-[#f0f1f5]'">
                      <span [class]="leaveForm.get('start_date')?.value ? 'text-gray-700' : 'text-gray-400'">
                        {{ leaveForm.get('start_date')?.value ? formatDisplayDate(leaveForm.get('start_date')!.value) : 'Select date' }}
                      </span>
                      <lucide-icon [img]="calendarIcon" [size]="16" class="text-gray-400"></lucide-icon>
                    </button>
                  </div>
                  <div>
                    <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">End Date</label>
                    <button type="button" (click)="openCalendar('end')"
                      class="w-full bg-[#f8f9fc] rounded-xl px-4 py-3.5 text-sm font-medium text-left flex items-center justify-between transition-colors"
                      [class]="activeCalendarField() === 'end' ? 'ring-2 ring-indigo-500 bg-white' : 'hover:bg-[#f0f1f5]'">
                      <span [class]="leaveForm.get('end_date')?.value ? 'text-gray-700' : 'text-gray-400'">
                        {{ leaveForm.get('end_date')?.value ? formatDisplayDate(leaveForm.get('end_date')!.value) : 'Select date' }}
                      </span>
                      <lucide-icon [img]="calendarIcon" [size]="16" class="text-gray-400"></lucide-icon>
                    </button>
                  </div>
                </div>

                <!-- Calendar Popup -->
                @if (activeCalendarField()) {
                  <app-date-picker
                    [selectedStart]="leaveForm.get('start_date')!.value || ''"
                    [selectedEnd]="leaveForm.get('end_date')!.value || ''"
                    (dateSelected)="onCalendarDateSelected($event)"
                    (closed)="activeCalendarField.set(null)" />
                }
                </div>

                @if (dateError()) {
                  <p class="text-xs text-red-500 font-medium flex items-center gap-1.5">
                    <span class="w-1.5 h-1.5 rounded-full bg-red-500 inline-block"></span>
                    {{ dateError() }}
                  </p>
                }

                @if (leaveForm.errors?.['invalidRange']) {
                  <p class="text-xs text-red-500 mt-1">End date must be after or equal to start date.</p>
                }

                <div>
                  <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Reason For Leave (Optional)</label>
                  <textarea formControlName="reason" rows="3" placeholder="Explain the purpose of your leave request..." class="w-full bg-[#f8f9fc] border-none rounded-xl px-4 py-3.5 text-gray-700 text-sm focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-colors resize-none"></textarea>
                </div>

                <div class="flex gap-4 pt-4">
                  <button type="button" (click)="showForm.set(false)" class="flex-1 px-4 py-3.5 bg-[#E6E8FA] text-[#6168EB] rounded-xl text-sm font-bold hover:bg-[#d8dbf7] transition-colors">
                    Cancel
                  </button>
                  <button type="submit" [disabled]="leaveForm.invalid || !!dateError()" class="flex-[2] px-4 py-3.5 bg-[#4D53E0] text-white rounded-xl text-sm font-bold hover:bg-[#3f45c4] disabled:opacity-50 transition-colors shadow-lg shadow-indigo-200">
                    Submit Application
                  </button>
                </div>
              </form>
            </div>
            
            <div class="bg-[#f8f9fc] p-4 text-[11px] font-medium text-gray-500 flex items-center justify-center gap-2">
              <div class="w-4 h-4 rounded-full bg-[#1F9561] flex items-center justify-center text-white">
                <lucide-icon [img]="info" [size]="10" strokeWidth="3"></lucide-icon>
              </div>
              Leave requests are applied instantly (no approval needed).
            </div>
          </div>
        </div>
      }

      <!-- Leaves Table Container -->
      <div class="bg-white rounded-[2rem] shadow-[0_4px_20px_rgb(0,0,0,0.03)] p-8">
        <div class="flex items-center justify-between mb-8">
          <h2 class="text-xl font-bold text-gray-800">Recent Requests</h2>
        </div>

        <app-data-table
          [columns]="columns"
          [data]="enrichedLeaves()"
          [actions]="tableActions"
          (actionClick)="onTableAction($event)"
          searchPlaceholder="Search leave requests..." />
      </div>
    </div>
  `,
})
export class LeavesComponent implements OnInit {
  leaveForm: FormGroup;
  showForm = signal(false);
  leaveTypes = ['Normal Leave', 'Work From Home'];

  activeCalendarField = signal<'start' | 'end' | null>(null);
  dateError = signal<string | null>(null);

  // Icons
  plus = Plus;
  xIcon = X;
  info = Info;
  trashIcon = Trash2;
  calendarIcon = Calendar;

  columns: TableColumn[] = [
    { key: 'employee_id', label: 'Emp ID', sortable: true },
    { key: 'employee_name', label: 'Name', sortable: true },
    { key: 'leave_type', label: 'Type', type: 'badge' },
    { key: 'start_date', label: 'From', sortable: true, type: 'date' },
    { key: 'end_date', label: 'To', type: 'date' },
    { key: 'reason', label: 'Reason' },
  ];

  enrichedLeaves = computed(() => {
    return this.leaveService.leaves().map(l => ({
      ...l,
      employee_id: l.employee_id || `#${l.user_id}`,
      employee_name: l.employee_name || 'Unknown',
    }));
  });

  tableActions: TableAction[] = [];

  constructor(
    private fb: FormBuilder,
    public leaveService: LeaveService,
    private holidayService: HolidayService,
    public auth: AuthService,
    private toast: ToastService,
  ) {
    this.leaveForm = this.fb.group({
      leave_type: ['Normal Leave', Validators.required],
      start_date: ['', Validators.required],
      end_date: ['', Validators.required],
      reason: [''],
    }, { validators: this.dateValidator });
  }

  private dateValidator(control: AbstractControl): ValidationErrors | null {
    const start = control.get('start_date')?.value;
    const end = control.get('end_date')?.value;
    if (!start || !end) return null;
    if (end < start) {
      return { invalidRange: true };
    }
    return null;
  }

  ngOnInit(): void {
    this.holidayService.getAll().subscribe();

    if (this.auth.hasRole(['HR', 'Super Manager', 'Manager', 'Admin', 'Reception'])) {
      this.leaveService.getAll().subscribe();
    } else {
      this.leaveService.getMyLeaves().subscribe();
    }

    if (this.auth.hasRole(['HR', 'Super Manager', 'Manager', 'Admin'])) {
      this.tableActions = [
        { label: 'Delete', action: 'delete', color: 'red', icon: this.trashIcon, show: (row) => row.user_id !== this.auth.user()?.id }
      ];
    }
  }

  openForm(): void {
    this.showForm.set(true);
    this.activeCalendarField.set(null);
    this.dateError.set(null);
    this.leaveForm.reset({ leave_type: 'Normal Leave' });
  }

  openCalendar(field: 'start' | 'end'): void {
    this.activeCalendarField.set(this.activeCalendarField() === field ? null : field);
  }

  onCalendarDateSelected(iso: string): void {
    const field = this.activeCalendarField();
    if (!field) return;

    if (field === 'start') {
      this.leaveForm.patchValue({ start_date: iso });
      const endVal = this.leaveForm.get('end_date')?.value;
      if (!endVal || endVal < iso) {
        // Auto-set end date to same day (single-day leave default)
        this.leaveForm.patchValue({ end_date: iso });
      }
      this.activeCalendarField.set('end');
    } else {
      const startVal = this.leaveForm.get('start_date')?.value;
      if (startVal && iso < startVal) {
        this.dateError.set('End date cannot be before start date.');
        return;
      }
      this.leaveForm.patchValue({ end_date: iso });
      this.activeCalendarField.set(null);
    }

    this.dateError.set(null);
  }

  formatDisplayDate(iso: string): string {
    if (!iso) return '';
    const parts = iso.split('-');
    const d = new Date(+parts[0], +parts[1] - 1, +parts[2]);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  applyLeave(): void {
    if (this.leaveForm.invalid || this.dateError()) return;
    const payload = { ...this.leaveForm.value, reason: this.leaveForm.value.reason || '' };
    this.leaveService.create(payload).subscribe({
      next: () => {
        this.toast.success('Leave application submitted');
        this.showForm.set(false);
        this.leaveForm.reset({ leave_type: 'Normal Leave' });

        if (this.auth.hasRole(['HR', 'Super Manager', 'Manager', 'Admin', 'Reception'])) {
          this.leaveService.getAll().subscribe();
        } else {
          this.leaveService.getMyLeaves().subscribe();
        }
      },
      error: (err) => this.toast.error(err.error?.detail || 'Failed to apply leave'),
    });
  }

  onTableAction(event: { action: string; row: any }): void {
    if (event.action === 'delete') {
      if (confirm('Are you sure you want to delete this leave request?')) {
        this.leaveService.delete(event.row.id).subscribe({
          next: () => {
            this.toast.success('Leave request deleted successfully');
            if (this.auth.hasRole(['HR', 'Super Manager', 'Manager', 'Admin', 'Reception'])) {
              this.leaveService.getAll().subscribe();
            } else {
              this.leaveService.getMyLeaves().subscribe();
            }
          },
          error: (err) => this.toast.error(err.error?.detail || 'Failed to delete leave request'),
        });
      }
    }
  }
}
