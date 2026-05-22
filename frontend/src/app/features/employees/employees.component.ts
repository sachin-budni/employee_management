import { Component, OnInit, computed, signal } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { UserService } from '../../core/services/user.service';
import { ToastService } from '../../shared/components/toast.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { DataTableComponent, TableColumn, TableAction } from '../../shared/components/data-table.component';
import { ManagerBrief, User } from '../../core/models/user.model';
import { LucideAngularModule, Plus, X, Upload, Download, FileSpreadsheet, LoaderCircle } from 'lucide-angular';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';

interface UploadPreviewRow {
  rowNumber: number;
  employee_id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  department: string;
  designation: string;
  phone: string;
  work_location: string;
  manager_id: string;
  date_of_birth: string;
  date_of_joining: string;
  issues: string[];
}

const REQUIRED_UPLOAD_COLUMNS = ['employee_id', 'email', 'first_name'] as const;
const EXPECTED_UPLOAD_COLUMNS = [
  'employee_id',
  'email',
  'first_name',
  'last_name',
  'role',
  'department',
  'designation',
  'phone',
  'work_location',
  'manager_id',
  'date_of_birth',
  'date_of_joining',
] as const;
const VALID_UPLOAD_ROLES = new Set(['Employee', 'Manager', 'Super Manager', 'HR', 'Reception', 'Admin']);
const VALID_WORK_LOCATIONS = new Set(['Corporate Office', 'Health Center']);

