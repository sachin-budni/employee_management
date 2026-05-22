import { Component, OnInit, computed, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HolidayService } from '../../core/services/holiday.service';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../shared/components/toast.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { Holiday } from '../../core/models/holiday.model';
import {
  BadgeCheck,
  CalendarCheck2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Info,
  LucideAngularModule,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-angular';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-holidays',
  standalone: true,
  imports: [ReactiveFormsModule, ConfirmDialogComponent, LucideAngularModule, DatePipe],
  template: `
    <div>
      <div class="rounded-[2rem] border border-white/80 bg-[linear-gradient(180deg,#fdfcff_0%,#f6f2ff_100%)] p-4 shadow-[0_24px_70px_rgba(91,76,198,0.08)] sm:p-6 lg:p-8">
        <div>
          <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between pb-6">
            <div>
              <h1 class="text-3xl font-extrabold tracking-tight text-[#2e2b3a] sm:text-[2.35rem]">Holiday Calendar</h1>
              <p class="mt-1 text-sm font-medium text-slate-400">Company holidays for {{ selectedYear() }}</p>
            </div>

            <div class="flex items-center gap-3 self-start">
              <div class="flex items-center gap-2 rounded-2xl bg-white px-3 py-2 shadow-sm ring-1 ring-slate-200/80">
                <button
                  type="button"
                  (click)="changeYear(-1)"
                  class="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                >
                  <lucide-icon [img]="chevronLeftIcon" [size]="18"></lucide-icon>
                </button>
                <span class="min-w-16 text-center text-sm font-extrabold text-slate-600">{{ selectedYear() }}</span>
                <button
                  type="button"
                  (click)="changeYear(1)"
                  class="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                >
                  <lucide-icon [img]="chevronRightIcon" [size]="18"></lucide-icon>
                </button>
              </div>

              @if (canManage()) {
                <button
                  type="button"
                  (click)="openCreateForm()"
                  class="inline-flex items-center gap-2 rounded-2xl bg-[#5b4fe9] px-5 py-3 text-sm font-bold text-white shadow-[0_16px_30px_rgba(91,79,233,0.28)] transition hover:bg-[#4e43db]"
                >
                  <lucide-icon [img]="plusIcon" [size]="16"></lucide-icon>
                  Add Holiday
                </button>
              }
            </div>
          </div>

          @if (loading()) {
            <div class="grid gap-4 lg:grid-cols-[0.8fr_0.8fr_1.4fr]">
              @for (_ of [1, 2, 3]; track $index) {
                <div class="h-44 animate-pulse rounded-[1.7rem] bg-white/80 ring-1 ring-slate-100"></div>
              }
            </div>

            <div class="rounded-[1.8rem] bg-white p-6 shadow-[0_18px_50px_rgba(94,78,218,0.08)] ring-1 ring-slate-200/60">
              <div class="space-y-3">
                @for (_ of [1, 2, 3, 4, 5]; track $index) {
                  <div class="h-14 animate-pulse rounded-2xl bg-slate-100"></div>
                }
              </div>
            </div>
          } @else {
            <div class="grid gap-3 lg:grid-cols-[0.8fr_1.4fr]">
              <div class="rounded-[1.7rem] bg-white p-6 shadow-[0_18px_40px_rgba(94,78,218,0.06)] ring-1 ring-slate-200/60">
                <div class="mb-6 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#d9fff0] text-[#15b778]">
                  <lucide-icon [img]="calendarTotalIcon" [size]="20"></lucide-icon>
                </div>
                <p class="text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Total Holidays</p>
                <p class="mt-4 text-4xl font-extrabold tracking-tight text-[#2f2c3d]">{{ totalHolidays() }}</p>
                <p class="mt-2 text-xs font-medium text-slate-400">Scheduled across {{ selectedYear() }}</p>
              </div>

              <!-- <div class="rounded-[1.7rem] bg-white p-6 shadow-[0_18px_40px_rgba(94,78,218,0.06)] ring-1 ring-slate-200/60">
                <div class="mb-6 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eceaff] text-[#6b62f2]">
                  <lucide-icon [img]="mandatoryIcon" [size]="20"></lucide-icon>
                </div>
                <p class="text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Mandatory</p>
                <p class="mt-4 text-4xl font-extrabold tracking-tight text-[#2f2c3d]">{{ mandatoryCount() }}</p>
                <p class="mt-2 text-xs font-medium text-slate-400">{{ optionalCount() }} optional holidays in this year</p>
              </div> -->

              <div class="overflow-hidden rounded-[1.8rem] bg-[linear-gradient(135deg,#5c53ec_0%,#4f46dc_48%,#4338ca_100%)] p-6 text-white shadow-[0_24px_48px_rgba(79,70,229,0.28)]">
                <div class="flex items-start justify-between gap-4">
                  <div class="space-y-4">
                    <div class="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-[10px] font-black uppercase tracking-[0.28em] text-white/80">
                      <lucide-icon [img]="sparklesIcon" [size]="14"></lucide-icon>
                      Upcoming Holiday
                    </div>

                    @if (upcomingHoliday()) {
                      <div>
                        <h2 class="text-3xl font-extrabold tracking-tight">{{ upcomingHoliday()!.name }}</h2>
                        <div class="mt-4 flex flex-wrap items-center gap-3 text-sm text-white/80">
                          <span class="inline-flex items-center gap-2">
                            <lucide-icon [img]="calendarDaysIcon" [size]="15"></lucide-icon>
                            {{ formatFeaturedDate(upcomingHoliday()!.date) }}
                          </span>
                          <span class="rounded-full bg-white/16 px-3 py-1 text-xs font-bold text-white">{{ upcomingHolidayStatus() }}</span>
                        </div>
                      </div>
                    } @else {
                      <div class="max-w-md">
                        <h2 class="text-3xl font-extrabold tracking-tight">No holidays planned</h2>
                        <p class="mt-3 text-sm text-white/80">Add the first holiday for {{ selectedYear() }} to start your company calendar.</p>
                      </div>
                    }
                  </div>

                  <div class="hidden h-16 w-16 items-center justify-center rounded-3xl bg-white/10 text-white/90 lg:flex">
                    <lucide-icon [img]="calendarDaysIcon" [size]="28"></lucide-icon>
                  </div>
                </div>
              </div>
            </div>

            <div class="overflow-hidden rounded-[1.8rem] bg-white shadow-[0_18px_50px_rgba(94,78,218,0.08)] ring-1 ring-slate-200/60  mt-6">
              <div class="overflow-x-auto">
                @if (totalHolidays() > 0) {
                  <table class="min-w-full">
                    <thead>
                      <tr class="border-b border-slate-100 bg-white">
                        <th class="px-6 py-5 text-left text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Holiday Name</th>
                        <th class="px-6 py-5 text-left text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Day</th>
                        <th class="px-6 py-5 text-left text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Date</th>
                        <!-- <th class="px-6 py-5 text-left text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Type</th> -->
                        @if (canManage()) {
                          <th class="px-6 py-5 text-left text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Actions</th>
                        }
                      </tr>
                    </thead>

                    <tbody class="divide-y divide-slate-100">
                      @for (holiday of sortedHolidays(); track holiday.id) {
                        <tr class="transition hover:bg-[#faf8ff]">
                          <td class="px-6 py-5">
                            <div class="flex items-start gap-3">
                              <span
                                class="mt-2 h-2.5 w-2.5 rounded-full"
                                [class]="holiday.is_optional ? 'bg-[#f4b940]' : 'bg-[#7c72f4]'"
                              ></span>
                              <div class="space-y-1">
                                <p class="max-w-[220px] text-sm font-bold leading-5 text-slate-700">{{ holiday.name }}</p>
                                @if (upcomingHoliday()?.id === holiday.id) {
                                  <p class="text-xs font-semibold text-[#5b4fe9]">Highlighted for this year</p>
                                }
                              </div>
                            </div>
                          </td>

                          <td class="px-6 py-5">
                            <div class="text-sm flex gap-2 font-semibold leading-5 text-slate-600">
                              <div>{{ holiday.date | date: 'EEEE' }}</div>
                            </div>
                          </td>
                          <td class="px-6 py-5">
                            <div class="text-sm flex gap-2 font-semibold leading-5 text-slate-600">
                              <div>{{ formatMonthDay(holiday.date) }}</div>
                              <div>{{ formatYear(holiday.date) }}</div>
                            </div>
                          </td>

                          <!-- <td class="px-6 py-5">
                            <p class="max-w-[320px] text-sm leading-6 text-slate-400">{{ displayDescription(holiday.description) }}</p>
                          </td> -->

                          <!-- <td class="px-6 py-5">
                            <span
                              class="inline-flex rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em]"
                              [class]="holiday.is_optional
                                ? 'bg-[#eef2ff] text-[#7d87b7]'
                                : 'bg-[#dcfce8] text-[#19b873]'"
                            >
                              {{ holiday.is_optional ? 'Optional' : 'Mandatory' }}
                            </span>
                          </td> -->

                          @if (canManage()) {
                            <td class="px-6 py-5">
                              <div class="flex items-center gap-2">
                                <button
                                  type="button"
                                  (click)="openEditForm(holiday)"
                                  class="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#f4f2ff] text-[#5b4fe9] transition hover:bg-[#e9e5ff]"
                                >
                                  <lucide-icon [img]="editIcon" [size]="16"></lucide-icon>
                                </button>
                                <button
                                  type="button"
                                  (click)="promptDelete(holiday)"
                                  class="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#fff1f2] text-[#e85a70] transition hover:bg-[#ffe4e8]"
                                >
                                  <lucide-icon [img]="deleteIcon" [size]="16"></lucide-icon>
                                </button>
                              </div>
                            </td>
                          }
                        </tr>
                      }
                    </tbody>
                  </table>
                } @else {
                  <div class="flex flex-col items-center justify-center px-6 py-20 text-center">
                    <div class="flex h-20 w-20 items-center justify-center rounded-[2rem] bg-[#f3f0ff] text-[#5b4fe9]">
                      <lucide-icon [img]="calendarDaysIcon" [size]="34"></lucide-icon>
                    </div>
                    <h3 class="mt-6 text-xl font-bold text-slate-700">No holidays scheduled</h3>
                    <p class="mt-2 max-w-md text-sm text-slate-400">
                      There are no saved holidays for {{ selectedYear() }} yet. Add a holiday to start building the company calendar.
                    </p>
                  </div>
                }
              </div>

              <div class="border-t border-slate-100 px-6 py-4">
                <p class="text-xs font-medium text-slate-400">{{ totalHolidays() > 0 ? 'Showing all ' + totalHolidays() + ' holidays for ' + selectedYear() : 'No holidays scheduled for ' + selectedYear() }}</p>
              </div>
            </div>
          }
        </div>
      </div>

      @if (showForm()) {
        <div class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/35 py-10 backdrop-blur-sm">
        <!-- <div class="fixed inset-0 z-50"> -->
          <div class="w-full max-w-xl overflow-hidden rounded-[2rem] bg-white shadow-[0_30px_90px_rgba(76,63,145,0.16)]">
            <div class="p-6 md:p-8">
              <div class="mb-8 flex items-start justify-between gap-4">
                <div>
                  <h2 class="text-3xl font-bold tracking-tight text-[#32313b]">{{ editingId() ? 'Edit Holiday' : 'Add Holiday' }}</h2>
                  <p class="mt-1 text-sm font-medium text-slate-400">
                    {{ editingId() ? 'Update the company ledger for this event.' : 'Populate the company ledger with a new event.' }}
                  </p>
                </div>

                <button
                  type="button"
                  (click)="cancelEdit()"
                  class="flex h-11 w-11 items-center justify-center rounded-full bg-[#f3f0fb] text-slate-500 transition hover:bg-[#ebe6f8] hover:text-slate-700"
                >
                  <lucide-icon [img]="xIcon" [size]="18"></lucide-icon>
                </button>
              </div>

              <form [formGroup]="holidayForm" (ngSubmit)="saveHoliday()" class="space-y-6">
                <div>
                  <label class="mb-3 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Holiday Name</label>
                  <input
                    type="text"
                    formControlName="name"
                    placeholder="e.g., Annual Founder's Day"
                    class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-4 text-base font-semibold text-slate-700 placeholder:text-slate-300 outline-none transition focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div class="grid grid-cols-1 gap-5 md:grid-cols-1">
                  <div>
                    <label class="mb-3 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Date</label>
                    <div class="relative">
                      <input
                        type="date"
                        formControlName="date"
                        class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] py-4 pl-4 pr-12 text-base font-semibold text-slate-700 outline-none transition focus:ring-2 focus:ring-indigo-500/30"
                      />
                      <!-- <lucide-icon [img]="calendarDaysIcon" [size]="18" class="pointer-events-none absolute left-4 top-4 text-slate-500"></lucide-icon> -->
                    </div>
                  </div>

                  <!-- <div>
                    <label class="mb-3 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Classification</label>
                    <label class="flex min-h-[58px] cursor-pointer items-center justify-between rounded-[1.2rem] bg-[#f5f2ff] px-5 py-4">
                      <p class="text-base font-bold text-slate-700">{{ holidayForm.get('is_optional')?.value ? 'Optional Holiday' : 'Mandatory Holiday' }}</p>
                      <span class="relative inline-flex h-8 w-14 items-center">
                        <input type="checkbox" formControlName="is_optional" class="peer sr-only" />
                        <span class="absolute inset-0 rounded-full bg-[#ddd9eb] transition peer-checked:bg-indigo-500/80"></span>
                        <span class="absolute left-1 h-6 w-6 rounded-full bg-white shadow-sm transition peer-checked:translate-x-6"></span>
                      </span>
                    </label>
                  </div> -->
                </div>

                <!-- <div>
                  <label class="mb-3 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Description</label>
                  <textarea
                    rows="5"
                    formControlName="description"
                    placeholder="Briefly describe the significance or instructions for this holiday..."
                    class="w-full resize-none rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-4 text-base font-medium text-slate-700 placeholder:text-slate-300 outline-none transition focus:ring-2 focus:ring-indigo-500/30"
                  ></textarea>
                </div> -->

                <div class="grid grid-cols-1 gap-4 pt-2 md:grid-cols-2">
                  <button
                    type="submit"
                    [disabled]="holidayForm.invalid"
                    class="rounded-[1.1rem] bg-indigo-600 px-6 py-4 text-base font-bold text-white shadow-[0_12px_24px_rgba(79,70,229,0.25)] transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {{ editingId() ? 'Update Holiday' : 'Add Holiday' }}
                  </button>
                  <button
                    type="button"
                    (click)="cancelEdit()"
                    class="rounded-[1.1rem] bg-[#dfe5f8] px-6 py-4 text-base font-bold text-slate-600 transition hover:bg-[#d3dbf4]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>

            <div class="flex items-center justify-center gap-2 bg-[#f8f7fc] px-6 py-5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              <lucide-icon [img]="infoIcon" [size]="14" class="text-slate-500"></lucide-icon>
              New holidays are automatically synced to all regional departments.
            </div>
          </div>
        </div>
      }

      <app-confirm-dialog
        [visible]="showDeleteDialog()"
        title="Delete Holiday"
        [message]="'Are you sure you want to delete &quot;' + (holidayToDelete()?.name || '') + '&quot;?'"
        confirmText="Delete"
        confirmType="danger"
        (confirmed)="deleteHoliday()"
        (cancelled)="showDeleteDialog.set(false)"
      />
    </div>
  `,
})
export class HolidaysComponent implements OnInit {
  readonly pageSize = 5;

