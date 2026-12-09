import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { EmployeeManagementService } from '../../../core/employee/employee-management.service';
import { EmployeeCreateRequest, EmployeeUpdateRequest } from '../../../core/employee/employee-management.models';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';

const USERNAME_PATTERN = /^[A-Za-z0-9._@+-]+$/;
const EMAIL_PATTERN = /^[A-Za-z0-9]+([._+-][A-Za-z0-9]+)*@[A-Za-z0-9]+(-[A-Za-z0-9]+)*([.][A-Za-z0-9]+(-[A-Za-z0-9]+)*)+$/;

@Component({
  selector: 'erm-employee-form', standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule],
  template: `
    <div class="page-content">
      <a class="back-link" routerLink="/manager/employees"><mat-icon>arrow_back</mat-icon>Employee directory</a>
      <header class="form-head"><p class="eyebrow">{{ isCreate ? 'NEW ACCOUNT' : 'EMPLOYEE PROFILE' }}</p><h1 class="page-heading">{{ isCreate ? 'Create employee' : 'Edit employee' }}</h1><p class="page-subtitle">{{ isCreate ? 'Create an employee profile and linked login account.' : 'Update the employment and profile fields supported by the employee API.' }}</p></header>
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading employee…</span></div> }
      @if (!loading()) {
        @if (errorMessage()) { <div class="server-error" role="alert"><mat-icon>error_outline</mat-icon>{{ errorMessage() }}</div> }
        <form [formGroup]="form" (ngSubmit)="save()" novalidate>
          @if (isCreate) {
            <mat-card class="form-card"><mat-card-header><mat-card-title>Login account</mat-card-title><mat-card-subtitle>The account is created with the EMPLOYEE role.</mat-card-subtitle></mat-card-header><mat-card-content class="field-grid">
              <mat-form-field appearance="outline"><mat-label>Username</mat-label><input matInput formControlName="username" autocomplete="off"><mat-hint>3–254 ASCII letters, numbers, and . _ @ + -</mat-hint>@if (invalid('username')) { <mat-error>Enter a valid username with 3–254 allowed ASCII characters.</mat-error> }</mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Email</mat-label><input matInput type="email" formControlName="email" autocomplete="off">@if (invalid('email')) { <mat-error>Enter a valid email address using supported ASCII characters.</mat-error> }</mat-form-field>
              <mat-form-field appearance="outline" class="wide"><mat-label>Temporary password</mat-label><input matInput type="password" formControlName="password" autocomplete="new-password"><mat-hint>Use 12–72 characters. The backend stores only a BCrypt hash.</mat-hint>@if (invalid('password')) { <mat-error>Password must be between 12 and 72 characters.</mat-error> }</mat-form-field>
            </mat-card-content></mat-card>
          }
          <mat-card class="form-card"><mat-card-header><mat-card-title>Employee information</mat-card-title><mat-card-subtitle>Fields are validated by the backend before saving.</mat-card-subtitle></mat-card-header><mat-card-content class="field-grid">
            <mat-form-field appearance="outline"><mat-label>Employee code</mat-label><input matInput formControlName="employeeCode">@if (invalid('employeeCode')) { <mat-error>Employee code is required (maximum 40 characters).</mat-error> }</mat-form-field>
            <mat-form-field appearance="outline"><mat-label>First name</mat-label><input matInput formControlName="firstName" autocomplete="given-name">@if (invalid('firstName')) { <mat-error>First name is required (maximum 100 characters).</mat-error> }</mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Last name</mat-label><input matInput formControlName="lastName" autocomplete="family-name">@if (invalid('lastName')) { <mat-error>Last name is required (maximum 100 characters).</mat-error> }</mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Job title</mat-label><input matInput formControlName="jobTitle"><mat-hint>Optional · up to 120 characters</mat-hint>@if (invalid('jobTitle')) { <mat-error>Use at most 120 characters.</mat-error> }</mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Department</mat-label><input matInput formControlName="department"><mat-hint>Optional · up to 120 characters</mat-hint>@if (invalid('department')) { <mat-error>Use at most 120 characters.</mat-error> }</mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Hire date</mat-label><input matInput type="date" formControlName="hireDate"></mat-form-field>
          </mat-card-content></mat-card>
          <div class="form-actions"><a mat-button routerLink="/manager/employees">Cancel</a><button mat-flat-button color="primary" type="submit" [disabled]="saving() || form.invalid">@if (!saving()) { <mat-icon>save</mat-icon> } @if (saving()) { <mat-spinner diameter="18"></mat-spinner> } @else { <span>{{ isCreate ? 'Create employee' : 'Save changes' }}</span> }</button></div>
        </form>
      }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.form-head{margin-bottom:20px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.form-card{margin-bottom:15px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.form-card mat-card-header{padding:17px 19px 0}.form-card mat-card-title{font-size:14px;font-weight:800;color:#2e425b}.form-card mat-card-subtitle{font-size:11px;color:#8793a4}.field-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 16px;padding:18px 19px 8px!important}.field-grid mat-form-field{width:100%}.wide{grid-column:1/-1}.form-actions{display:flex;justify-content:flex-end;gap:10px;margin:17px 0}.form-actions button{min-width:145px;height:42px;border-radius:8px}.form-actions button mat-icon{margin-right:7px}.server-error{display:flex;gap:8px;align-items:center;padding:12px 14px;margin-bottom:14px;border-radius:8px;color:#a43329;background:#fff0ef;font-size:12px}.loading{min-height:180px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a;font-size:12px}@media(max-width:620px){.field-grid{grid-template-columns:1fr;padding:15px 12px 4px!important}.wide{grid-column:auto}.form-card mat-card-header{padding:14px 12px 0}.form-actions{position:sticky;bottom:0;padding:12px;background:#f4f7fb}.form-actions button{flex:1}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(EmployeeManagementService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly isCreate = this.route.snapshot.data['mode'] === 'create';
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  private readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(254), Validators.pattern(USERNAME_PATTERN)]],
    email: ['', [Validators.required, Validators.maxLength(254), Validators.pattern(EMAIL_PATTERN)]],
    password: ['', [Validators.required, Validators.pattern(/\S/), Validators.minLength(12), Validators.maxLength(72)]],
    employeeCode: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(40)]],
    firstName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    jobTitle: ['', Validators.maxLength(120)],
    department: ['', Validators.maxLength(120)],
    hireDate: [''],
  });

  ngOnInit(): void {
    if (this.isCreate) return;
    this.form.controls.username.clearValidators(); this.form.controls.username.updateValueAndValidity();
    this.form.controls.email.clearValidators(); this.form.controls.email.updateValueAndValidity();
    this.form.controls.password.clearValidators(); this.form.controls.password.updateValueAndValidity();
    this.loading.set(true);
    this.service.getById(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: employee => {
        this.form.patchValue({ employeeCode: employee.employeeCode, firstName: employee.firstName, lastName: employee.lastName,
          jobTitle: employee.jobTitle ?? '', department: employee.department ?? '', hireDate: employee.hireDate ?? '' });
        this.loading.set(false);
      },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'Employee details could not be loaded.')); this.loading.set(false); },
    });
  }

  invalid(field: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || control.dirty);
  }

  save(): void {
    if (this.form.invalid || this.saving()) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.errorMessage.set('');
    const value = this.form.getRawValue();
    if (this.isCreate) {
      const request: EmployeeCreateRequest = { username: value.username, email: value.email, password: value.password,
        employeeCode: value.employeeCode, firstName: value.firstName, lastName: value.lastName,
        jobTitle: value.jobTitle.trim() || null, department: value.department.trim() || null, hireDate: value.hireDate || null };
      this.service.create(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => { this.saving.set(false); this.notifications.success('Employee and login account created.'); void this.router.navigate(['/manager/employees']); },
        error: error => this.fail(error, 'Employee could not be created. Check for duplicate username or email.'),
      });
      return;
    }
    const request: EmployeeUpdateRequest = { employeeCode: value.employeeCode, firstName: value.firstName, lastName: value.lastName,
      jobTitle: value.jobTitle.trim() || null, department: value.department.trim() || null, hireDate: value.hireDate || null };
    this.service.update(this.id, request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.saving.set(false); this.notifications.success('Employee profile updated.'); void this.router.navigate(['/manager/employees', this.id]); },
      error: error => this.fail(error, 'Employee changes could not be saved.'),
    });
  }

  private fail(error: unknown, fallback: string): void {
    const message = apiErrorMessage(error, fallback);
    this.errorMessage.set(message); this.notifications.error(message); this.saving.set(false);
  }
}
