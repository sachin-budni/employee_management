import { Component, OnInit, signal, computed } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { TaskService } from '../../core/services/task.service';
import { ProjectService } from '../../core/services/project.service';
import { UserService } from '../../core/services/user.service';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../shared/components/toast.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { Task, TaskStatus } from '../../core/models/task.model';
import { TimesheetService } from '../../core/services/timesheet.service';
import { User } from '../../core/models/user.model';
import {
  Calendar,
  Clock,
  ClipboardList,
  Filter,
  LucideAngularModule,
  Pencil,
  Plus,
  PlusCircle,
  Search,
  Trash2,
  X,
} from 'lucide-angular';

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, ConfirmDialogComponent, LucideAngularModule],
  template: `
    <div class="space-y-6">
      <div class="rounded-[2rem] border border-white/80 bg-[linear-gradient(180deg,#fdfcff_0%,#f6f2ff_100%)] p-4 shadow-[0_24px_70px_rgba(91,76,198,0.08)] sm:p-6 lg:p-8">
        <div class="space-y-6">

          <!-- Header -->
          <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <!-- <div>
              <div class="mb-2 flex items-center gap-3">
                <span class="inline-flex items-center rounded-lg bg-[#15b778]/10 px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-[#15b778]">Active Sprint</span>
                @if (selectedProject()) {
                  <span class="text-sm font-semibold text-slate-400">/ {{ selectedProject()!.name }}</span>
                }
              </div>
              <h1 class="text-3xl font-extrabold tracking-tight text-[#2e2b3a] sm:text-[2.35rem]">Sprint Roadmap</h1>
              <p class="mt-1 max-w-lg text-sm font-medium leading-relaxed text-slate-400">
                Track the progress of key deliverables for the current cycle.<br />
                Prioritize ethereal design and performance benchmarks.
              </p>
            </div> -->

            <div class="flex w-full items-center gap-3 self-start justify-between">
              <select [ngModel]="selectedProjectId()" (ngModelChange)="selectProject($event)"
                class="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 outline-none transition focus:ring-2 focus:ring-[#5b4fe9]/20">
                <option [ngValue]="null" disabled>Select project...</option>
                @for (proj of projectService.projects(); track proj.id) {
                  <option [value]="proj.id">{{ proj.name }}</option>
                }
              </select>

              <!-- <button type="button" (click)="toggleFilter()"
                class="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50">
                <lucide-icon [img]="filterIcon" [size]="16"></lucide-icon>
                Filter
              </button> -->
                <div class="flex gap-2">
                  @if (auth.hasRole(['Admin'])) {
                    <button type="button" (click)="showProjectForm.set(!showProjectForm())"
                      class="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-indigo-600 text-white px-5 py-2.5 text-sm shadow-[0_16px_30px_rgba(91,79,233,0.28)] font-bold transition">
                      <lucide-icon [img]="plusIcon" [size]="16"></lucide-icon>
                      New Project
                    </button>
                  }
    
                  <!-- <button type="button" (click)="showTimesheetForm.set(true)"
                    class="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50">
                    <lucide-icon [img]="clockIcon" [size]="16"></lucide-icon>
                    Log Time
                  </button> -->
    
                  @if (auth.hasRole(['Admin']) && selectedProjectId()) {
                    <button type="button" (click)="openCreateForm()"
                      class="inline-flex items-center gap-2 rounded-2xl bg-[#5b4fe9] px-5 py-3 text-sm font-bold text-white shadow-[0_16px_30px_rgba(91,79,233,0.28)] transition">
                      <lucide-icon [img]="plusIcon" [size]="16"></lucide-icon>
                      Create Module
                    </button>
                  }
                </div>
            </div>
          </div>

          <!-- Filter bar -->
          <!-- @if (showFilter()) {
            <div class="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/60">
              <span class="text-xs font-bold uppercase tracking-widest text-slate-400">Status:</span>
              @for (opt of statusFilterOptions; track opt.value) {
                <button type="button" (click)="setFilter(opt.value)"
                  class="rounded-xl px-4 py-2 text-xs font-bold transition"
                  [class]="filterStatus() === opt.value
                    ? 'bg-[#5b4fe9] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'">
                  {{ opt.label }}
                </button>
              }
            </div>
          } -->

          <!-- Create Project Form is now a modal (rendered outside main card) -->

          @if (loading()) {
            <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              @for (_ of [1,2,3,4]; track $index) {
                <div class="h-36 animate-pulse rounded-[1.7rem] bg-white/80 ring-1 ring-slate-100"></div>
              }
            </div>
            <div class="rounded-[1.8rem] bg-white p-6 shadow-sm ring-1 ring-slate-200/60">
              @for (_ of [1,2,3,4]; track $index) {
                <div class="mb-3 h-16 animate-pulse rounded-2xl bg-slate-100"></div>
              }
            </div>
          } @else if (!selectedProjectId()) {
            <div class="flex flex-col items-center justify-center rounded-[1.8rem] bg-white px-6 py-20 text-center shadow-sm ring-1 ring-slate-200/60">
              <div class="flex h-20 w-20 items-center justify-center rounded-[2rem] bg-[#f3f0ff] text-[#5b4fe9]">
                <lucide-icon [img]="clipboardListIcon" [size]="34"></lucide-icon>
              </div>
              <h3 class="mt-6 text-xl font-bold text-slate-700">No Project Selected</h3>
              <p class="mt-2 max-w-md text-sm text-slate-400">Select a project from the dropdown above to view its sprint tasks.</p>
            </div>
          } @else {
            <!-- Create Task Form is now a modal (rendered outside main card) -->

            <!-- Task Search Bar -->
            <div class="relative">
              <lucide-icon [img]="searchIcon" [size]="18" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></lucide-icon>
              <input type="text" [ngModel]="taskSearch()" (ngModelChange)="onTaskSearch($event)" [ngModelOptions]="{standalone: true}"
                placeholder="Search modules by name, assignee..."
                class="w-full rounded-2xl border border-slate-200/60 bg-white py-3.5 pl-12 pr-5 text-sm font-semibold text-slate-700 shadow-sm placeholder:text-slate-300 outline-none transition focus:ring-2 focus:ring-[#5b4fe9]/20" />
              @if (taskSearch()) {
                <button type="button" (click)="onTaskSearch('')"
                  class="absolute right-4 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
                  <lucide-icon [img]="xIcon" [size]="14"></lucide-icon>
                </button>
              }
            </div>

            <!-- Tasks Table -->
            <div class="overflow-hidden rounded-[1.8rem] bg-white shadow-[0_18px_50px_rgba(94,78,218,0.08)] ring-1 ring-slate-200/60">
              <div class="overflow-x-auto">
                @if (filteredTasks().length > 0) {
                  <table class="min-w-full">
                    <thead>
                      <tr class="border-b border-slate-100 bg-white">
                        <th class="px-6 py-5 text-left text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Module Name</th>
                        <th class="px-6 py-5 text-left text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Status</th>
                        <th class="px-6 py-5 text-left text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Assignee</th>
                        <th class="px-6 py-5 text-left text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Start Date</th>
                        <th class="px-6 py-5 text-left text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">End Date</th>
                        <th class="px-6 py-5 text-left text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Action</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      @for (task of paginatedTasks(); track task.id) {
                        <tr class="transition hover:bg-[#faf8ff]">
                          <td class="px-6 py-5">
                            <div class="flex items-start gap-3">
                              <span class="mt-2 h-2.5 w-2.5 flex-shrink-0 rounded-full"
                                [class]="getStatusDotClass(task.status)"></span>
                              <div class="space-y-1">
                                <p class="max-w-[240px] text-sm font-bold leading-5 text-slate-700">{{ task.title }}</p>
                              </div>
                            </div>
                          </td>

                          <td class="px-6 py-5">
                            <span class="inline-flex rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em]"
                              [class]="getStatusBadgeClass(task.status)">
                              {{ formatStatus(task.status) }}
                            </span>
                          </td>

                          <!-- Multi-assignee display -->
                          <td class="px-6 py-5">
                            <div class="flex items-center gap-2">
                              <div class="flex -space-x-2">
                                @for (a of task.assignees.slice(0, 3); track a.id) {
                                  <div class="flex h-8 w-8 items-center justify-center rounded-full bg-[#eceaff] text-[10px] font-bold text-[#5b4fe9] ring-2 ring-white"
                                    [title]="a.name">
                                    {{ getInitials(a.name) }}
                                  </div>
                                }
                                @if (task.assignees.length > 3) {
                                  <div class="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-500 ring-2 ring-white">
                                    +{{ task.assignees.length - 3 }}
                                  </div>
                                }
                              </div>
                              @if (task.assignees.length === 1) {
                                <span class="text-sm font-semibold text-slate-600">{{ task.assignees[0].name }}</span>
                              } @else if (task.assignees.length > 1) {
                                <span class="text-xs font-medium text-slate-400">{{ task.assignees.length }} people</span>
                              } @else {
                                <span class="text-sm text-slate-300">Unassigned</span>
                              }
                            </div>
                          </td>

                          <td class="px-6 py-5">
                            @if (task.start_date) {
                              <span class="text-sm font-semibold text-slate-600">
                                {{ formatDate(task.start_date) }}
                              </span>
                            } @else {
                              <span class="text-sm text-slate-300">—</span>
                            }
                          </td>

                          <td class="px-6 py-5">
                            @if (task.end_date) {
                              <span class="text-sm font-semibold"
                                [class]="isOverdue(task) ? 'text-red-500' : 'text-slate-600'">
                                {{ formatDate(task.end_date) }}
                              </span>
                            } @else {
                              <span class="text-sm text-slate-300">—</span>
                            }
                          </td>

                          <td class="px-6 py-5">
                            <div class="flex items-center gap-2">
                              @if (task.status === 'Pending' && !auth.hasRole(['Admin'])) {
                                <button type="button" (click)="updateStatus(task.id, 'InProgress')"
                                  class="rounded-xl bg-[#eceaff] px-3 py-1.5 text-[10px] font-bold text-[#5b4fe9] transition hover:bg-[#e0dcff]">
                                  Start
                                </button>
                              }
                              @if (task.status === 'InProgress' && !auth.hasRole(['Admin'])) {
                                <button type="button" (click)="updateStatus(task.id, 'Completed')"
                                  class="rounded-xl bg-[#dcfce8] px-3 py-1.5 text-[10px] font-bold text-[#15b778] transition hover:bg-[#c8f7d8]">
                                  Complete
                                </button>
                              }
                              @if (auth.hasRole(['Super Manager', 'Manager', 'Admin'])) {
                                <button type="button" (click)="openEditForm(task)"
                                  class="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f2ff] text-[#5b4fe9] transition hover:bg-[#e9e5ff]">
                                  <lucide-icon [img]="editIcon" [size]="14"></lucide-icon>
                                </button>
                                <button type="button" (click)="confirmDeleteTask(task)"
                                  class="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fff1f2] text-[#e85a70] transition hover:bg-[#ffe4e8]">
                                  <lucide-icon [img]="trashIcon" [size]="14"></lucide-icon>
                                </button>
                              }
                            </div>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                } @else {
                  <div class="flex flex-col items-center justify-center px-6 py-20 text-center">
                    <div class="flex h-20 w-20 items-center justify-center rounded-[2rem] bg-[#f3f0ff] text-[#5b4fe9]">
                      <lucide-icon [img]="clipboardListIcon" [size]="34"></lucide-icon>
                    </div>
                    <h3 class="mt-6 text-xl font-bold text-slate-700">No tasks found</h3>
                    <p class="mt-2 max-w-md text-sm text-slate-400">
                      @if (filterStatus()) {
                        No tasks match the selected filter. Try clearing the filter.
                      } @else {
                        This project has no tasks yet. Create a task to get started.
                      }
                    </p>
                  </div>
                }
              </div>

              <div class="flex flex-col gap-4 border-t border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p class="text-xs font-medium text-slate-400">{{ paginationLabel() }}</p>
                @if (totalFilteredPages() > 1) {
                  <div class="flex items-center gap-2">
                    <button type="button" (click)="prevPage()"
                      [disabled]="currentPage() === 1"
                      class="rounded-full px-4 py-2 text-xs font-bold text-slate-400 transition hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-40">
                      Previous
                    </button>
                    @for (page of visiblePages(); track page) {
                      <button type="button" (click)="currentPage.set(page)"
                        class="flex h-9 min-w-9 items-center justify-center rounded-full px-3 text-xs font-bold transition"
                        [class]="page === currentPage()
                          ? 'bg-[#5b4fe9] text-white shadow-[0_10px_20px_rgba(91,79,233,0.3)]'
                          : 'bg-white text-slate-400 ring-1 ring-slate-200 hover:text-slate-600'">
                        {{ page }}
                      </button>
                    }
                    <button type="button" (click)="nextPage()"
                      [disabled]="currentPage() === totalFilteredPages()"
                      class="rounded-full px-4 py-2 text-xs font-bold text-slate-400 transition hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-40">
                      Next
                    </button>
                  </div>
                }
              </div>
            </div>
          }
        </div>
      </div>

      <!-- Edit Task Modal -->
      @if (editingTask()) {
        <div class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/35 p-4 py-10 backdrop-blur-sm">
          <div class="w-full max-w-xl overflow-hidden rounded-[2rem] bg-white shadow-[0_30px_90px_rgba(76,63,145,0.16)]">
            <div class="p-6 md:p-8">
              <div class="mb-6 flex items-start justify-between gap-4">
                <div>
                  <h2 class="text-2xl font-bold tracking-tight text-[#32313b]">Edit Module</h2>
                  <p class="mt-1 text-sm font-medium text-slate-400">Update module details and manage assignees.</p>
                </div>
                <button type="button" (click)="editingTask.set(null)"
                  class="flex h-11 w-11 items-center justify-center rounded-full bg-[#f3f0fb] text-slate-500 transition hover:bg-[#ebe6f8]">
                  <lucide-icon [img]="xIcon" [size]="18"></lucide-icon>
                </button>
              </div>

              <form [formGroup]="editForm" (ngSubmit)="saveEdit()" class="space-y-5">
                <div>
                  <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Title</label>
                  <input type="text" formControlName="title"
                    class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                </div>

                <div class="grid grid-cols-2 gap-4">
                  <div>
                    <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Start Date</label>
                    <input type="date" formControlName="start_date"
                      class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                  </div>
                  <div>
                    <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">End Date</label>
                    <input type="date" formControlName="end_date"
                      class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                  </div>
                </div>

                <!-- Assignees multi-select -->
                <div>
                  <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Assignees</label>

                  <div class="relative mb-3">
                    <lucide-icon [img]="searchIcon" [size]="16" class="pointer-events-none absolute left-2 top-2 text-slate-400"></lucide-icon>
                    <input type="text" [ngModel]="editAssigneeSearch()" (ngModelChange)="editAssigneeSearch.set($event)" [ngModelOptions]="{standalone: true}"
                      placeholder="Search employees..."
                      class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] py-3.5 pl-11 pr-5 text-sm font-semibold text-slate-700 placeholder:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                  </div>

                  @if (editSelectedAssignees().length > 0) {
                    <div class="mb-3 flex flex-wrap gap-2">
                      @for (user of editSelectedAssignees(); track user.id) {
                        <span class="inline-flex items-center gap-1.5 rounded-full bg-[#eceaff] py-1.5 pl-3 pr-2 text-xs font-bold text-[#5b4fe9]">
                          {{ user.first_name }} {{ user.last_name }}
                          <button type="button" (click)="toggleEditAssignee(user)"
                            class="flex h-5 w-5 items-center justify-center rounded-full text-[#5b4fe9]/60 transition hover:bg-[#d9d4ff] hover:text-[#5b4fe9]">
                            <lucide-icon [img]="xIcon" [size]="12"></lucide-icon>
                          </button>
                        </span>
                      }
                    </div>
                  }

                  <div class="max-h-44 overflow-y-auto rounded-[1.2rem] bg-[#f5f2ff] p-2">
                    @for (emp of editFilteredEmployees(); track emp.id) {
                      <label class="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-white/60">
                        <input type="checkbox" [checked]="isEditSelected(emp.id)"
                          (change)="toggleEditAssignee(emp)"
                          class="h-4 w-4 rounded border-slate-300 text-[#5b4fe9] focus:ring-[#5b4fe9]/20" />
                        <div class="flex h-7 w-7 items-center justify-center rounded-full bg-[#eceaff] text-[10px] font-bold text-[#5b4fe9]">
                          {{ emp.first_name[0] }}{{ emp?.last_name?.[0] }}
                        </div>
                        <div>
                          <p class="text-sm font-semibold text-slate-700">{{ emp.first_name }} {{ emp.last_name }}</p>
                          <p class="text-[10px] text-slate-400">{{ emp.employee_id }}</p>
                        </div>
                      </label>
                    } @empty {
                      <p class="px-3 py-4 text-center text-xs text-slate-400">No employees found</p>
                    }
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-4 pt-2">
                  <button type="submit" [disabled]="editForm.invalid || editAssigneeIds().length === 0"
                    class="rounded-[1.1rem] bg-[#5b4fe9] px-6 py-3.5 text-sm font-bold text-white shadow-[0_12px_24px_rgba(79,70,229,0.25)] transition hover:bg-[#4e43db] disabled:opacity-50">
                    Update Module
                  </button>
                  <button type="button" (click)="editingTask.set(null)"
                    class="rounded-[1.1rem] bg-[#dfe5f8] px-6 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-[#d3dbf4]">
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      }

      <!-- Log Timesheet Modal -->
      @if (showTimesheetForm()) {
        <div class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/35 p-4 py-10 backdrop-blur-sm">
          <div class="w-full max-w-xl overflow-hidden rounded-[2rem] bg-white shadow-[0_30px_90px_rgba(76,63,145,0.16)]">
            <div class="p-6 md:p-8">
              <div class="mb-8 flex items-start justify-between gap-4">
                <div>
                  <h2 class="text-2xl font-bold tracking-tight text-[#32313b]">Log Timesheet Entry</h2>
                  <p class="mt-1 text-sm font-medium text-slate-400">Record your daily work hours and link them to a task.</p>
                </div>
                <button type="button" (click)="showTimesheetForm.set(false)"
                  class="flex h-11 w-11 items-center justify-center rounded-full bg-[#f3f0fb] text-slate-500 transition hover:bg-[#ebe6f8]">
                  <lucide-icon [img]="xIcon" [size]="18"></lucide-icon>
                </button>
              </div>
              <form [formGroup]="timesheetForm" (ngSubmit)="logTime()" class="space-y-5">
                <div class="grid grid-cols-2 gap-4">
                  <div>
                    <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Date</label>
                    <input type="date" formControlName="date"
                      class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                  </div>
                  <div>
                    <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Hours</label>
                    <input type="number" step="0.5" formControlName="hours"
                      class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                  </div>
                </div>
                <div>
                  <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Task</label>
                  <select formControlName="task_id"
                    class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-semibold text-slate-700 outline-none appearance-none focus:ring-2 focus:ring-indigo-500/30">
                    <option [ngValue]="null" disabled>Select a task</option>
                    @for (task of taskService.tasks(); track task.id) {
                      <option [value]="task.id">{{ task.title }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Description</label>
                  <textarea formControlName="description" rows="3" placeholder="Briefly describe your work..."
                    class="w-full resize-none rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-medium text-slate-700 placeholder:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500/30"></textarea>
                </div>
                <div class="grid grid-cols-2 gap-4 pt-2">
                  <button type="submit" [disabled]="timesheetForm.invalid"
                    class="rounded-[1.1rem] bg-[#5b4fe9] px-6 py-3.5 text-sm font-bold text-white shadow-[0_12px_24px_rgba(79,70,229,0.25)] transition hover:bg-[#4e43db] disabled:opacity-50">
                    Log Hours
                  </button>
                  <button type="button" (click)="showTimesheetForm.set(false)"
                    class="rounded-[1.1rem] bg-[#dfe5f8] px-6 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-[#d3dbf4]">
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      }

      <!-- Create Project Modal -->
      @if (showProjectForm()) {
        <div class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/35 p-4 py-10 backdrop-blur-sm">
          <div class="w-full max-w-xl overflow-hidden rounded-[2rem] bg-white shadow-[0_30px_90px_rgba(76,63,145,0.16)]">
            <div class="p-6 md:p-8">
              <div class="mb-6 flex items-start justify-between gap-4">
                <div>
                  <h2 class="text-2xl font-bold tracking-tight text-[#32313b]">Create New Project</h2>
                  <p class="mt-1 text-sm font-medium text-slate-400">Add a new project to organize your sprint modules.</p>
                </div>
                <button type="button" (click)="showProjectForm.set(false)"
                  class="flex h-11 w-11 items-center justify-center rounded-full bg-[#f3f0fb] text-slate-500 transition hover:bg-[#ebe6f8]">
                  <lucide-icon [img]="xIcon" [size]="18"></lucide-icon>
                </button>
              </div>

              <form [formGroup]="projectForm" (ngSubmit)="createProject()" class="space-y-5">
                <div>
                  <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Project Name</label>
                  <input type="text" formControlName="name" placeholder="E.g., Website Redesign"
                    class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-semibold text-slate-700 placeholder:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                </div>
                <div>
                  <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Description</label>
                  <input type="text" formControlName="description" placeholder="Brief description"
                    class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-semibold text-slate-700 placeholder:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                </div>
                <div class="grid grid-cols-2 gap-4 pt-2">
                  <button type="submit" [disabled]="projectForm.invalid"
                    class="rounded-[1.1rem] bg-[#5b4fe9] px-6 py-3.5 text-sm font-bold text-white shadow-[0_12px_24px_rgba(79,70,229,0.25)] transition hover:bg-[#4e43db] disabled:opacity-50">
                    Save Project
                  </button>
                  <button type="button" (click)="showProjectForm.set(false)"
                    class="rounded-[1.1rem] bg-[#dfe5f8] px-6 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-[#d3dbf4]">
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      }

      <!-- Create Task Modal -->
      @if (showCreateForm()) {
        <div class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/35 p-4 py-10 backdrop-blur-sm">
          <div class="w-full max-w-xl overflow-hidden rounded-[2rem] bg-white shadow-[0_30px_90px_rgba(76,63,145,0.16)]">
            <div class="p-6 md:p-8">
              <div class="mb-6 flex items-start justify-between gap-4">
                <div>
                  <h2 class="text-2xl font-bold tracking-tight text-[#32313b]">Create New Module</h2>
                  <p class="mt-1 text-sm font-medium text-slate-400">Add a new module to the current project sprint.</p>
                </div>
                <button type="button" (click)="showCreateForm.set(false)"
                  class="flex h-11 w-11 items-center justify-center rounded-full bg-[#f3f0fb] text-slate-500 transition hover:bg-[#ebe6f8]">
                  <lucide-icon [img]="xIcon" [size]="18"></lucide-icon>
                </button>
              </div>

              <form [formGroup]="taskForm" (ngSubmit)="createTask()" class="space-y-5">
                <div>
                  <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Module Name</label>
                  <input type="text" formControlName="title" placeholder="Module name"
                    class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-semibold text-slate-700 placeholder:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                </div>
                <!-- Multi-select assignees -->
                <div>
                  <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Assign To (optional)</label>

                  <!-- Search -->
                  <div class="relative mb-3">
                    <lucide-icon [img]="searchIcon" [size]="16" class="pointer-events-none absolute left-2 top-2 text-slate-400"></lucide-icon>
                    <input type="text" [ngModel]="assigneeSearch()" (ngModelChange)="assigneeSearch.set($event)" [ngModelOptions]="{standalone: true}"
                      placeholder="Search employees..."
                      class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] py-3.5 pl-11 pr-5 text-sm font-semibold text-slate-700 placeholder:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                  </div>

                  <!-- Selected chips -->
                  @if (selectedAssignees().length > 0) {
                    <div class="mb-3 flex flex-wrap gap-2">
                      @for (user of selectedAssignees(); track user.id) {
                        <span class="inline-flex items-center gap-1.5 rounded-full bg-[#eceaff] py-1.5 pl-3 pr-2 text-xs font-bold text-[#5b4fe9]">
                          {{ user.first_name }} {{ user.last_name }}
                          <button type="button" (click)="toggleAssignee(user)"
                            class="flex h-5 w-5 items-center justify-center rounded-full text-[#5b4fe9]/60 transition hover:bg-[#d9d4ff] hover:text-[#5b4fe9]">
                            <lucide-icon [img]="xIcon" [size]="12"></lucide-icon>
                          </button>
                        </span>
                      }
                    </div>
                  }

                  <!-- Employee list -->
                  <div class="max-h-44 overflow-y-auto rounded-[1.2rem] bg-[#f5f2ff] p-2">
                    @for (emp of filteredEmployees(); track emp.id) {
                      <label class="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-white/60">
                        <input type="checkbox" [checked]="isSelected(emp.id)"
                          (change)="toggleAssignee(emp)"
                          class="h-4 w-4 rounded border-slate-300 text-[#5b4fe9] focus:ring-[#5b4fe9]/20" />
                        <div class="flex h-7 w-7 items-center justify-center rounded-full bg-[#eceaff] text-[10px] font-bold text-[#5b4fe9]">
                          {{ emp.first_name[0] }}{{ emp.last_name ? emp.last_name[0] : '' }}
                        </div>
                        <div>
                          <p class="text-sm font-semibold text-slate-700">{{ emp.first_name }} {{ emp.last_name || '' }}</p>
                          <p class="text-[10px] text-slate-400">{{ emp.employee_id }}</p>
                        </div>
                      </label>
                    } @empty {
                      <p class="px-3 py-4 text-center text-xs text-slate-400">No employees found</p>
                    }
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-4">
                  <div>
                    <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Start Date</label>
                    <input type="date" formControlName="start_date"
                      class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                  </div>
                  <div>
                    <label class="mb-2 block text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">End Date</label>
                    <input type="date" formControlName="end_date"
                      class="w-full rounded-[1.2rem] border-none bg-[#f5f2ff] px-5 py-3.5 text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/30" />
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-4 pt-2">
                  <button type="submit" [disabled]="taskForm.invalid"
                    class="rounded-[1.1rem] bg-[#5b4fe9] px-6 py-3.5 text-sm font-bold text-white shadow-[0_12px_24px_rgba(79,70,229,0.25)] transition hover:bg-[#4e43db] disabled:opacity-50">
                    Create Module
                  </button>
                  <button type="button" (click)="showCreateForm.set(false)"
                    class="rounded-[1.1rem] bg-[#dfe5f8] px-6 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-[#d3dbf4]">
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      }

      <app-confirm-dialog
        [visible]="showDeleteDialog()"
        title="Delete Task"
        [message]="'Are you sure you want to delete &quot;' + (taskToDelete()?.title || '') + '&quot;? This action cannot be undone.'"
        confirmText="Delete"
        confirmType="danger"
        (confirmed)="deleteTask()"
        (cancelled)="showDeleteDialog.set(false)" />
    </div>
  `,
})
export class TasksComponent implements OnInit {
  readonly pageSize = 10;