@Component({
  selector: 'app-employees',
  standalone: true,
  imports: [ReactiveFormsModule, DataTableComponent, ConfirmDialogComponent, LucideAngularModule],
  template: `
    <div>
      <div class="flex items-center justify-between mb-6">
        <div>
          <h1 class="text-2xl font-bold text-gray-900">Employee Management</h1>
          <p class="text-sm text-gray-500 mt-1">Manage your organization's employees</p>
        </div>
        @if (auth.hasRole(['Admin', 'HR'])){
        <div class="flex items-center gap-3">
          <button (click)="showUploadModal.set(true)"
            class="flex items-center gap-2 px-4 py-2.5 border border-indigo-200 bg-indigo-600 text-white rounded-lg text-sm font-medium transition">
            <lucide-icon [img]="uploadIcon" [size]="16"></lucide-icon>
            Bulk Upload
          </button>
          <button (click)="openCreateForm()"
            class="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium transition">
            <lucide-icon [img]="plus" [size]="16"></lucide-icon>
            Add Employee
          </button>
        </div>
        }
      </div>

      @if (showForm()) {
        <div class="fixed inset-0 z-50 flex bg-black/50 backdrop-blur-sm items-start justify-center overflow-y-auto py-10">
          <!-- <div class="absolute inset-0 bg-black/50 backdrop-blur-sm" (click)="cancelEdit()"></div> -->
          <div class="relative w-full max-w-2xl mx-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div class="flex items-center justify-between mb-6">
              <h2 class="text-lg font-semibold text-gray-800">{{ editingId() ? 'Edit Employee' : 'Add New Employee' }}</h2>
              <button type="button" (click)="cancelEdit()"
                class="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition hover:bg-gray-200">
                <lucide-icon [img]="closeIcon" [size]="16"></lucide-icon>
              </button>
            </div>
            <form [formGroup]="userForm" (ngSubmit)="saveEmployee()" class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Employee ID <span class="text-rose-500">*</span></label>
                <input type="text" formControlName="employee_id" placeholder="e.g. EMP001"
                  [attr.readonly]="editingId() ? true : null"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  [class.bg-gray-50]="editingId()" />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Email <span class="text-rose-500">*</span></label>
                <input type="email" formControlName="email" placeholder="email@tatamd.com"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">First Name <span class="text-rose-500">*</span></label>
                <input type="text" formControlName="first_name" placeholder="First name"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Last Name</label>
                <input type="text" formControlName="last_name" placeholder="Last name"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Role</label>
                <select formControlName="role"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none appearance-none">
                  <option value="Employee">Employee</option>
                  <option value="Manager">Manager</option>
                  <option value="Super Manager">Super Manager</option>
                  <option value="HR">HR</option>
                  <option value="Reception">Reception</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Manager <span class="text-rose-500">*</span></label>
                <select formControlName="manager_id"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none appearance-none">
                  <option value="">-- Select Manager --</option>
                  @for (mgr of managers(); track mgr.id) {
                    <option [value]="mgr.id">{{ mgr.first_name }}{{ mgr.last_name ? ' ' + mgr.last_name : '' }} ({{ mgr.employee_id }})</option>
                  }
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Work Location <span class="text-rose-500">*</span></label>
                <select formControlName="work_location"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none appearance-none">
                  <option value="">-- Select Location --</option>
                  <option value="Corporate Office">Corporate Office</option>
                  <option value="Health Center">Health Center</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Department</label>
                <input type="text" formControlName="department" placeholder="e.g. Engineering"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Designation</label>
                <input type="text" formControlName="designation" placeholder="e.g. Software Engineer"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Phone</label>
                <input type="text" formControlName="phone" placeholder="Phone number"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  [class.border-red-500]="userForm.get('phone')?.invalid && userForm.get('phone')?.touched" />
                @if (userForm.get('phone')?.errors?.['pattern'] && userForm.get('phone')?.touched) {
                  <p class="mt-1 text-[10px] text-red-500 font-medium italic">Must be 10 digits starting with 6, 7, 8, or 9</p>
                }
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Date of Birth</label>
                <input type="date" formControlName="date_of_birth" max="{{ today() }}"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Date of Joining</label>
                <input type="date" formControlName="date_of_joining" max="{{ today() }}"
                  class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
              <div class="md:col-span-2 flex justify-end gap-3 pt-2">
                <button type="button" (click)="cancelEdit()"
                  class="px-6 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors">
                  Cancel
                </button>
                <button type="submit" [disabled]="userForm.invalid"
                  class="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors">
                  {{ editingId() ? 'Update Employee' : 'Add Employee' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      @if (showUploadModal()) {
        <div class="fixed inset-0 z-50 py-8 flex items-start justify-center bg-black/50 backdrop-blur-sm overflow-y-auto top-0 bottom-0 left-0 right-0">
          <!-- <div class="absolute inset-0 bg-black/50 backdrop-blur-sm top-0 bottom-0 left-0 right-0" (click)="closeUploadModal()"></div> -->
          <div class="relative w-full max-w-6xl mx-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div class="flex items-center justify-between mb-6">
              <h2 class="text-lg font-semibold text-gray-800">Bulk Upload Employees</h2>
              <button type="button" (click)="closeUploadModal()"
                class="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition hover:bg-gray-200">
                <lucide-icon [img]="closeIcon" [size]="16"></lucide-icon>
              </button>
            </div>

            <div class="space-y-4">
              <div class="rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 p-6 text-center">
                <lucide-icon [img]="fileIcon" [size]="36" class="mx-auto text-gray-400 mb-3"></lucide-icon>
                @if (selectedFile()) {
                  <p class="text-sm font-semibold text-gray-700">{{ selectedFile()!.name }}</p>
                  <p class="text-xs text-gray-400 mt-1">{{ (selectedFile()!.size / 1024).toFixed(1) }} KB</p>
                  @if (previewLoading()) {
                    <div class="mt-3 inline-flex items-center gap-2 text-xs font-medium text-indigo-600">
                      <lucide-icon [img]="loaderIcon" [size]="14" class="animate-spin"></lucide-icon>
                      Generating preview...
                    </div>
                  }
                  <button type="button" (click)="removeSelectedFile()"
                    class="mt-2 text-xs font-medium text-rose-500 hover:text-rose-700">Remove</button>
                } @else {
                  <p class="text-sm font-medium text-gray-500 mb-2">Drag & drop or click to select an Excel file</p>
                  <label class="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-50 transition-colors">
                    <lucide-icon [img]="uploadIcon" [size]="14"></lucide-icon>
                    Choose File
                    <input type="file" accept=".xlsx,.xls" class="hidden" (change)="onFileSelected($event)" />
                  </label>
                }
              </div>

              <div class="rounded-xl bg-indigo-50 p-4">
                <p class="text-xs font-bold text-indigo-700 uppercase tracking-wider mb-2">Required Columns</p>
                <p class="text-xs text-indigo-600">employee_id, email, first_name</p>
                <p class="text-xs font-bold text-indigo-700 uppercase tracking-wider mt-3 mb-2">Optional Columns</p>
                <p class="text-xs text-indigo-600">last_name, role, department, designation, phone, work_location, manager_id, date_of_birth, date_of_joining</p>
                <p class="text-xs text-indigo-500 mt-2 italic">Default password: employee_id@123</p>
                <button type="button" (click)="downloadTemplate()"
                  class="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-900 transition">
                  <lucide-icon [img]="downloadIcon" [size]="13"></lucide-icon>
                  Download Template
                </button>
              </div>

              @if (previewError()) {
                <div class="rounded-xl bg-rose-50 p-4">
                  <p class="text-xs font-bold uppercase tracking-wider text-rose-700">Preview Error</p>
                  <p class="mt-1 text-sm text-rose-600">{{ previewError() }}</p>
                </div>
              }

              @if (previewRows().length) {
                <div class="overflow-hidden rounded-xl border border-gray-200">
                  <div class="flex flex-col gap-2 border-b border-gray-200 bg-gray-50 px-4 py-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p class="text-sm font-semibold text-gray-800">Preview Before Upload</p>
                      <p class="text-xs text-gray-500">
                        {{ previewRows().length }} row(s) detected • {{ validPreviewCount() }} ready • {{ invalidPreviewCount() }} with issues
                      </p>
                    </div>
                    <p class="text-xs font-medium text-gray-500">
                      Review this table before sending the file to the backend.
                    </p>
                  </div>

                  <div class="max-h-[22rem] overflow-auto">
                    <table class="min-w-full text-left text-sm">
                      <thead class="sticky top-0 bg-white">
                        <tr class="border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                          <th class="px-4 py-3">Row</th>
                          <th class="px-4 py-3">Emp ID</th>
                          <th class="px-4 py-3">Email</th>
                          <th class="px-4 py-3">First Name</th>
                          <th class="px-4 py-3">Last Name</th>
                          <th class="px-4 py-3">Role</th>
                          <th class="px-4 py-3">Department</th>
                          <th class="px-4 py-3">Designation</th>
                          <th class="px-4 py-3">Location</th>
                          <th class="px-4 py-3">Manager</th>
                          <th class="px-4 py-3">Mobile</th>
                          <th class="px-4 py-3">Issues</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-gray-100 bg-white">
                        @for (row of previewRows(); track row.rowNumber) {
                          <tr [class]="row.issues.length ? 'bg-rose-50/60' : 'bg-white'">
                            <td class="px-4 py-3 font-semibold text-gray-500">{{ row.rowNumber }}</td>
                            <td class="px-4 py-3 font-medium text-gray-700">{{ row.employee_id || '—' }}</td>
                            <td class="px-4 py-3 text-gray-600">{{ row.email || '—' }}</td>
                            <td class="px-4 py-3 text-gray-600">{{ row.first_name || '—' }}</td>
                            <td class="px-4 py-3 text-gray-600">{{ row.last_name || '—' }}</td>
                            <td class="px-4 py-3 text-gray-600">{{ row.role || 'Employee' }}</td>
                            <td class="px-4 py-3 text-gray-600">{{ row.department || '—' }}</td>
                            <td class="px-4 py-3 text-gray-600">{{ row.designation || '—' }}</td>
                            <td class="px-4 py-3 text-gray-600">{{ row.work_location || '—' }}</td>
                            <td class="px-4 py-3 text-gray-600">{{ row.manager_id || '—' }}</td>
                            <td class="px-4 py-3 text-gray-600">{{ row.phone || '—' }}</td>
                            <td class="px-4 py-3">
                              <span
                                class="inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium"
                                [class]="row.issues.length ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'">
                                {{ row.issues.length ? row.issues.join(', ') : 'Ready' }}
                              </span>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              }

              @if (uploadErrors().length) {
                <div class="rounded-xl bg-rose-50 p-4 max-h-40 overflow-y-auto">
                  <p class="text-xs font-bold text-rose-700 uppercase tracking-wider mb-2">Errors ({{ uploadErrors().length }})</p>
                  @for (err of uploadErrors(); track err.row) {
                    <p class="text-xs text-rose-600">Row {{ err.row }}: {{ err.error }}</p>
                  }
                </div>
              }

              <div class="flex justify-end gap-3 pt-2">
                <button type="button" (click)="closeUploadModal()"
                  class="px-6 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors">
                  Cancel
                </button>
                <button type="button" (click)="uploadFile()" [disabled]="!canUploadPreview() || uploading()"
                  class="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors">
                  {{ uploading() ? 'Uploading...' : 'Confirm Upload' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      <app-data-table
        [columns]="columns"
        [data]="displayData()"
        [actions]="auth.hasRole(['Admin', 'HR']) ? tableActions : []"
        [serverSide]="true"
        [totalItems]="userService.total()"
        [currentPageIndex]="currentPage()"
        [pageSize]="pageSize"
        actionDisplay="menu"
        (actionClick)="onTableAction($event)"
        (searchChange)="onSearchChange($event)"
        (pageChange)="onPageChange($event)"
        searchPlaceholder="Search employees..." />

      <app-confirm-dialog
        [visible]="showDeleteDialog()"
        title="Delete Employee"
        [message]="'Are you sure you want to delete ' + (employeeToDelete()?.first_name || '') + ' ' + (employeeToDelete()?.last_name || '') + '? This action cannot be undone.'"
        confirmText="Delete"
        confirmType="danger"
        (confirmed)="confirmDelete()"
        (cancelled)="showDeleteDialog.set(false)" />

      <app-confirm-dialog
        [visible]="showResetDialog()"
        title="Reset Employee Password"
        [message]="'Reset the password for ' + (employeeToReset()?.first_name || '') + ' ' + (employeeToReset()?.last_name || '') + ' to ' + (employeeToReset()?.employee_id || 'EMP') + '@123? The employee will be required to change it on next login.'"
        confirmText="Reset Password"
        (confirmed)="confirmResetPassword()"
        (cancelled)="closeResetDialog()" />

      <app-confirm-dialog
        [visible]="showStatusDialog()"
        [title]="nextEmployeeStatus() ? 'Activate Employee' : 'Deactivate Employee'"
        [message]="statusDialogMessage()"
        [confirmText]="nextEmployeeStatus() ? 'Activate' : 'Deactivate'"
        [confirmType]="nextEmployeeStatus() ? 'primary' : 'danger'"
        (confirmed)="confirmStatusChange()"
        (cancelled)="closeStatusDialog()" />
    </div>
  `,
})
export class EmployeesComponent implements OnInit {
  userForm: FormGroup;
  showForm = signal(false);
  editingId = signal<number | null>(null);
  showDeleteDialog = signal(false);
  showResetDialog = signal(false);
  showStatusDialog = signal(false);
  employeeToDelete = signal<User | null>(null);
  employeeToReset = signal<User | null>(null);
  employeeToToggleStatus = signal<User | null>(null);
  nextEmployeeStatus = signal(true);
  plus = Plus;
  closeIcon = X;
  uploadIcon = Upload;
  downloadIcon = Download;
  fileIcon = FileSpreadsheet;
  loaderIcon = LoaderCircle;
  today = computed(() => new Date().toISOString().split('T')[0]);

