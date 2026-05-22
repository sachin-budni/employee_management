import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="flex flex-col min-h-screen font-sans bg-[#fcf8fe] text-[#32313b]">
      <header class="bg-[#fcf8fe]/80 backdrop-blur-md fixed top-0 w-full z-50 border-b border-surface-container-high/50">
        <div class="flex justify-between items-center w-full px-8 py-4 max-w-screen-2xl mx-auto">
          <div class="text-2xl font-extrabold tracking-tight text-[#4e45e2]">
            <img src="tatamd-logo.png" alt="Logo" class="h-10">
          </div>
        </div>
      </header>

      <main class="flex-grow flex items-center justify-center pt-24 pb-12 px-6 relative overflow-hidden">
        <div class="absolute inset-0 z-0 pointer-events-none">
          <div class="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-[#4e45e2]/5 rounded-full blur-[120px]"></div>
          <div class="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] bg-[#58e7ab]/5 rounded-full blur-[100px]"></div>
        </div>

        <div class="w-full max-w-md z-10">
          <div class="bg-white rounded-2xl shadow-[0_10px_40px_-10px_rgba(78,69,226,0.08)] p-10 flex flex-col items-center border border-slate-100">
            <div class="mb-8 text-center">
              <div class="inline-flex items-center justify-center w-14 h-14 bg-amber-100 rounded-2xl mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
              </div>
              <h1 class="text-2xl font-bold text-[#32313b] leading-tight mb-2 tracking-tight">Reset Your Password</h1>
              <p class="text-slate-500 text-sm">Please set a new password to continue</p>
            </div>

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="w-full space-y-5">
              <div>
                <label class="block text-[0.6875rem] font-bold text-slate-400 uppercase tracking-widest mb-2 px-1">New Password</label>
                <div class="relative group">
                  <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[#4e45e2] transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  </div>
                  <input formControlName="newPassword"
                    class="w-full pl-11 pr-5 py-3.5 bg-slate-50 border border-slate-100 rounded-xl text-[#32313b] placeholder:text-slate-300 focus:ring-2 focus:ring-[#4e45e2]/20 focus:bg-white focus:border-[#4e45e2]/30 transition-all outline-none"
                    [type]="showPassword() ? 'text' : 'password'"
                    placeholder="Min 6 characters" />
                </div>
                @if (form.get('newPassword')?.touched && form.get('newPassword')?.invalid) {
                  <p class="text-red-500 text-xs mt-1 px-1">Password must be at least 6 characters</p>
                }
              </div>

              <div>
                <label class="block text-[0.6875rem] font-bold text-slate-400 uppercase tracking-widest mb-2 px-1">Confirm Password</label>
                <div class="relative group">
                  <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[#4e45e2] transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="m9 12 2 2 4-4"/></svg>
                  </div>
                  <input formControlName="confirmPassword"
                    class="w-full pl-11 pr-5 py-3.5 bg-slate-50 border border-slate-100 rounded-xl text-[#32313b] placeholder:text-slate-300 focus:ring-2 focus:ring-[#4e45e2]/20 focus:bg-white focus:border-[#4e45e2]/30 transition-all outline-none"
                    [type]="showPassword() ? 'text' : 'password'"
                    placeholder="Re-enter password" />
                </div>
                @if (form.get('confirmPassword')?.touched && mismatch()) {
                  <p class="text-red-500 text-xs mt-1 px-1">Passwords do not match</p>
                }
              </div>

              <div class="flex items-center px-1">
                <input type="checkbox" class="w-4 h-4 rounded border-slate-300 text-[#4e45e2] focus:ring-[#4e45e2]/20 cursor-pointer"
                  [checked]="showPassword()" (change)="showPassword.set(!showPassword())" />
                <label class="ml-2 text-sm text-slate-500 cursor-pointer">Show passwords</label>
              </div>

              @if (errorMessage()) {
                <div class="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
                  {{ errorMessage() }}
                </div>
              }

              <button type="submit"
                class="w-full bg-[#4e45e2] text-white font-semibold py-4 rounded-xl hover:bg-[#4136d6] hover:shadow-lg hover:shadow-[#4e45e2]/20 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                [disabled]="isLoading() || form.invalid || mismatch()">
                @if (isLoading()) {
                  <svg class="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Resetting...
                } @else {
                  Set New Password
                }
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .animate-spin { animation: spin 1s linear infinite; }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPasswordComponent {
  showPassword = signal(false);
  isLoading = signal(false);
  errorMessage = signal('');

  form = new FormBuilder().group({
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]],
  });

  private token = '';

  constructor(
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
  ) {
    this.token = this.route.snapshot.queryParamMap.get('token') || '';
    if (!this.token) {
      this.router.navigate(['/login']);
    }
  }

  mismatch(): boolean {
    return this.form.value.newPassword !== this.form.value.confirmPassword;
  }

  onSubmit(): void {
    if (this.form.invalid || this.mismatch()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.auth.resetPassword(this.token, this.form.value.newPassword!).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.router.navigate(['/login']);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.detail || 'Password reset failed');
      },
    });
  }
}