  taskForm: FormGroup;
  projectForm: FormGroup;
  timesheetForm: FormGroup;

  showCreateForm = signal(false);
  showProjectForm = signal(false);
  showTimesheetForm = signal(false);
  showDeleteDialog = signal(false);
  showFilter = signal(false);
  taskToDelete = signal<Task | null>(null);
  selectedProjectId = signal<number | null>(null);
  currentPage = signal(1);
  loading = signal(false);
  filterStatus = signal<TaskStatus | null>(null);
  taskSearch = signal('');

  // Multi-assignee selection
  assigneeSearch = signal('');
  selectedAssigneeIds = signal<number[]>([]);

  editForm: FormGroup;
  editingTask = signal<Task | null>(null);
  editAssigneeIds = signal<number[]>([]);
  editAssigneeSearch = signal('');

  // Icons
  plusIcon = Plus;
  editIcon = Pencil;
  trashIcon = Trash2;
  calendarIcon = Calendar;
  clockIcon = Clock;
  clipboardListIcon = ClipboardList;
  xIcon = X;
  filterIcon = Filter;
  searchIcon = Search;

  statusFilterOptions: { value: TaskStatus | null; label: string }[] = [
    { value: null, label: 'All' },
    { value: 'Pending', label: 'Pending' },
    { value: 'InProgress', label: 'In Progress' },
    { value: 'Completed', label: 'Completed' },
  ];