  showUploadModal = signal(false);
  selectedFile = signal<File | null>(null);
  uploading = signal(false);
  uploadErrors = signal<{ row: number; error: string }[]>([]);
  currentPage = signal(0);
  searchTerm = signal('');
  managers = signal<ManagerBrief[]>([]);
  readonly pageSize = 10;
  previewRows = signal<UploadPreviewRow[]>([]);
  previewLoading = signal(false);
  previewError = signal('');
  readonly invalidPreviewCount = computed(() => this.previewRows().filter((row) => row.issues.length > 0).length);
  readonly validPreviewCount = computed(() => this.previewRows().length - this.invalidPreviewCount());

  columns: TableColumn[] = [
    { key: 'employee_id', label: 'Emp ID', sortable: true },
    { key: 'name', label: 'Name', sortable: true, tooltipKey: 'name_full', subKey: 'email_display', subTooltipKey: 'email_full' },
    { key: 'role', label: 'Role', type: 'badge' },
    { key: 'department', label: 'Department', tooltipKey: 'department_full' },
    { key: 'work_location', label: 'Location', type: 'badge' },
    { key: 'designation', label: 'Designation', tooltipKey: 'designation_full' },
    { key: 'is_active', label: 'Status', type: 'badge' },
  ];

  tableActions: TableAction[] = [
    { label: 'Reset Password', action: 'reset-password', color: 'yellow' },
    { label: 'Deactivate', action: 'deactivate', color: 'red', show: (row) => row.is_active },
    { label: 'Activate', action: 'activate', color: 'green', show: (row) => !row.is_active },
    { label: 'Edit', action: 'edit', color: 'blue' },
    { label: 'Delete', action: 'delete', color: 'red', show: (row) => row.role !== 'Admin' },
  ];