  holidayForm: FormGroup;
  showForm = signal(false);
  editingId = signal<number | null>(null);
  showDeleteDialog = signal(false);
  holidayToDelete = signal<Holiday | null>(null);
  selectedYear = signal(new Date().getFullYear());
  currentPage = signal(1);
  loading = signal(false);

  readonly canManage = computed(() => {
    const role = this.auth.userRole();
    return role === 'HR' || role === 'Admin';
  });

  readonly sortedHolidays = computed(() => {
    return this.holidayService.holidays()
      .slice()
      .sort((left, right) => this.parseHolidayDate(left.date).getTime() - this.parseHolidayDate(right.date).getTime());
  });

  readonly totalHolidays = computed(() => this.sortedHolidays().length);
  readonly mandatoryCount = computed(() => this.sortedHolidays().filter(holiday => !holiday.is_optional).length);
  readonly optionalCount = computed(() => this.sortedHolidays().filter(holiday => holiday.is_optional).length);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalHolidays() / this.pageSize)));
  readonly effectivePage = computed(() => Math.min(this.currentPage(), this.totalPages()));

  readonly paginatedHolidays = computed(() => {
    const page = this.effectivePage();
    const start = (page - 1) * this.pageSize;
    return this.sortedHolidays().slice(start, start + this.pageSize);
  });

  readonly visiblePages = computed(() => {
    const total = this.totalPages();
    const current = this.effectivePage();
    const start = Math.max(1, Math.min(current - 1, total - 3));
    const end = Math.min(total, start + 3);
    const pages: number[] = [];
    for (let page = start; page <= end; page += 1) {
      pages.push(page);
    }
    return pages;
  });

  readonly paginationLabel = computed(() => {
    const total = this.totalHolidays();
    if (total === 0) {
      return `No holidays scheduled for ${this.selectedYear()}`;
    }

    const start = (this.effectivePage() - 1) * this.pageSize + 1;
    const end = Math.min(start + this.paginatedHolidays().length - 1, total);
    return `Showing ${start} to ${end} of ${total} holidays`;
  });

  readonly upcomingHoliday = computed<Holiday | null>(() => {
    const holidays = this.sortedHolidays();
    if (holidays.length === 0) return null;

    const today = this.startOfDay(new Date());
    const currentYear = today.getFullYear();
    const selectedYear = this.selectedYear();

    if (selectedYear > currentYear) {
      return holidays[0];
    }

    if (selectedYear < currentYear) {
      return holidays[holidays.length - 1];
    }

    return holidays.find(holiday => this.startOfDay(this.parseHolidayDate(holiday.date)).getTime() >= today.getTime()) ?? holidays[holidays.length - 1];
  });

  readonly upcomingHolidayStatus = computed(() => {
    const holiday = this.upcomingHoliday();
    if (!holiday) return 'No Schedule';

    const today = this.startOfDay(new Date());
    const holidayDate = this.startOfDay(this.parseHolidayDate(holiday.date));
    const difference = Math.round((holidayDate.getTime() - today.getTime()) / 86400000);

    if (difference > 1) return `${difference} Days Left`;
    if (difference === 1) return '1 Day Left';
    if (difference === 0) return 'Today';
    if (difference === -1) return '1 Day Ago';
    return `${Math.abs(difference)} Days Ago`;
  });

  plusIcon = Plus;
  xIcon = X;
  infoIcon = Info;
  calendarDaysIcon = CalendarDays;
  calendarTotalIcon = CalendarCheck2;
  mandatoryIcon = BadgeCheck;
  sparklesIcon = Sparkles;
  chevronLeftIcon = ChevronLeft;
  chevronRightIcon = ChevronRight;
  editIcon = Pencil;
  deleteIcon = Trash2;

  constructor(
    private fb: FormBuilder,
    public holidayService: HolidayService,
    public auth: AuthService,
    private toast: ToastService,
  ) {
    this.holidayForm = this.fb.group({
      name: ['', Validators.required],
      date: ['', Validators.required],
      description: [''],
      is_optional: [false],
    });
  }

  ngOnInit(): void {
    this.loadHolidays(this.selectedYear());
  }

  changeYear(offset: number): void {
    const nextYear = this.selectedYear() + offset;
    this.selectedYear.set(nextYear);
    this.currentPage.set(1);
    this.loadHolidays(nextYear);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  previousPage(): void {
    this.goToPage(this.effectivePage() - 1);
  }

  nextPage(): void {
    this.goToPage(this.effectivePage() + 1);
  }

  openCreateForm(): void {
    this.editingId.set(null);
    this.holidayForm.reset({
      name: '',
      date: '',
      description: '',
      is_optional: false,
    });
    this.showForm.set(true);
  }

  openEditForm(holiday: Holiday): void {
    this.editingId.set(holiday.id);
    this.holidayForm.reset({
      name: holiday.name,
      date: holiday.date?.split('T')[0] || holiday.date,
      description: holiday.description || '',
      is_optional: holiday.is_optional,
    });
    this.showForm.set(true);
  }

  promptDelete(holiday: Holiday): void {
    this.holidayToDelete.set(holiday);
    this.showDeleteDialog.set(true);
  }

  saveHoliday(): void {
    if (this.holidayForm.invalid) return;

    const payload = {
      name: this.holidayForm.value.name,
      date: this.holidayForm.value.date,
      description: this.holidayForm.value.description || undefined,
      is_optional: !!this.holidayForm.value.is_optional,
    };

    const targetYear = this.parseHolidayDate(payload.date).getFullYear();
    const onSuccess = (message: string) => {
      this.toast.success(message);
      this.cancelEdit();
      this.selectedYear.set(targetYear);
      this.currentPage.set(1);
      this.loadHolidays(targetYear);
    };

    if (this.editingId()) {
      this.holidayService.update(this.editingId()!, payload).subscribe({
        next: () => onSuccess('Holiday updated'),
        error: (err) => this.toast.error(err.error?.detail || 'Failed to update holiday'),
      });
      return;
    }

    this.holidayService.create(payload).subscribe({
      next: () => onSuccess('Holiday added'),
      error: (err) => this.toast.error(err.error?.detail || 'Failed to add holiday'),
    });
  }

  deleteHoliday(): void {
    const holiday = this.holidayToDelete();
    if (!holiday) return;

    this.holidayService.delete(holiday.id).subscribe({
      next: () => {
        this.toast.success('Holiday deleted');
        this.showDeleteDialog.set(false);
        this.holidayToDelete.set(null);
        this.loadHolidays(this.selectedYear(), false);
      },
      error: (err) => this.toast.error(err.error?.detail || 'Delete failed'),
    });
  }

  cancelEdit(): void {
    this.showForm.set(false);
    this.editingId.set(null);
    this.holidayForm.reset({
      name: '',
      date: '',
      description: '',
      is_optional: false,
    });
  }

  formatFeaturedDate(dateValue: string): string {
    const date = this.parseHolidayDate(dateValue);
    return date.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }

  formatMonthDay(dateValue: string): string {
    const date = this.parseHolidayDate(dateValue);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
    });
  }

  formatYear(dateValue: string): string {
    return this.parseHolidayDate(dateValue).getFullYear().toString();
  }

  displayDescription(description: string | null): string {
    const value = (description || '').trim();
    if (!value) return 'No additional description provided for this holiday.';
    return value.length > 54 ? `${value.slice(0, 54)}...` : value;
  }

  private loadHolidays(year: number, resetPage = true): void {
    if (resetPage) {
      this.currentPage.set(1);
    }

    this.loading.set(true);
    this.holidayService.getAll(year).subscribe({
      next: () => {
        this.loading.set(false);
        this.syncCurrentPage();
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err.error?.detail || 'Failed to load holidays');
      },
    });
  }

  private syncCurrentPage(): void {
    const maxPage = Math.max(1, Math.ceil(this.holidayService.holidays().length / this.pageSize));
    if (this.currentPage() > maxPage) {
      this.currentPage.set(maxPage);
    }
  }

  private parseHolidayDate(dateValue: string): Date {
    const [year, month, day] = dateValue.split('T')[0].split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  private startOfDay(date: Date): Date {
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  }
}