  readonly selectedProject = computed(() => {
    const id = this.selectedProjectId();
    if (!id) return null;
    return this.projectService.projects().find(p => p.id === id) ?? null;
  });

  readonly allTasks = computed(() => this.taskService.tasks());

  readonly filteredTasks = computed(() => {
    const status = this.filterStatus();
    const search = this.taskSearch().toLowerCase().trim();
    let tasks = status ? this.allTasks().filter(t => t.status === status) : this.allTasks();
    if (search) {
      tasks = tasks.filter(t =>
        t.title.toLowerCase().includes(search) ||
        t.assignees.some(a => a.name.toLowerCase().includes(search))
      );
    }
    return tasks;
  });

  readonly totalFilteredPages = computed(() => Math.max(1, Math.ceil(this.filteredTasks().length / this.pageSize)));
  readonly effectivePage = computed(() => Math.min(this.currentPage(), this.totalFilteredPages()));

  readonly paginatedTasks = computed(() => {
    const start = (this.effectivePage() - 1) * this.pageSize;
    return this.filteredTasks().slice(start, start + this.pageSize);
  });

  readonly visiblePages = computed(() => {
    const total = this.totalFilteredPages();
    const current = this.effectivePage();
    const start = Math.max(1, Math.min(current - 1, total - 3));
    const end = Math.min(total, start + 3);
    const pages: number[] = [];
    for (let p = start; p <= end; p++) pages.push(p);
    return pages;
  });