  constructor(
    private fb: FormBuilder,
    public userService: UserService,
    private toast: ToastService,
    public auth: AuthService,
  ) {
    this.userForm = this.fb.group({
      employee_id: ['', Validators.required],
      first_name: ['', Validators.required],
      last_name: [''],
      email: ['', [Validators.required, Validators.email, this.customEmailValidator()]],
      role: ['Employee'],
      manager_id: ['', Validators.required],
      work_location: ['', Validators.required],
      department: [''],
      designation: [''],
      phone: ['', [Validators.pattern('^[6-9]\\d{9}$')]],
      date_of_birth: [''],
      date_of_joining: [''],
    });
  }

  customEmailValidator = () => {
    return (control: AbstractControl): ValidationErrors | null => {
      const email = control.value;
      if (!email) return null;

      const domain = email.split('@')[1];
      if (domain !== 'tatamd.com') {
        return { invalidDomain: true };
      }

      return null;
    };
  }

  ngOnInit(): void {
    this.loadUsers();
    this.loadManagers();
  }

  loadManagers(): void {
    this.userService.getManagers().subscribe({
      next: (managers) => this.managers.set(managers),
      error: () => this.toast.error('Failed to load managers'),
    });
  }

  displayData() {
    return this.userService.users().map(u => {
      const fullName = `${u.first_name}${u.last_name ? ' ' + u.last_name : ''}`;
      const fullEmail = u.email || '';
      const fullDepartment = u.department || '';
      const fullDesignation = u.designation || '';
      return {
        ...u,
        name: fullName.length > 12 ? fullName.substring(0, 12) + '...' : fullName,
        name_full: fullName,
        email_display: fullEmail.length > 12 ? fullEmail.substring(0, 12) + '...' : fullEmail,
        email_full: fullEmail,
        department: fullDepartment.length > 12 ? fullDepartment.substring(0, 12) + '...' : fullDepartment,
        department_full: fullDepartment,
        designation: fullDesignation.length > 12 ? fullDesignation.substring(0, 12) + '...' : fullDesignation,
        designation_full: fullDesignation,
      };
    });
  }

