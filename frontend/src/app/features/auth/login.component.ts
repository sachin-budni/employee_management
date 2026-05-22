import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { RouteAccessService } from '../../core/auth/route-access.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  template: `
    <div class="flex flex-col min-h-screen font-sans bg-[#fcf8fe] text-[#32313b]">
      <!-- Header -->
      <!-- <header class="bg-[#fcf8fe]/80 backdrop-blur-md fixed top-0 w-full z-50 border-b border-surface-container-high/50">
        <div class="flex justify-between items-center w-full px-8 py-4 max-w-screen-2xl mx-auto">
          <div class="text-2xl font-extrabold tracking-tight text-[#4e45e2] font-headline">
            <img src="tatamd-logo.png" alt="Logo" class="h-10">
          </div>
        </div>
      </header> -->

      <!-- Main Content -->
      <main class="flex-grow flex items-center justify-center pt-8 pb-12 px-6 relative overflow-hidden">
        <!-- Abstract Background Blobs -->
        <div class="absolute inset-0 z-0 pointer-events-none">
          <div class="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-[#4e45e2]/5 rounded-full blur-[120px]"></div>
          <div class="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] bg-[#58e7ab]/5 rounded-full blur-[100px]"></div>
        </div>

        <div class="w-full max-w-md z-10">
          <div class="bg-white rounded-2xl shadow-[0_10px_40px_-10px_rgba(78,69,226,0.08)] p-10 flex flex-col items-center border border-slate-100">
            <!-- Logo/Icon Section -->
            <div class="mb-8 text-center w-full">
              <div class="flex justify-between w-full px-10">
                <div class="inline-flex items-center justify-center w-14 h-14 bg-[#4e45e2]/10 rounded-2xl mb-4">
                  <img src="tatamd-logo.png" alt="Logo" class="p-1">
                </div>
                <div class="inline-flex items-center justify-center w-14 h-14 bg-[#4e45e2]/10 rounded-2xl mb-4">
                  <img src="logo-title.png" alt="Logo" class="p-1">
                </div>
              </div>
              <h1 class="text-3xl font-bold text-[#32313b] leading-tight mb-2 tracking-tight font-headline">Welcome</h1>
              <p class="text-slate-500 text-sm">Access your HR management suite</p>
            </div>

            <!-- Login Form -->
            <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="w-full space-y-6">
              <div>
                <label class="block text-[0.6875rem] font-bold text-slate-400 uppercase tracking-widest mb-2 px-1" for="email">Corporate Email</label>
                <div class="relative group">
                  <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[#4e45e2] transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-mail"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
                  </div>
                  <input 
                    formControlName="email"
                    class="w-full pl-11 pr-5 py-3.5 bg-slate-50 border border-slate-100 rounded-xl text-[#32313b] placeholder:text-slate-300 focus:ring-2 focus:ring-[#4e45e2]/20 focus:bg-white focus:border-[#4e45e2]/30 transition-all outline-none" 
                    id="email" 
                    placeholder="name@company.com" 
                    type="email"
                  />
                </div>
                @if (loginForm.get('email')?.touched && loginForm.get('email')?.invalid) {
                  <p class="text-red-500 text-xs mt-1 px-1">Please enter a valid corporate email</p>
                }
              </div>

              <div>
                <div class="flex justify-between items-center mb-2 px-1">
                  <label class="block text-[0.6875rem] font-bold text-slate-400 uppercase tracking-widest" for="password">Password</label>
                  <!-- <a class="text-[0.6875rem] font-bold text-[#4e45e2] hover:text-[#4136d6] transition-colors uppercase tracking-widest" href="#">Forgot Password?</a> -->
                </div>
                <div class="relative group">
                  <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[#4e45e2] transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lock"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  </div>
                  <input 
                    formControlName="password"
                    class="w-full pl-11 pr-12 py-3.5 bg-slate-50 border border-slate-100 rounded-xl text-[#32313b] placeholder:text-slate-300 focus:ring-2 focus:ring-[#4e45e2]/20 focus:bg-white focus:border-[#4e45e2]/30 transition-all outline-none" 
                    id="password" 
                    [type]="showPassword() ? 'text' : 'password'"
                    placeholder="••••••••"
                  />
                  <button 
                    type="button"
                    (click)="togglePassword()"
                    class="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-[#4e45e2] transition-colors"
                  >
                    @if (showPassword()) {
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-eye-off"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>
                    } @else {
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-eye"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                    }
                  </button>
                </div>
              </div>

              <!-- <div class="flex items-center px-1">
                <input 
                  class="w-4 h-4 rounded border-slate-300 text-[#4e45e2] focus:ring-[#4e45e2]/20 cursor-pointer" 
                  id="remember" 
                  type="checkbox"
                  formControlName="rememberMe"
                />
                <label class="ml-2 text-sm text-slate-500 cursor-pointer" for="remember">Stay signed in for 30 days</label>
              </div> -->

              @if (errorMessage()) {
                <div class="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
                  {{ errorMessage() }}
                </div>
              }

              <button
                class="w-full bg-[#4e45e2] text-white font-semibold py-4 rounded-xl hover:bg-[#4136d6] hover:shadow-lg hover:shadow-[#4e45e2]/20 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-not-allowed"
                type="submit"
                [disabled]="isLoading() || loginForm.invalid"
              >
                @if (isLoading()) {
                  <svg class="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Authenticating...</span>
                } @else {
                  <span>Sign In</span>
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right group-hover:translate-x-1 transition-transform"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                }
              </button>
            </form>

            <!-- <div class="mt-10 pt-8 border-t border-slate-100 w-full">
              <p class="text-center text-xs text-slate-400 leading-relaxed">
                Secure single sign-on enabled. <br/>
                Having trouble? <a class="text-[#4e45e2] font-semibold hover:underline underline-offset-4" href="#">Contact HR Support</a>
              </p>
            </div> -->
          </div>

          <!-- Featured Images / Mood Board -->
          <div class="mt-10 flex justify-center gap-6">
            <div class="group relative">
              <img class="w-24 h-16 object-cover rounded-xl opacity-40 grayscale group-hover:grayscale-0 group-hover:opacity-100 transition-all cursor-pointer shadow-sm hover:shadow-md" src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=300&q=80" alt="Office Atrium"/>
              <div class="absolute inset-0 rounded-xl bg-[#4e45e2]/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>
            </div>
            <div class="group relative">
              <img class="w-24 h-16 object-cover rounded-xl opacity-40 grayscale group-hover:grayscale-0 group-hover:opacity-100 transition-all cursor-pointer shadow-sm hover:shadow-md" src="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=300&q=80" alt="Architecture"/>
              <div class="absolute inset-0 rounded-xl bg-[#4e45e2]/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>
            </div>
            <div class="group relative">
              <img class="w-24 h-16 object-cover rounded-xl opacity-40 grayscale group-hover:grayscale-0 group-hover:opacity-100 transition-all cursor-pointer shadow-sm hover:shadow-md" src="https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=300&q=80" alt="Workspace"/>
              <div class="absolute inset-0 rounded-xl bg-[#4e45e2]/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>
            </div>
          </div>
        </div>
      </main>

      <!-- Footer -->
      <!-- <footer class="bg-transparent mt-auto">
        <div class="flex flex-col md:flex-row justify-between items-center w-full px-8 py-10 max-w-screen-2xl mx-auto gap-6">
          <div class="text-slate-400 text-sm leading-[1.6]">
            © 2024 AttendTrack HR Management Suite
          </div>
          <div class="flex gap-8">
            <a class="text-slate-400 hover:text-[#4e45e2] transition-colors text-sm font-medium" href="#">Help Center</a>
            <a class="text-slate-400 hover:text-[#4e45e2] transition-colors text-sm font-medium" href="#">Privacy Policy</a>
            <a class="text-slate-400 hover:text-[#4e45e2] transition-colors text-sm font-medium" href="#">Terms of Service</a>
          </div>
        </div>
      </footer> -->

      <!-- Toast Notification Example -->
      @if (showToast()) {
        <div class="fixed bottom-8 right-8 z-[100] animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div class="bg-slate-900 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#58e7ab" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-check-circle-2"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="m9 12 2 2 4-4"/></svg>
            <span class="text-sm font-medium">Successfully signed in. Redirecting...</span>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    :host { 
      display: block; 
    }

    .font-headline {
      font-family: 'Manrope', sans-serif;
    }

    .font-sans {
      font-family: 'Inter', sans-serif;
    }

    .animate-spin { 
      animation: spin 1s linear infinite; 
    }

    @keyframes spin { 
      from { transform: rotate(0deg); } 
      to { transform: rotate(360deg); } 
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent {
  private fb = new FormBuilder();

  showPassword = signal(false);
  isLoading = signal(false);
  showToast = signal(false);
  errorMessage = signal('');

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    rememberMe: [false]
  });

  constructor(private auth: AuthService, private router: Router, private routeAccess: RouteAccessService) { }

  togglePassword() {
    this.showPassword.update(v => !v);
  }

  onSubmit() {
    if (this.loginForm.valid) {
      this.isLoading.set(true);
      this.errorMessage.set('');

      const { email, password } = this.loginForm.value;
      this.auth.login({ email: email!, password: password! }).subscribe({
        next: async (res) => {
          this.isLoading.set(false);
          if (res.must_reset_password && res.reset_token) {
            this.router.navigate(['/reset-password'], { queryParams: { token: res.reset_token } });
            return;
          }
          await this.routeAccess.reload();
          const nextRoute = this.routeAccess.firstAccessibleRoute(this.auth.userRole());
          this.showToast.set(true);
          setTimeout(() => this.router.navigate([nextRoute]), 500);
        },
        error: (err) => {
          this.isLoading.set(false);
          this.errorMessage.set(err.error?.detail || 'Invalid email or password');
        },
      });
    } else {
      this.loginForm.markAllAsTouched();
    }
  }
}