  readonly paginationLabel = computed(() => {
    const total = this.filteredTasks().length;
    if (total === 0) return 'No tasks found';
    const start = (this.effectivePage() - 1) * this.pageSize + 1;
    const end = Math.min(start + this.paginatedTasks().length - 1, total);
    return `Showing ${start} to ${end} of ${total} tasks`;
  });

  // Computed for multi-select
  readonly selectedAssignees = computed(() => {
    const ids = this.selectedAssigneeIds();
    return this.userService.users().filter(u => ids.includes(u.id) && (u.role === 'Employee' || u.role === 'Manager' || u.role === 'Super Manager'));
  });

  readonly filteredEmployees = computed(() => {
    const search = this.assigneeSearch().toLowerCase();
    const users = this.userService.users().filter(u => u.role === 'Employee' || u.role === 'Manager' || u.role === 'Super Manager');
    if (!search) return users;
    return users.filter(u =>
      `${u.first_name} ${u.last_name ?? ''} ${u.employee_id}`.toLowerCase().includes(search)
    );
  });

  // Edit modal computeds
  readonly editSelectedAssignees = computed(() => {
    const ids = this.editAssigneeIds();
    return this.userService.users().filter(u => ids.includes(u.id) && (u.role === 'Employee' || u.role === 'Manager' || u.role === 'Super Manager'));
  });

