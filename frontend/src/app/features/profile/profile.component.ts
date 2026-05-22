import { Component } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { DatePipe } from '@angular/common';
import { Building2, Cake, Calendar, Clock, Hash, LucideAngularModule, Mail, Phone, ShieldCheck } from 'lucide-angular';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [DatePipe, LucideAngularModule],
  template: `
    <div class="max-w-2xl mx-auto space-y-6">
      @if (auth.user(); as user) {
        <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-8">
          <!-- Header Section -->
          <div class="flex items-center gap-6 mb-8 pb-8 border-b border-gray-100">
            <div class="w-20 h-20 bg-indigo-600 text-white rounded-full flex items-center justify-center text-2xl font-bold flex-shrink-0">
              {{ user.first_name[0] }}{{ user.last_name ? user.last_name[0] : '' }}
            </div>
            <div>
              <h2 class="text-2xl font-bold text-gray-800">{{ user.first_name }}{{ user.last_name ? ' ' + user.last_name : '' }}</h2>
              <p class="text-sm text-gray-500 mt-0.5">{{ user.designation || 'N/A' }}</p>
              <span class="inline-block mt-2 px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-medium">
                {{ user.role }}
              </span>
            </div>
          </div>

          <!-- Info Grid -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div class="flex items-start gap-3">
              <div class="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <lucide-icon [img]="hash" [size]="18" class="text-gray-500"></lucide-icon>
              </div>
              <div>
                <p class="text-xs text-gray-400 uppercase tracking-wider">Employee ID</p>
                <p class="text-sm font-medium text-gray-800 mt-0.5">{{ user.employee_id }}</p>
              </div>
            </div>

            <div class="flex items-start gap-3">
              <div class="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <lucide-icon [img]="mail" [size]="18" class="text-gray-500"></lucide-icon>
              </div>
              <div>
                <p class="text-xs text-gray-400 uppercase tracking-wider">Email</p>
                <p class="text-sm font-medium text-gray-800 mt-0.5">{{ user.email }}</p>
              </div>
            </div>

            <div class="flex items-start gap-3">
              <div class="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <lucide-icon [img]="building2" [size]="18" class="text-gray-500"></lucide-icon>
              </div>
              <div>
                <p class="text-xs text-gray-400 uppercase tracking-wider">Department</p>
                <p class="text-sm font-medium text-gray-800 mt-0.5">{{ user.department || 'N/A' }}</p>
              </div>
            </div>

            <div class="flex items-start gap-3">
              <div class="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <lucide-icon [img]="phone" [size]="18" class="text-gray-500"></lucide-icon>
              </div>
              <div>
                <p class="text-xs text-gray-400 uppercase tracking-wider">Phone</p>
                <p class="text-sm font-medium text-gray-800 mt-0.5">{{ user.phone || 'N/A' }}</p>
              </div>
            </div>

            <div class="flex items-start gap-3">
              <div class="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <lucide-icon [img]="cake" [size]="18" class="text-gray-500"></lucide-icon>
              </div>
              <div>
                <p class="text-xs text-gray-400 uppercase tracking-wider">Date of Birth</p>
                <p class="text-sm font-medium text-gray-800 mt-0.5">{{ user.date_of_birth ? (user.date_of_birth | date:'mediumDate') : 'N/A' }}</p>
              </div>
            </div>

            <div class="flex items-start gap-3">
              <div class="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <lucide-icon [img]="calendar" [size]="18" class="text-gray-500"></lucide-icon>
              </div>
              <div>
                <p class="text-xs text-gray-400 uppercase tracking-wider">Date of Joining</p>
                <p class="text-sm font-medium text-gray-800 mt-0.5">{{ user.date_of_joining ? (user.date_of_joining | date:'mediumDate') : 'N/A' }}</p>
              </div>
            </div>

            <div class="flex items-start gap-3">
              <div class="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <lucide-icon [img]="shieldCheck" [size]="18" class="text-gray-500"></lucide-icon>
              </div>
              <div>
                <p class="text-xs text-gray-400 uppercase tracking-wider">Status</p>
                @if (user.is_active) {
                  <span class="inline-block mt-0.5 px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-medium">Active</span>
                } @else {
                  <span class="inline-block mt-0.5 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-medium">Inactive</span>
                }
              </div>
            </div>

            <div class="flex items-start gap-3">
              <div class="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <lucide-icon [img]="clock" [size]="18" class="text-gray-500"></lucide-icon>
              </div>
              <div>
                <p class="text-xs text-gray-400 uppercase tracking-wider">Member Since</p>
                <p class="text-sm font-medium text-gray-800 mt-0.5">{{ user.created_at | date:'mediumDate' }}</p>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ProfileComponent {
  hash = Hash;
  mail = Mail;
  building2 = Building2;
  phone = Phone;
  cake = Cake;
  calendar = Calendar;
  shieldCheck = ShieldCheck;
  clock = Clock;

  constructor(public auth: AuthService) {}
}
