import { Component, computed, input, output, signal, OnInit, AfterViewInit, ElementRef } from '@angular/core';
import { LucideAngularModule, ChevronLeft, ChevronRight } from 'lucide-angular';
import { HolidayService } from '../../core/services/holiday.service';

interface CalendarDay {
  date: Date;
  day: number;
  iso: string;
  isCurrentMonth: boolean;
  isWeekend: boolean;
  isHoliday: boolean;
  holidayName: string | null;
  isDisabled: boolean;
  isToday: boolean;
  isSelected: boolean;
  isInRange: boolean;
}

@Component({
  selector: 'app-date-picker',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <!-- Invisible backdrop to catch outside clicks -->
    <div class="fixed inset-0 z-[55]" (click)="closed.emit()"></div>

    <div class="fixed z-[60] w-[280px] rounded-xl border border-gray-100 bg-white shadow-[0_20px_60px_rgb(0,0,0,0.18)] overflow-hidden"
      [style.top.px]="dropdownTop()"
      [style.left.px]="dropdownLeft()">
      <!-- Header -->
      <div class="flex items-center justify-between px-3 py-2.5 bg-gradient-to-r from-indigo-50 to-violet-50">
        <button type="button" (click)="prevMonth()" class="w-6 h-6 rounded-md hover:bg-white/80 flex items-center justify-center transition-colors text-gray-500 hover:text-gray-800">
          <lucide-icon [img]="chevronLeft" [size]="14"></lucide-icon>
        </button>
        <h3 class="text-xs font-bold text-gray-800 tracking-wide">{{ monthLabel() }}</h3>
        <button type="button" (click)="nextMonth()" class="w-6 h-6 rounded-md hover:bg-white/80 flex items-center justify-center transition-colors text-gray-500 hover:text-gray-800">
          <lucide-icon [img]="chevronRight" [size]="14"></lucide-icon>
        </button>
      </div>

      <!-- Day Headers -->
      <div class="grid grid-cols-7 border-b border-gray-50">
        @for (day of weekDayLabels; track day) {
        <div class="py-1.5 text-center text-[9px] font-black uppercase tracking-widest"
          [class]="day === 'Sat' || day === 'Sun' ? 'text-red-300' : 'text-gray-400'">
          {{ day }}
        </div>
        }
      </div>

      <!-- Calendar Grid -->
      <div class="grid grid-cols-7 px-1.5 py-1 gap-px">
        @for (cell of calendarDays(); track cell.iso) {
        <button type="button"
          [disabled]="cell.isDisabled || !cell.isCurrentMonth"
          (click)="onDateClick(cell)"
          [title]="cell.holidayName || ''"
          class="relative h-7 w-full rounded-lg text-xs font-medium transition-all duration-150"
          [class]="getCellClass(cell)">
          @if (cell.isCurrentMonth) {
            {{ cell.day }}
            @if (cell.isHoliday) {
              <span class="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-amber-400"></span>
            }
          }
        </button>
        }
      </div>

      <!-- Legend -->
      <div class="flex items-center gap-3 px-3 py-2 border-t border-gray-50 bg-gray-50/50">
        <div class="flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full bg-red-100 border border-red-200"></span>
          <span class="text-[9px] font-semibold text-gray-400">Weekend</span>
        </div>
        <div class="flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full bg-amber-100 border border-amber-300"></span>
          <span class="text-[9px] font-semibold text-gray-400">Holiday</span>
        </div>
        <div class="flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full bg-indigo-500"></span>
          <span class="text-[9px] font-semibold text-gray-400">Selected</span>
        </div>
      </div>
    </div>
  `,
})
export class DatePickerComponent implements OnInit, AfterViewInit {
  /** Currently selected start date (YYYY-MM-DD) */
  readonly selectedStart = input<string>('');
  /** Currently selected end date (YYYY-MM-DD) */
  readonly selectedEnd = input<string>('');

  /** Emitted when a date is picked */
  readonly dateSelected = output<string>();
  /** Emitted when the picker should close (backdrop click) */
  readonly closed = output<void>();

  readonly viewDate = signal(new Date());
  readonly dropdownTop = signal(0);
  readonly dropdownLeft = signal(0);

  chevronLeft = ChevronLeft;
  chevronRight = ChevronRight;

  weekDayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  /** Holiday date ISO → name lookup */
  private holidayMap = computed(() => {
    const map = new Map<string, string>();
    for (const h of this.holidayService.holidays()) {
      map.set(h.date.slice(0, 10), h.name);
    }
    return map;
  });

  readonly monthLabel = computed(() => {
    const d = this.viewDate();
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  });

  readonly calendarDays = computed<CalendarDay[]>(() => {
    const vd = this.viewDate();
    const year = vd.getFullYear();
    const month = vd.getMonth();
    const holidays = this.holidayMap();
    const startVal = this.selectedStart();
    const endVal = this.selectedEnd();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    // Monday-first: Monday=0 … Sunday=6
    let startWeekday = firstDay.getDay() - 1;
    if (startWeekday < 0) startWeekday = 6;

    const days: CalendarDay[] = [];

    // Preceding days
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      days.push(this.buildDay(d, false, holidays, startVal, endVal));
    }

    // Current month
    for (let d = 1; d <= lastDay.getDate(); d++) {
      days.push(this.buildDay(new Date(year, month, d), true, holidays, startVal, endVal));
    }

    // Fill to 42 cells
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      days.push(this.buildDay(new Date(year, month + 1, i), false, holidays, startVal, endVal));
    }

    return days;
  });

  constructor(private holidayService: HolidayService, private el: ElementRef) {}

  ngOnInit(): void {
    // Navigate to the month of selectedStart if provided
    const start = this.selectedStart();
    if (start) {
      const parts = start.split('-');
      this.viewDate.set(new Date(+parts[0], +parts[1] - 1, 1));
    }
  }

  ngAfterViewInit(): void {
    this.updatePosition();
  }

  private updatePosition(): void {
    const rect = this.el.nativeElement.getBoundingClientRect();
    const calendarHeight = 320; // approximate height
    const viewportHeight = window.innerHeight;

    // If not enough space below, show above
    if (rect.bottom + calendarHeight > viewportHeight) {
      this.dropdownTop.set(rect.top - calendarHeight - 4);
    } else {
      this.dropdownTop.set(rect.bottom + 4);
    }
    this.dropdownLeft.set(rect.left);
  }

  prevMonth(): void {
    const d = this.viewDate();
    this.viewDate.set(new Date(d.getFullYear(), d.getMonth() - 1, 1));
  }

  nextMonth(): void {
    const d = this.viewDate();
    this.viewDate.set(new Date(d.getFullYear(), d.getMonth() + 1, 1));
  }

  onDateClick(cell: CalendarDay): void {
    if (cell.isDisabled || !cell.isCurrentMonth) return;
    this.dateSelected.emit(cell.iso);
  }

  getCellClass(cell: CalendarDay): string {
    if (!cell.isCurrentMonth) return 'text-transparent cursor-default';

    if (cell.isSelected) {
      return 'bg-indigo-600 text-white font-bold shadow-md shadow-indigo-200 hover:bg-indigo-700';
    }
    if (cell.isInRange) {
      return 'bg-indigo-50 text-indigo-700 font-semibold';
    }
    if (cell.isDisabled) {
      if (cell.isHoliday) {
        return 'bg-amber-50 text-amber-300 cursor-not-allowed line-through';
      }
      return 'bg-red-50/50 text-red-300 cursor-not-allowed';
    }
    if (cell.isToday) {
      return 'ring-2 ring-indigo-300 text-indigo-700 font-bold hover:bg-indigo-50';
    }
    return 'text-gray-700 hover:bg-gray-100';
  }

  private buildDay(
    date: Date,
    isCurrentMonth: boolean,
    holidays: Map<string, string>,
    startVal: string,
    endVal: string,
  ): CalendarDay {
    const iso = this.toIso(date);
    const dow = date.getDay();
    const isWeekend = dow === 0 || dow === 6;
    const holidayName = holidays.get(iso) ?? null;
    const isHoliday = !!holidayName;
    const today = new Date();

    return {
      date,
      day: date.getDate(),
      iso,
      isCurrentMonth,
      isWeekend,
      isHoliday,
      holidayName,
      isDisabled: isWeekend || isHoliday,
      isToday: iso === this.toIso(today),
      isSelected: iso === startVal || iso === endVal,
      isInRange: !!(startVal && endVal && iso > startVal && iso < endVal),
    };
  }

  private toIso(d: Date): string {
    const y = d.getFullYear();
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