  readonly editFilteredEmployees = computed(() => {
    const search = this.editAssigneeSearch().toLowerCase();
    const users = this.userService.users().filter(u => u.role === 'Employee' || u.role === 'Manager' || u.role === 'Super Manager');
    if (!search) return users;
    return users.filter(u =>
      `${u.first_name} ${u.last_name ?? ''} ${u.employee_id}`.toLowerCase().includes(search)
    );
  });

  constructor(
    private fb: FormBuilder,
    public taskService: TaskService,
    public projectService: ProjectService,
    public userService: UserService,
    public timesheetService: TimesheetService,
    public auth: AuthService,
    private toast: ToastService,
  ) {
    this.projectForm = this.fb.group({
      name: ['', Validators.required],
      description: [''],
    });

    this.taskForm = this.fb.group({
      title: ['', Validators.required],
      start_date: [''],
      end_date: [''],
    });

    this.editForm = this.fb.group({
      title: ['', Validators.required],
      start_date: [''],
      end_date: [''],
    });

    this.timesheetForm = this.fb.group({
      date: [new Date().toISOString().split('T')[0], Validators.required],
      hours: [0, [Validators.required, Validators.min(0.5)]],
      task_id: [null, Validators.required],
      description: [''],
    });
  }

  ngOnInit(): void {
    const projectObs = this.auth.hasRole(['Super Manager', 'Manager', 'Admin'])
      ? this.projectService.getAll()
      : this.projectService.getMyProjects();

    projectObs.subscribe({
      next: (projects) => {
        if (projects.length > 0) {
          this.selectProject(projects[0].id);
        }
      },
    });
    if (this.auth.hasRole(['Super Manager', 'Manager', 'Admin'])) {
      this.userService.getAll().subscribe();
    }
  }

