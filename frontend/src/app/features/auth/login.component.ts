import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/api/api-error';

@Component({
  selector: 'erm-login', standalone: true,
  imports: [ReactiveFormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule],
  template: `
    <main class="login-page">
      <section class="login-brand" aria-label="Employee and Project Resource Management System">
        <div class="brand-mark"><mat-icon>account_tree</mat-icon></div>
        <p class="eyebrow">RESOURCE MANAGEMENT</p>
        <h1>People and projects,<br>working in sync.</h1>
        <p class="brand-copy">A clear view of your team, capacity, and work in progress.</p>
        <div class="brand-foot">Employee &amp; Project Resource Management System</div>
      </section>
      <section class="login-panel">
        <mat-card class="login-card">
          <div class="mobile-brand"><mat-icon>account_tree</mat-icon><span>ERM Workspace</span></div>
          <p class="eyebrow">WELCOME BACK</p>
          <h2>Sign in to your workspace</h2>
          <p class="login-caption">Use your organization account to continue.</p>
          @if (sessionExpired) { <div class="notice">Your session expired. Please sign in again.</div> }
          @if (errorMessage()) { <div class="alert" role="alert">{{ errorMessage() }}</div> }
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Username</mat-label><mat-icon matPrefix>person_outline</mat-icon>
              <input matInput formControlName="username" autocomplete="username" autofocus>
              @if (form.controls.username.hasError('required') && form.controls.username.touched) { <mat-error>Enter your username.</mat-error> }
              @if ((form.controls.username.hasError('minlength') || form.controls.username.hasError('maxlength') || form.controls.username.hasError('pattern')) && form.controls.username.touched) { <mat-error>Use 3–254 ASCII letters, numbers, or . _ @ + - characters.</mat-error> }
            </mat-form-field>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Password</mat-label><mat-icon matPrefix>lock_outline</mat-icon>
              <input matInput [type]="showPassword() ? 'text' : 'password'" formControlName="password" autocomplete="current-password">
              <button mat-icon-button matSuffix type="button" (click)="showPassword.update(v => !v)" [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"><mat-icon>{{ showPassword() ? 'visibility_off' : 'visibility' }}</mat-icon></button>
              @if (form.controls.password.hasError('required') && form.controls.password.touched) { <mat-error>Enter your password.</mat-error> }
              @if (form.controls.password.hasError('maxlength')) { <mat-error>Password must be 72 characters or fewer.</mat-error> }
            </mat-form-field>
            <button mat-flat-button color="primary" class="sign-in" type="submit" [disabled]="form.invalid || loading()">
              @if (loading()) { <mat-spinner diameter="20"></mat-spinner> } @else { <span>Sign in</span> }
              @if (!loading()) { <mat-icon iconPositionEnd>arrow_forward</mat-icon> }
            </button>
          </form>
          <p class="secure-note"><mat-icon>verified_user</mat-icon> Secure access for your organization</p>
        </mat-card>
        <footer>© {{ currentYear }} Employee &amp; Project Resource Management</footer>
      </section>
    </main>
  `,
  styles: [`
    :host { display:block; min-height:100vh; }
    .login-page { min-height:100vh; display:grid; grid-template-columns:minmax(320px, 42%) 1fr; background:white; }
    .login-brand { display:flex; flex-direction:column; padding:clamp(34px,6vw,82px); color:#f7fbff; background:radial-gradient(circle at 80% 15%,#29486c 0,transparent 38%),linear-gradient(145deg,#101e31,#152c47 62%,#193854); }
    .brand-mark { width:50px;height:50px;display:grid;place-items:center;border:1px solid #ffffff42;border-radius:15px;background:#ffffff12; }
    .brand-mark mat-icon { font-size:26px;width:26px;height:26px; }
    .eyebrow { margin:38px 0 14px;color:#5c85b7;font-size:11px;font-weight:800;letter-spacing:.18em; }
    .login-brand h1 { margin:0;font:800 clamp(32px,3.5vw,48px)/1.13 Manrope,sans-serif;letter-spacing:-.04em; }
    .brand-copy { max-width:360px;margin:22px 0;color:#bac8d8;line-height:1.7; }
    .brand-foot { margin-top:auto;color:#9eb0c5;font-size:12px; }
    .login-panel { display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 24px; }
    .login-card { width:min(100%,440px);padding:clamp(22px,4vw,42px);border:0;box-shadow:none!important; }
    .login-card .eyebrow { margin:0 0 12px; }
    h2 { margin:0;font:800 26px/1.3 Manrope,sans-serif;letter-spacing:-.03em; }
    .login-caption { margin:9px 0 28px;color:#748197; }
    .full-width { width:100%;margin-bottom:8px; }
    .sign-in { width:100%;height:50px;margin-top:6px;display:flex;justify-content:space-between;padding:0 18px;border-radius:9px; }
    .notice,.alert { padding:11px 13px;margin:0 0 18px;border-radius:8px;font-size:13px; }
    .notice { background:#fff6dd;color:#805c08; }.alert { background:#fff0ef;color:#a42c21; }
    .secure-note { display:flex;align-items:center;justify-content:center;gap:7px;margin:25px 0 0;color:#778398;font-size:12px; }
    .secure-note mat-icon { width:17px;height:17px;font-size:17px;color:#438164; }
    footer { color:#929cad;font-size:11px; }
    .mobile-brand { display:none; }
    @media(max-width:760px) { .login-page{grid-template-columns:1fr}.login-brand{display:none}.login-panel{min-height:100vh;justify-content:center;padding:22px}.login-card{padding:22px 10px}.mobile-brand{display:flex;align-items:center;gap:10px;margin-bottom:45px;color:#172b45;font-weight:800}.mobile-brand mat-icon{color:#3c6a9c}footer{margin-top:24px;text-align:center} }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly loading = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal('');
  readonly sessionExpired = this.route.snapshot.queryParamMap.get('reason') === 'session-expired';
  readonly currentYear = new Date().getFullYear();
  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(254), Validators.pattern(/^[A-Za-z0-9._@+-]+$/)]],
    password: ['', [Validators.required, Validators.maxLength(72)]],
  });

  submit(): void {
    if (this.form.invalid || this.loading()) { this.form.markAllAsTouched(); return; }
    this.loading.set(true); this.errorMessage.set('');
    this.auth.login(this.form.getRawValue()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        const defaultPath = result.user.role === 'MANAGER' ? '/manager/dashboard' : '/employee/dashboard';
        const requestedPath = this.route.snapshot.queryParamMap.get('returnUrl');
        const returnPath = requestedPath?.startsWith('/') && !requestedPath.startsWith('//') ? requestedPath : defaultPath;
        void this.router.navigateByUrl(returnPath);
      },
      error: (error: unknown) => { this.loading.set(false); this.errorMessage.set(apiErrorMessage(error, 'The username or password is incorrect.')); },
      complete: () => this.loading.set(false),
    });
  }
}