  loadUsers(): void {
    this.userService.getAll({
      skip: this.currentPage() * this.pageSize,
      limit: this.pageSize,
      search: this.searchTerm(),
    }).pipe(debounceTime(500), distinctUntilChanged()).subscribe({
      error: (err) => this.toast.error(err.error?.detail || 'Failed to load employees'),
    });
  }

  onSearchChange(term: string): void {
    this.searchTerm.set(term);
    this.currentPage.set(0);
    this.loadUsers();
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    this.loadUsers();
  }

  openCreateForm(): void {
    this.editingId.set(null);
    this.userForm.reset({ role: 'Employee', work_location: '', manager_id: '' });
    this.userForm.get('employee_id')?.setValidators([Validators.required]);
    this.userForm.get('employee_id')?.updateValueAndValidity();
    this.showForm.set(true);
  }

  onTableAction(event: { action: string; row: any }): void {
    if (event.action === 'reset-password') {
      this.employeeToReset.set(event.row);
      this.showResetDialog.set(true);
    } else if (event.action === 'activate' || event.action === 'deactivate') {
      this.employeeToToggleStatus.set(event.row);
      this.nextEmployeeStatus.set(event.action === 'activate');
      this.showStatusDialog.set(true);
    } else if (event.action === 'edit') {
      this.editingId.set(event.row.id);
      // Clear employee_id required for edit (readonly field)
      this.userForm.get('employee_id')?.clearValidators();
      this.userForm.get('employee_id')?.updateValueAndValidity();
      this.userForm.patchValue({
        employee_id: event.row.employee_id,
        first_name: event.row.first_name,
        last_name: event.row.last_name,
        email: event.row.email,
        role: event.row.role,
        manager_id: event.row.manager_id ?? '',
        work_location: event.row.work_location || '',
        department: event.row.department || '',
        designation: event.row.designation || '',
        phone: event.row.phone || '',
        date_of_birth: event.row.date_of_birth?.split('T')[0] || '',
        date_of_joining: event.row.date_of_joining?.split('T')[0] || '',
      });
      this.showForm.set(true);
    } else if (event.action === 'delete') {
      this.employeeToDelete.set(event.row);
      this.showDeleteDialog.set(true);
    }
  }