  selectProject(id: number | string): void {
    const projectId = typeof id === 'string' ? parseInt(id, 10) : id;
    this.selectedProjectId.set(projectId);
    this.currentPage.set(1);
    this.loadTasks();
  }

  onTaskSearch(value: string): void {
    this.taskSearch.set(value);
    this.currentPage.set(1);
  }

  loadTasks(): void {
    const projectId = this.selectedProjectId();
    if (!projectId) return;

    this.loading.set(true);
    const obs = this.auth.hasRole(['Super Manager', 'Manager', 'Admin'])
      ? this.taskService.getAll(undefined, projectId)
      : this.taskService.getMyTasks(projectId);

    obs.subscribe({
      next: () => this.loading.set(false),
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err.error?.detail || 'Failed to load tasks');
      },
    });
  }

  toggleFilter(): void {
    this.showFilter.update(v => !v);
    if (!this.showFilter()) {
      this.filterStatus.set(null);
      this.currentPage.set(1);
    }
  }

  setFilter(status: TaskStatus | null): void {
    this.filterStatus.set(status);
    this.currentPage.set(1);
  }

  openCreateForm(): void {
    this.showCreateForm.set(true);
    this.selectedAssigneeIds.set([]);
    this.assigneeSearch.set('');
    this.taskForm.reset();
  }

  toggleAssignee(user: User): void {
    const ids = this.selectedAssigneeIds();
    if (ids.includes(user.id)) {
      this.selectedAssigneeIds.set(ids.filter(id => id !== user.id));
    } else {
      this.selectedAssigneeIds.set([...ids, user.id]);
    }
  }

  isSelected(userId: number): boolean {
    return this.selectedAssigneeIds().includes(userId);
  }

  // --- Edit task ---

  openEditForm(task: Task): void {
    this.editingTask.set(task);
    this.editAssigneeSearch.set('');
    this.editAssigneeIds.set(task.assignees.map(a => a.id));
    this.editForm.reset({
      title: task.title,
      start_date: task.start_date?.split('T')[0] || '',
      end_date: task.end_date?.split('T')[0] || '',
    });
  }

  toggleEditAssignee(user: User): void {
    const ids = this.editAssigneeIds();
    if (ids.includes(user.id)) {
      this.editAssigneeIds.set(ids.filter(id => id !== user.id));
    } else {
      this.editAssigneeIds.set([...ids, user.id]);
    }
  }

  isEditSelected(userId: number): boolean {
    return this.editAssigneeIds().includes(userId);
  }

  saveEdit(): void {
    const task = this.editingTask();
    if (!task || this.editForm.invalid || this.editAssigneeIds().length === 0) return;

    const payload = {
      ...this.editForm.value,
      assigned_to: this.editAssigneeIds(),
    };

    this.taskService.update(task.id, payload).subscribe({
      next: () => {
        this.toast.success('Task updated successfully');
        this.editingTask.set(null);
        this.loadTasks();
      },
      error: (err) => this.toast.error(err.error?.detail || 'Failed to update task'),
    });
  }

  createProject(): void {
    if (this.projectForm.invalid) return;
    this.projectService.create(this.projectForm.value).subscribe({
      next: (proj) => {
        this.toast.success('Project created successfully');
        this.showProjectForm.set(false);
        this.projectForm.reset();
        this.projectService.getAll().subscribe();
        this.selectProject(proj.id);
      },
      error: (err) => this.toast.error(err.error?.detail || 'Failed to create project'),
    });
  }

  createTask(): void {
    if (this.taskForm.invalid || !this.selectedProjectId()) return;

    const payload = {
      ...this.taskForm.value,
      project_id: this.selectedProjectId(),
      assigned_to: this.selectedAssigneeIds(),
    };

    this.taskService.create(payload).subscribe({
      next: () => {
        this.toast.success('Task created successfully');
        this.showCreateForm.set(false);
        this.taskForm.reset();
        this.selectedAssigneeIds.set([]);
        this.loadTasks();
      },
      error: (err) => this.toast.error(err.error?.detail || 'Failed to create task'),
    });
  }

  logTime(): void {
    if (this.timesheetForm.invalid) return;
    this.timesheetService.create(this.timesheetForm.value).subscribe({
      next: () => {
        this.toast.success('Timesheet entry logged');
        this.showTimesheetForm.set(false);
        this.timesheetForm.reset({ date: new Date().toISOString().split('T')[0], hours: 0 });
      },
      error: (err) => this.toast.error(err.error?.detail || 'Failed to log time'),
    });
  }

  updateStatus(id: number, status: TaskStatus): void {
    this.taskService.updateStatus(id, status).subscribe({
      next: () => {
        this.toast.success(`Task marked as ${this.formatStatus(status)}`);
        this.loadTasks();
      },
      error: (err) => this.toast.error(err.error?.detail || 'Failed to update task'),
    });
  }

  confirmDeleteTask(task: Task): void {
    this.taskToDelete.set(task);
    this.showDeleteDialog.set(true);
  }

  deleteTask(): void {
    const task = this.taskToDelete();
    if (!task) return;
    this.taskService.delete(task.id).subscribe({
      next: () => {
        this.toast.success('Task deleted');
        this.showDeleteDialog.set(false);
        this.taskToDelete.set(null);
        this.loadTasks();
      },
      error: (err) => this.toast.error(err.error?.detail || 'Failed to delete task'),
    });
  }

  prevPage(): void {
    if (this.currentPage() > 1) this.currentPage.update(p => p - 1);
  }

  nextPage(): void {
    if (this.currentPage() < this.totalFilteredPages()) this.currentPage.update(p => p + 1);
  }

  isOverdue(task: Task): boolean {
    if (!task.end_date || task.status === 'Completed') return false;
    return new Date(task.end_date) < new Date();
  }

  getInitials(name: string): string {
    return name.split(' ').filter(Boolean).map(p => p[0]).join('').substring(0, 2).toUpperCase();
  }

  formatStatus(status: TaskStatus): string {
    return status === 'InProgress' ? 'In Progress' : status;
  }

  formatDate(dateStr: string): string {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  }


  getStatusDotClass(status: TaskStatus): string {
    const map: Record<string, string> = {
      Pending: 'bg-[#f4b940]',
      InProgress: 'bg-[#5b4fe9]',
      Completed: 'bg-[#15b778]',
      Cancelled: 'bg-slate-400',
    };
    return map[status] || 'bg-slate-400';
  }

  getStatusBadgeClass(status: TaskStatus): string {
    const map: Record<string, string> = {
      Pending: 'bg-[#fff7e6] text-[#d4930d]',
      InProgress: 'bg-[#eceaff] text-[#5b4fe9]',
      Completed: 'bg-[#dcfce8] text-[#19b873]',
      Cancelled: 'bg-slate-100 text-slate-500',
    };
    return map[status] || 'bg-slate-100 text-slate-500';
  }

}
