import { Component, Input, Output, EventEmitter, signal, computed, OnChanges, SimpleChanges } from '@angular/core';
import { DatePipe } from '@angular/common';
import { EllipsisVertical, Inbox, LucideAngularModule, Search } from 'lucide-angular';

export interface TableColumn {
  key: string;
  label: string;
  sortable?: boolean;
  type?: 'text' | 'date' | 'badge' | 'number' | 'datetime';
  textWrap?: boolean;
  tooltipKey?: string;
  subKey?: string;
  subTooltipKey?: string;
}

export interface TableAction {
  label: string;
  action: string;
  color?: 'green' | 'red' | 'blue' | 'yellow' | 'gray';
  icon?: any;
  show?: (row: any) => boolean;
}

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [DatePipe, LucideAngularModule],
  template: `
    <div class="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <!-- Search & Filter Bar -->
      <div class="p-4 border-b border-gray-100 flex items-center justify-between gap-4">
        <div class="relative flex-1 max-w-md">
          <input
            type="text"
            [placeholder]="searchPlaceholder"
            [value]="searchTerm()"
            (input)="onSearch($event)"
            class="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
          <lucide-icon [img]="search" [size]="16" class="absolute left-2 top-1.5 text-gray-400"></lucide-icon>
        </div>
        <ng-content select="[tableActions]"></ng-content>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead>
            <tr class="bg-gray-50">
              @for (col of columns; track col.key) {
                <th
                  class="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                  [class.cursor-pointer]="col.sortable !== false"
                  [class.hover:bg-gray-100]="col.sortable !== false"
                  (click)="col.sortable !== false && sort(col.key)">
                  <div class="flex items-center gap-1">
                    {{ col.label }}
                    @if (sortKey() === col.key) {
                      <lucide-icon [name]="sortDir() === 'asc' ? 'chevron-up' : 'chevron-down'" [size]="14" class="text-indigo-500"></lucide-icon>
                    }
                  </div>
                </th>
              }
              @if (actions.length > 0) {
                <th class="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Actions</th>
              }
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            @for (row of paginatedData(); track $index) {
              <tr class="hover:bg-gray-50 transition-colors">
                @for (col of columns; track col.key) {
                  <td class="px-6 py-4 text-sm text-gray-700 whitespace-nowrap">
                    @if (col.type === 'badge') {
                      <span class="px-2.5 py-1 rounded-full text-xs font-medium"
                        [class]="getBadgeClass(row[col.key])">
                        {{ formatBadge(row[col.key]) }}
                      </span>
                    } @else if (col.type === 'date') {
                      {{ row[col.key] | date:'MMM d, y' }}
                    } @else if (col.type === 'datetime') {
                      {{ row[col.key] | date:'MMM d, y, h:mm a' }}
                    } @else if (col.type === 'number') {
                      {{ row[col.key] ?? '—' }}
                    } @else {
                      <div>
                        <span class="whitespace-normal" [class]="col.textWrap ? 'text-wrap' : 'text-nowrap'"
                          [attr.title]="col.tooltipKey ? row[col.tooltipKey] : null">
                          {{ row[col.key] ?? '—' }}
                        </span>
                        @if (col.subKey && row[col.subKey]) {
                          <span class="block text-xs text-gray-400 mt-0.5"
                            [attr.title]="col.subTooltipKey ? row[col.subTooltipKey] : null">
                            {{ row[col.subKey] }}
                          </span>
                        }
                      </div>
                    }
                  </td>
                }
                @if (actions.length > 0) {
                  <td class="px-6 py-4 text-right whitespace-nowrap">
                    @if (actionDisplay === 'menu') {
                      <div class="relative inline-flex">
                        <button
                          type="button"
                          (click)="toggleActionMenu(row, $event)"
                          class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 transition hover:bg-gray-50 hover:text-gray-700">
                          <lucide-icon [img]="moreIcon" [size]="16"></lucide-icon>
                        </button>
                        @if (isActionMenuOpen(row)) {
                          <div class="fixed top-0 left-0 right-0 bottom-0 z-10" (click)="toggleMenuPopup($event)">
                            <div class="absolute z-20 min-w-[190px] overflow-hidden rounded-xl border border-gray-200 bg-white py-1.5 shadow-[0_18px_40px_rgba(15,23,42,0.14)]" [style]="{ 'top': menuPopup().top+'px', 'left': menuPopup().left+'px' }">
                              @for (act of getVisibleActions(row); track act.action) {
                                <button
                                  type="button"
                                  (click)="onMenuAction(act.action, row)"
                                  class="flex w-full items-center px-4 py-2.5 text-left text-sm font-medium transition"
                                  [class]="getMenuActionClass(act.color || 'blue')">
                                  @if (act.icon) {
                                    <lucide-icon [img]="act.icon" [size]="14" class="mr-2"></lucide-icon>
                                  }
                                  {{ act.label }}
                                </button>
                              }
                            </div>
                          </div>
                        }
                      </div>
                    } @else {
                    <div class="flex items-center justify-end gap-2">
                      @for (act of getVisibleActions(row); track act.action) {
                        <button
                          (click)="onAction(act.action, row)"
                          class="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                          [class]="getActionClass(act.color || 'blue')">
                          <div class="flex items-center gap-1.5">
                            @if (act.icon) {
                              <lucide-icon [img]="act.icon" [size]="14"></lucide-icon>
                            }
                            {{ act.label }}
                          </div>
                        </button>
                      }
                    </div>
                    }
                  </td>
                }
              </tr>
            } @empty {
              <tr>
                <td [attr.colspan]="columns.length + (actions.length > 0 ? 1 : 0)" class="px-6 py-12 text-center text-gray-400">
                  <div class="flex flex-col items-center">
                    <lucide-icon [img]="inbox" [size]="48" class="mb-3 text-gray-200"></lucide-icon>
                    No data available
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      @if (totalCount() > 0) {
        <div class="p-4 border-t border-gray-100 flex items-center justify-between">
          <p class="text-sm text-gray-500">
            Showing {{ startIndex() + 1 }} to {{ endIndex() }} of {{ totalCount() }} entries
          </p>
          <div class="flex items-center gap-1">
            <button
              (click)="goToPage(currentPage() - 1)"
              [disabled]="currentPage() === 0"
              class="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-50 hover:bg-gray-50 transition-colors">
              Prev
            </button>
            @for (page of pageNumbers(); track page) {
              <button
                (click)="goToPage(page)"
                class="px-3 py-1.5 text-sm border rounded-lg transition-colors"
                [class.bg-indigo-600]="currentPage() === page"
                [class.text-white]="currentPage() === page"
                [class.border-indigo-600]="currentPage() === page"
                [class.border-gray-200]="currentPage() !== page"
                [class.hover:bg-gray-50]="currentPage() !== page">
                {{ page + 1 }}
              </button>
            }
            <button
              (click)="goToPage(currentPage() + 1)"
              [disabled]="endIndex() >= totalCount()"
              class="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-50 hover:bg-gray-50 transition-colors">
              Next
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class DataTableComponent implements OnChanges {
  @Input() columns: TableColumn[] = [];
  @Input() data: any[] = [];
  @Input() pageSize = 10;
  @Input() searchPlaceholder = 'Search...';
  @Input() actions: TableAction[] = [];
  @Input() actionDisplay: 'buttons' | 'menu' = 'buttons';
  @Input() serverSide = false;
  @Input() totalItems = 0;
  @Input() currentPageIndex = 0;
  @Input() searchDebounceMs = 300;
  @Output() actionClick = new EventEmitter<{ action: string; row: any }>();
  @Output() searchChange = new EventEmitter<string>();
  @Output() pageChange = new EventEmitter<number>();
  search = Search;
  inbox = Inbox;
  moreIcon = EllipsisVertical;
  searchTerm = signal('');
  sortKey = signal('');
  sortDir = signal<'asc' | 'desc'>('asc');
  currentPage = signal(0);
  dataSignal = signal<any[]>([]);
  totalItemsSignal = signal(0);
  openActionMenuKey = signal<string | null>(null);
  private searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  menuPopup = signal<{ top: number, left: number }>({ top: 0, left: 0 });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data']) {
      this.dataSignal.set(this.data);
    }
    if (changes['totalItems']) {
      this.totalItemsSignal.set(this.totalItems);
    }
    if (changes['currentPageIndex']) {
      this.currentPage.set(this.currentPageIndex);
    }
  }

  filteredData = computed(() => {
    if (this.serverSide) {
      return this.dataSignal();
    }
    let data = [...this.dataSignal()];
    const term = this.searchTerm().toLowerCase();
    if (term) {
      data = data.filter(row =>
        this.columns.some(col => String(row[col.key] ?? '').toLowerCase().includes(term))
      );
    }
    const key = this.sortKey();
    if (key) {
      data.sort((a, b) => {
        const va = a[key] ?? '';
        const vb = b[key] ?? '';
        const cmp = va < vb ? -1 : va > vb ? 1 : 0;
        return this.sortDir() === 'asc' ? cmp : -cmp;
      });
    }
    return data;
  });

  totalCount = computed(() => this.serverSide ? this.totalItemsSignal() : this.filteredData().length);
  startIndex = computed(() => this.currentPage() * this.pageSize);
  endIndex = computed(() => Math.min(this.startIndex() + this.pageSize, this.totalCount()));
  paginatedData = computed(() => this.serverSide
    ? this.filteredData()
    : this.filteredData().slice(this.startIndex(), this.endIndex()));
  totalPages = computed(() => Math.ceil(this.totalCount() / this.pageSize));
  pageNumbers = computed(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    const pages: number[] = [];
    const start = Math.max(0, current - 2);
    const end = Math.min(total, start + 5);
    for (let i = start; i < end; i++) pages.push(i);
    return pages;
  });

  onSearch(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchTerm.set(value);
    this.currentPage.set(0);
    if (this.serverSide) {
      if (this.searchDebounceTimer) clearTimeout(this.searchDebounceTimer);
      this.searchDebounceTimer = setTimeout(() => {
        this.searchChange.emit(value);
        this.pageChange.emit(0);
      }, this.searchDebounceMs);
    }
  }

  goToPage(page: number): void {
    if (page >= 0 && page < this.totalPages()) {
      this.currentPage.set(page);
      if (this.serverSide) {
        this.pageChange.emit(page);
      }
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  sort(key: string): void {
    if (this.sortKey() === key) {
      this.sortDir.set(this.sortDir() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortKey.set(key);
      this.sortDir.set('asc');
    }
  }

  onAction(action: string, row: any): void {
    this.actionClick.emit({ action, row });
  }

  onMenuAction(action: string, row: any): void {
    this.onAction(action, row);
    this.openActionMenuKey.update((current) => null);
  }

  toggleActionMenu(row: any, event: MouseEvent): void {
    console.log(row);
    event.stopPropagation();
    const key = this.menuKeyFor(row);
    this.menuPopup.set({ top: event.y, left: event.x - 190 })
    this.openActionMenuKey.update((current) => current === key ? null : key);
  }

  toggleMenuPopup(event: MouseEvent): void {
    event.stopPropagation();
    this.openActionMenuKey.set(null);
  }

  isActionMenuOpen(row: any): boolean {
    return this.openActionMenuKey() === this.menuKeyFor(row);
  }

  menuKeyFor(row: any): string {
    if (row?.id !== undefined && row?.id !== null) {
      return String(row.id);
    }
    if (row?.employee_id) {
      return String(row.employee_id);
    }
    return JSON.stringify(row);
  }

  getVisibleActions(row: any): TableAction[] {
    return this.actions.filter(a => !a.show || a.show(row));
  }

  formatBadge(value: any): string {
    if (typeof value === 'boolean') return value ? 'Active' : 'Inactive';
    return value ?? '—';
  }

  getBadgeClass(value: any): string {
    if (typeof value === 'boolean') {
      return value ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700';
    }
    const map: Record<string, string> = {
      Present: 'bg-green-100 text-green-700',
      Approved: 'bg-green-100 text-green-700',
      Completed: 'bg-green-100 text-green-700',
      Active: 'bg-green-100 text-green-700',
      Absent: 'bg-red-100 text-red-700',
      Rejected: 'bg-red-100 text-red-700',
      Cancelled: 'bg-red-100 text-red-700',
      Inactive: 'bg-red-100 text-red-700',
      Pending: 'bg-yellow-100 text-yellow-700',
      InProgress: 'bg-blue-100 text-blue-700',
      Late: 'bg-orange-100 text-orange-700',
      HalfDay: 'bg-amber-100 text-amber-700',
      OnLeave: 'bg-gray-100 text-gray-600',
      'Normal Leave': 'bg-blue-100 text-blue-700',
      'Work From Home': 'bg-indigo-100 text-indigo-700',
      Admin: 'bg-red-100 text-red-700',
      HR: 'bg-purple-100 text-purple-700',
      Manager: 'bg-blue-100 text-blue-700',
      Employee: 'bg-green-100 text-green-700',
      Reception: 'bg-yellow-100 text-yellow-700',
      Low: 'bg-gray-100 text-gray-600',
      Medium: 'bg-blue-100 text-blue-700',
      High: 'bg-orange-100 text-orange-700',
      Critical: 'bg-red-100 text-red-700',
      Mandatory: 'bg-green-100 text-green-700',
      Optional: 'bg-yellow-100 text-yellow-700',
      'Checked In': 'bg-green-100 text-green-700',
      'Checked Out': 'bg-blue-100 text-blue-700',
      'Not Marked': 'bg-gray-100 text-gray-500',
    };
    return map[value] || 'bg-gray-100 text-gray-600';
  }

  getActionClass(color: string): string {
    const map: Record<string, string> = {
      green: 'bg-green-50 text-green-700 hover:bg-green-100',
      red: 'bg-red-50 text-red-700 hover:bg-red-100',
      blue: 'bg-blue-50 text-blue-700 hover:bg-blue-100',
      yellow: 'bg-yellow-50 text-yellow-700 hover:bg-yellow-100',
      gray: 'bg-gray-50 text-gray-700 hover:bg-gray-100',
    };
    return map[color] || map['blue'];
  }

  getMenuActionClass(color: string): string {
    const map: Record<string, string> = {
      green: 'text-green-700 hover:bg-green-50',
      red: 'text-red-700 hover:bg-red-50',
      blue: 'text-blue-700 hover:bg-blue-50',
      yellow: 'text-amber-700 hover:bg-amber-50',
      gray: 'text-gray-700 hover:bg-gray-50',
    };
    return map[color] || map['blue'];
  }
}