  saveEmployee(): void {
    if (this.userForm.invalid) return;
    const id = this.editingId();

    if (id) {
      const { employee_id, date_of_birth, date_of_joining, work_location, manager_id, ...updateData } = this.userForm.value;
      if (date_of_birth) updateData.date_of_birth = date_of_birth;
      if (date_of_joining) updateData.date_of_joining = date_of_joining;
      updateData.work_location = work_location || null;
      updateData.manager_id = manager_id ? Number(manager_id) : null;
      this.userService.update(id, updateData).subscribe({
        next: () => {
          this.toast.success('Employee updated');
          this.cancelEdit();
          this.loadUsers();
        },
        error: (err) => this.toast.error(err.error?.detail || 'Failed to update employee'),
      });
    } else {
      const createData = { ...this.userForm.value };
      if (!createData.work_location) createData.work_location = undefined;
      createData.manager_id = createData.manager_id ? Number(createData.manager_id) : null;
      this.userService.create(createData).subscribe({
        next: () => {
          this.toast.success('Employee added');
          this.cancelEdit();
          this.loadUsers();
        },
        error: (err) => this.toast.error(err.error?.detail || 'Failed to add employee'),
      });
    }
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      const file = input.files[0];
      this.selectedFile.set(file);
      this.uploadErrors.set([]);
      await this.generatePreview(file);
    }
    input.value = '';
  }

  uploadFile(): void {
    const file = this.selectedFile();
    if (!file || !this.canUploadPreview()) {
      return;
    }
    this.uploading.set(true);
    this.uploadErrors.set([]);
    this.userService.bulkUpload(file).subscribe({
      next: (result) => {
        this.uploading.set(false);
        if (result.errors.length) {
          this.uploadErrors.set(result.errors);
        }
        if (result.created > 0) {
          this.toast.success(`${result.created} employee(s) added successfully`);
          this.loadUsers();
        }
        if (!result.errors.length) {
          this.closeUploadModal();
        }
      },
      error: (err) => {
        this.uploading.set(false);
        this.toast.error(err.error?.detail || 'Upload failed');
      },
    });
  }

  closeUploadModal(): void {
    this.showUploadModal.set(false);
    this.resetUploadState();
  }

  removeSelectedFile(): void {
    this.resetUploadState();
  }

  canUploadPreview(): boolean {
    return !!this.selectedFile() && !!this.previewRows().length && !this.previewLoading() && !this.previewError();
  }

  private resetUploadState(): void {
    this.selectedFile.set(null);
    this.uploadErrors.set([]);
    this.previewRows.set([]);
    this.previewLoading.set(false);
    this.previewError.set('');
  }

  private async generatePreview(file: File): Promise<void> {
    this.previewLoading.set(true);
    this.previewRows.set([]);
    this.previewError.set('');

    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', raw: false });
      const sheetName = workbook.SheetNames[0];

      if (!sheetName) {
        throw new Error('Excel file has no sheets.');
      }

      const worksheet = workbook.Sheets[sheetName];
      const rawRows = XLSX.utils.sheet_to_json<(string | number | Date | null)[]>(worksheet, {
        header: 1,
        defval: '',
        blankrows: false,
        raw: false,
      });

      if (rawRows.length < 2) {
        throw new Error('Excel file must have a header row and at least one data row.');
      }

      const headerRow = rawRows[0].map((value) => this.normalizeUploadHeader(value));
      const missingColumns = REQUIRED_UPLOAD_COLUMNS.filter((column) => !headerRow.includes(column));

      if (missingColumns.length) {
        throw new Error(`Missing required columns: ${missingColumns.join(', ')}`);
      }

      const columnIndexes = new Map<string, number>();
      headerRow.forEach((column, index) => {
        if ((EXPECTED_UPLOAD_COLUMNS as readonly string[]).includes(column)) {
          columnIndexes.set(column, index);
        }
      });

      const parsedRows = rawRows
        .slice(1)
        .map((row, index) => this.toPreviewRow(row, index, columnIndexes))
        .filter((row) => this.isPreviewRowVisible(row));

      if (!parsedRows.length) {
        throw new Error('No employee rows were found in the selected file.');
      }

      this.previewRows.set(parsedRows);
    } catch (error) {
      this.previewError.set(error instanceof Error ? error.message : 'Failed to read the Excel file.');
    } finally {
      this.previewLoading.set(false);
    }
  }

  private toPreviewRow(
    row: (string | number | Date | null)[],
    index: number,
    columnIndexes: Map<string, number>,
  ): UploadPreviewRow {
    const previewRow: UploadPreviewRow = {
      rowNumber: index + 2,
      employee_id: this.previewCellValue(row, columnIndexes.get('employee_id')),
      email: this.previewCellValue(row, columnIndexes.get('email')),
      first_name: this.previewCellValue(row, columnIndexes.get('first_name')),
      last_name: this.previewCellValue(row, columnIndexes.get('last_name')),
      role: this.previewCellValue(row, columnIndexes.get('role')),
      department: this.previewCellValue(row, columnIndexes.get('department')),
      designation: this.previewCellValue(row, columnIndexes.get('designation')),
      phone: this.previewCellValue(row, columnIndexes.get('phone')),
      work_location: this.previewCellValue(row, columnIndexes.get('work_location')),
      manager_id: this.previewCellValue(row, columnIndexes.get('manager_id')),
      date_of_birth: this.previewCellValue(row, columnIndexes.get('date_of_birth')),
      date_of_joining: this.previewCellValue(row, columnIndexes.get('date_of_joining')),
      issues: [],
    };

    for (const column of REQUIRED_UPLOAD_COLUMNS) {
      if (!previewRow[column]) {
        previewRow.issues.push(`Missing ${column}`);
      }
    }

    if (previewRow.role && !VALID_UPLOAD_ROLES.has(previewRow.role)) {
      previewRow.issues.push(`Invalid role: ${previewRow.role}`);
    }

    if (previewRow.work_location && !VALID_WORK_LOCATIONS.has(previewRow.work_location)) {
      previewRow.issues.push(`Invalid location: ${previewRow.work_location}`);
    }

    if (previewRow.phone && !/^[6-9]\d{9}$/.test(previewRow.phone)) {
      previewRow.issues.push(`Invalid phone: ${previewRow.phone} (Must be 10 digits starting with 6-9)`);
    }

    return previewRow;
  }

  private isPreviewRowVisible(row: UploadPreviewRow): boolean {
    return Object.entries(row).some(([key, value]) => key !== 'issues' && key !== 'rowNumber' && String(value).trim() !== '');
  }

  private previewCellValue(
    row: (string | number | Date | null)[],
    index: number | undefined,
  ): string {
    if (index === undefined || index >= row.length) {
      return '';
    }

    const value = row[index];
    if (value === null || value === undefined) {
      return '';
    }

    if (value instanceof Date) {
      return this.formatDateValue(value);
    }

    return String(value).trim();
  }

  private normalizeUploadHeader(value: string | number | Date | null): string {
    return String(value ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_');
  }

  private formatDateValue(value: Date): string {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  downloadTemplate(): void {
    this.userService.downloadTemplate().subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'employee_template.xlsx';
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.toast.error('Failed to download template'),
    });
  }

  cancelEdit(): void {
    this.showForm.set(false);
    this.editingId.set(null);
    this.userForm.reset({ role: 'Employee', work_location: '', manager_id: '' });
  }

  confirmDelete(): void {
    const emp = this.employeeToDelete();
    if (!emp) return;
    this.userService.delete(emp.id).subscribe({
      next: () => {
        this.toast.success('Employee deleted');
        this.showDeleteDialog.set(false);
        this.employeeToDelete.set(null);
        this.loadUsers();
      },
      error: (err) => this.toast.error(err.error?.detail || 'Delete failed'),
    });
  }

  confirmResetPassword(): void {
    const employee = this.employeeToReset();
    if (!employee) return;

    this.userService.resetPassword(employee.id).subscribe({
      next: (result) => {
        this.toast.success(
          `Password reset for ${employee.first_name}${employee.last_name ? ' ' + employee.last_name : ''}. Temporary password: ${result.temporary_password}`,
        );
        this.closeResetDialog();
      },
      error: (err) => this.toast.error(err.error?.detail || 'Failed to reset password'),
    });
  }

  closeResetDialog(): void {
    this.showResetDialog.set(false);
    this.employeeToReset.set(null);
  }

  statusDialogMessage(): string {
    const employee = this.employeeToToggleStatus();
    if (!employee) {
      return 'Are you sure you want to update this employee status?';
    }

    if (this.nextEmployeeStatus()) {
      return `Activate ${employee.first_name}${employee.last_name ? ' ' + employee.last_name : ''}? The employee will be able to log in and use the system again.`;
    }

    return `Deactivate ${employee.first_name}${employee.last_name ? ' ' + employee.last_name : ''}? The employee will no longer be able to log in until reactivated.`;
  }

  confirmStatusChange(): void {
    const employee = this.employeeToToggleStatus();
    if (!employee) return;

    this.userService.update(employee.id, { is_active: this.nextEmployeeStatus() }).subscribe({
      next: () => {
        this.toast.success(
          `${employee.first_name}${employee.last_name ? ' ' + employee.last_name : ''} ${this.nextEmployeeStatus() ? 'activated' : 'deactivated'}`,
        );
        this.closeStatusDialog();
        this.loadUsers();
      },
      error: (err) => this.toast.error(err.error?.detail || 'Failed to update employee status'),
    });
  }

  closeStatusDialog(): void {
    this.showStatusDialog.set(false);
    this.employeeToToggleStatus.set(null);
    this.nextEmployeeStatus.set(true);
  }
}
