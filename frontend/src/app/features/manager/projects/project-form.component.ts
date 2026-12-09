import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ProjectManagementService } from '../../../core/projects/project-management.service';
import { ProjectStatus, ProjectCreateRequest, ProjectUpdateRequest } from '../../../core/projects/project.models';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';

function validDateRange(control: AbstractControl): ValidationErrors | null {
  const start = control.get('startDate')?.value as string | null;
  const end = control.get('endDate')?.value as string | null;
  return start && end && end < start ? { dateRange: true } : null;
}

const TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  PLANNED: ['PLANNED', 'ACTIVE', 'ON_HOLD', 'CANCELLED'],
  ACTIVE: ['ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'],
  ON_HOLD: ['ON_HOLD', 'ACTIVE', 'CANCELLED'],
  COMPLETED: ['COMPLETED'],
  CANCELLED: ['CANCELLED'],
};

@Component({
  selector: 'erm-project-form', standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  template: `
    <div class="page-content"><a class="back-link" routerLink="/manager/projects"><mat-icon>arrow_back</mat-icon>Projects</a>
      <header class="form-head"><p class="eyebrow">PROJECT PORTFOLIO</p><h1 class="page-heading">{{ isCreate ? 'Create project' : 'Edit project' }}</h1><p class="page-subtitle">{{ isCreate ? 'Define the project identity and planned timeline.' : 'Update project details and its allowed lifecycle status.' }}</p></header>
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading project…</span></div> }
      @if (!loading()) {
        @if (errorMessage()) { <div class="server-error" role="alert"><mat-icon>error_outline</mat-icon>{{ errorMessage() }}</div> }
        <form [formGroup]="form" (ngSubmit)="save()" novalidate><mat-card class="form-card"><mat-card-header><mat-card-title>Project details</mat-card-title><mat-card-subtitle>Project codes are unique. The end date may be left open.</mat-card-subtitle></mat-card-header><mat-card-content class="fields">
          <mat-form-field appearance="outline"><mat-label>Project code</mat-label><input matInput formControlName="code" maxlength="40" placeholder="e.g. PRJ-204"><mat-hint>Required · up to 40 characters</mat-hint>@if (form.controls.code.invalid && form.controls.code.touched) { <mat-error>Enter a project code (up to 40 characters).</mat-error> }</mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Project name</mat-label><input matInput formControlName="name" maxlength="180" placeholder="Project name"><mat-hint>Required · up to 180 characters</mat-hint>@if (form.controls.name.invalid && form.controls.name.touched) { <mat-error>Enter a project name (up to 180 characters).</mat-error> }</mat-form-field>
          <mat-form-field appearance="outline" class="wide"><mat-label>Description</mat-label><textarea matInput formControlName="description" rows="4" placeholder="Optional project overview"></textarea></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Start date</mat-label><input matInput type="date" formControlName="startDate">@if (form.controls.startDate.invalid && form.controls.startDate.touched) { <mat-error>Start date is required.</mat-error> }</mat-form-field>
          <mat-form-field appearance="outline"><mat-label>End date</mat-label><input matInput type="date" formControlName="endDate">@if (form.hasError('dateRange') && form.controls.endDate.touched) { <mat-error>End date must be on or after the start date.</mat-error> }</mat-form-field>
          @if (!isCreate) { <mat-form-field appearance="outline"><mat-label>Status</mat-label><mat-select formControlName="status">@for (status of allowedStatuses(); track status) { <mat-option [value]="status">{{ statusLabel(status) }}</mat-option> }</mat-select><mat-hint>Only valid transitions from the current status are available.</mat-hint></mat-form-field> }
        </mat-card-content></mat-card><div class="form-actions"><a mat-button [routerLink]="isCreate ? '/manager/projects' : ['/manager/projects', id]">Cancel</a><button mat-flat-button color="primary" type="submit" [disabled]="saving() || form.invalid">@if (saving()) { <mat-spinner diameter="18"></mat-spinner> } @else { <mat-icon>save</mat-icon> }<span>{{ isCreate ? 'Create project' : 'Save changes' }}</span></button></div></form>
      }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.form-head{margin-bottom:20px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.form-card{max-width:900px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.form-card mat-card-header{padding:18px 20px 0}.form-card mat-card-title{font-size:14px;font-weight:800;color:#2e425b}.form-card mat-card-subtitle{font-size:11px;color:#8793a4}.fields{display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;padding:20px!important}.fields mat-form-field{width:100%}.wide{grid-column:1/-1}.form-actions{max-width:900px;display:flex;justify-content:flex-end;gap:10px;margin:17px 0}.form-actions button{min-width:155px;height:42px;border-radius:8px}.form-actions button mat-icon{margin-right:6px}.server-error{display:flex;align-items:center;gap:8px;max-width:900px;padding:12px 14px;margin-bottom:14px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.loading{min-height:180px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a}@media(max-width:620px){.fields{grid-template-columns:1fr;padding:15px 12px!important}.wide{grid-column:auto}.form-actions{position:sticky;bottom:0;padding:12px;background:#f4f7fb}.form-actions button{flex:1}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ProjectManagementService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly isCreate = this.route.snapshot.data['mode'] === 'create';
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  private currentStatus: ProjectStatus = 'PLANNED';
  readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(40)]],
    name: ['', [Validators.required, Validators.maxLength(180)]],
    description: [''],
    startDate: ['', Validators.required],
    endDate: [''],
    status: ['PLANNED' as ProjectStatus, Validators.required],
  }, { validators: validDateRange });

  ngOnInit(): void {
    if (this.isCreate) return;
    this.loading.set(true);
    this.service.getById(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: project => {
        this.currentStatus = project.status;
        this.form.patchValue({ code: project.code, name: project.name, description: project.description ?? '', startDate: project.startDate, endDate: project.endDate ?? '', status: project.status });
        this.loading.set(false);
      },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'Project details could not be loaded.')); this.loading.set(false); },
    });
  }

  allowedStatuses(): ProjectStatus[] { return TRANSITIONS[this.currentStatus]; }
  statusLabel(status: ProjectStatus): string { return status === 'ON_HOLD' ? 'On hold' : status.charAt(0) + status.slice(1).toLowerCase(); }

  save(): void {
    if (this.form.invalid || this.saving()) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue();
    this.saving.set(true); this.errorMessage.set('');
    if (this.isCreate) {
      const request: ProjectCreateRequest = { code: value.code.trim(), name: value.name.trim(), description: value.description.trim() || null, startDate: value.startDate, endDate: value.endDate || null };
      this.service.create(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: project => { this.saving.set(false); this.notifications.success('Project created in planned status.'); void this.router.navigate(['/manager/projects', project.id]); },
        error: error => this.fail(error, 'Project could not be created. Check that its code is unique.'),
      });
      return;
    }
    const request: ProjectUpdateRequest = { code: value.code.trim(), name: value.name.trim(), description: value.description.trim() || null, startDate: value.startDate, endDate: value.endDate || null, status: value.status };
    this.service.update(this.id, request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.saving.set(false); this.notifications.success('Project changes saved.'); void this.router.navigate(['/manager/projects', this.id]); },
      error: error => this.fail(error, 'Project changes could not be saved.'),
    });
  }

  private fail(error: unknown, fallback: string): void { const message = apiErrorMessage(error, fallback); this.errorMessage.set(message); this.notifications.error(message); this.saving.set(false); }
}
