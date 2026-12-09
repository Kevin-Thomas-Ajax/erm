import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { AllocationManagementService } from '../../../core/allocations/allocation-management.service';
import { AllocationOptionsService } from '../../../core/allocations/allocation-options.service';
import { AllocationRequest } from '../../../core/allocations/allocation.models';
import { EmployeeRecord } from '../../../core/employee/employee-management.models';
import { ProjectSummary } from '../../../core/projects/project.models';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';

function validDateRange(control: AbstractControl): ValidationErrors | null {
  const start = control.get('startDate')?.value as string;
  const end = control.get('endDate')?.value as string;
  return start && end && end < start ? { dateRange: true } : null;
}

@Component({
  selector: 'erm-allocation-form', standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  template: `
    <div class="page-content"><a class="back-link" [routerLink]="isCreate ? '/manager/allocations' : ['/manager/allocations', id]"><mat-icon>arrow_back</mat-icon>{{ isCreate ? 'Allocations' : 'Allocation details' }}</a>
      <header class="form-head"><p class="eyebrow">RESOURCE PLANNING</p><h1 class="page-heading">{{ isCreate ? 'Create allocation' : 'Edit allocation' }}</h1><p class="page-subtitle">{{ isCreate ? 'Assign an employee to a planned or active project.' : 'Update this active allocation. The backend rechecks employee capacity.' }}</p></header>
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading allocation choices…</span></div> }
      @if (!loading()) {
        @if (errorMessage()) { <div class="server-error" role="alert"><mat-icon>error_outline</mat-icon>{{ errorMessage() }}</div> }
        @if (editable()) {
          <form [formGroup]="form" (ngSubmit)="save()" novalidate><mat-card class="form-card"><mat-card-header><mat-card-title>Assignment details</mat-card-title><mat-card-subtitle>Active utilization cannot exceed 100% on any overlapping day. The server checks conflicts when saving.</mat-card-subtitle></mat-card-header><mat-card-content class="fields">
            <mat-form-field appearance="outline"><mat-label>Employee</mat-label><mat-select formControlName="employeeId"><mat-option [value]="0" disabled>Select an employee</mat-option>@for (employee of employees(); track employee.id) { <mat-option [value]="employee.id">{{ employee.firstName }} {{ employee.lastName }} · {{ employee.employeeCode }}</mat-option> }</mat-select>@if (form.controls.employeeId.invalid && form.controls.employeeId.touched) { <mat-error>Select an employee.</mat-error> }</mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Eligible project</mat-label><mat-select formControlName="projectId"><mat-option [value]="0" disabled>Select a project</mat-option>@for (project of projects(); track project.id) { <mat-option [value]="project.id">{{ project.name }} · {{ project.code }} · {{ project.status }}</mat-option> }</mat-select>@if (form.controls.projectId.invalid && form.controls.projectId.touched) { <mat-error>Select a project.</mat-error> }</mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Allocation percentage</mat-label><input matInput type="number" formControlName="allocationPercentage" min="0.01" max="100" step="0.01" placeholder="e.g. 50"><mat-hint>Greater than 0% and at most 100%, up to 2 decimal places</mat-hint>@if (form.controls.allocationPercentage.invalid && form.controls.allocationPercentage.touched) { <mat-error>Enter a percentage above 0 and at most 100 with no more than 2 decimal places.</mat-error> }</mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Start date</mat-label><input matInput type="date" formControlName="startDate">@if (form.controls.startDate.invalid && form.controls.startDate.touched) { <mat-error>Start date is required.</mat-error> }</mat-form-field>
            <mat-form-field appearance="outline"><mat-label>End date</mat-label><input matInput type="date" formControlName="endDate">@if (form.hasError('dateRange') && form.controls.endDate.touched) { <mat-error>End date must be on or after start date.</mat-error> }</mat-form-field>
            @if (projects().length === 0) { <p class="empty-options">No PLANNED or ACTIVE projects are available. Create or activate a project before assigning resources.</p> }
            @if (employees().length === 0) { <p class="empty-options">No employees are available for allocation.</p> }
          </mat-card-content></mat-card><div class="form-actions"><a mat-button [routerLink]="isCreate ? '/manager/allocations' : ['/manager/allocations', id]">Cancel</a><button mat-flat-button color="primary" type="submit" [disabled]="saving() || form.invalid || projects().length === 0 || employees().length === 0">@if (saving()) { <mat-spinner diameter="18"></mat-spinner> } @else { <mat-icon>save</mat-icon> }<span>{{ isCreate ? 'Create allocation' : 'Save changes' }}</span></button></div></form>
        }
      }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.form-head{margin-bottom:20px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.form-card{max-width:900px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.form-card mat-card-header{padding:18px 20px 0}.form-card mat-card-title{font-size:14px;font-weight:800;color:#2e425b}.form-card mat-card-subtitle{font-size:11px;color:#8793a4;white-space:normal}.fields{display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;padding:20px!important}.fields mat-form-field{width:100%}.empty-options{grid-column:1/-1;margin:0;padding:11px;border-radius:8px;background:#fff7e5;color:#83651c;font-size:11px}.form-actions{max-width:900px;display:flex;justify-content:flex-end;gap:10px;margin:17px 0}.form-actions button{min-width:160px;height:42px;border-radius:8px}.form-actions button mat-icon{margin-right:6px}.server-error{display:flex;align-items:center;gap:8px;max-width:900px;padding:12px 14px;margin-bottom:14px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.loading{min-height:180px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a}@media(max-width:620px){.fields{grid-template-columns:1fr;padding:15px 12px!important}.empty-options{grid-column:auto}.form-actions{position:sticky;bottom:0;padding:12px;background:#f4f7fb}.form-actions button{flex:1}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AllocationFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(AllocationManagementService);
  private readonly optionsService = inject(AllocationOptionsService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly isCreate = this.route.snapshot.data['mode'] === 'create';
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly editable = signal(false);
  readonly errorMessage = signal('');
  readonly employees = signal<EmployeeRecord[]>([]);
  readonly projects = signal<ProjectSummary[]>([]);
  readonly form = this.fb.nonNullable.group({
    employeeId: [0, [Validators.required, Validators.min(1)]],
    projectId: [0, [Validators.required, Validators.min(1)]],
    allocationPercentage: [0, [Validators.required, Validators.min(0.01), Validators.max(100), Validators.pattern(/^\d+(\.\d{1,2})?$/)]],
    startDate: ['', Validators.required],
    endDate: [''],
  }, { validators: validDateRange });

  ngOnInit(): void {
    const choices = forkJoin({ employees: this.optionsService.employees(), projects: this.optionsService.projects(true) });
    if (this.isCreate) {
      choices.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: result => { this.employees.set(result.employees); this.projects.set(result.projects); this.loading.set(false); this.editable.set(true); },
        error: error => { this.errorMessage.set(apiErrorMessage(error, 'Employee and project options could not be loaded.')); this.loading.set(false); },
      });
      return;
    }
    forkJoin({ allocation: this.service.getById(this.id), choices }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ allocation, choices: result }) => {
        this.employees.set(result.employees); this.projects.set(result.projects);
        if (allocation.status !== 'ACTIVE') { this.errorMessage.set('Only active allocations can be edited. Historical allocations are read-only.'); this.loading.set(false); return; }
        this.form.patchValue({ employeeId: allocation.employeeId, projectId: allocation.projectId, allocationPercentage: allocation.allocationPercentage, startDate: allocation.startDate, endDate: allocation.endDate ?? '' });
        this.editable.set(true); this.loading.set(false);
      },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'Allocation or selector data could not be loaded.')); this.loading.set(false); },
    });
  }

  save(): void {
    if (this.form.invalid || this.saving()) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue();
    const request: AllocationRequest = { employeeId: Number(value.employeeId), projectId: Number(value.projectId), allocationPercentage: Number(value.allocationPercentage), startDate: value.startDate, endDate: value.endDate || null };
    this.saving.set(true); this.errorMessage.set('');
    const operation = this.isCreate ? this.service.create(request) : this.service.update(this.id, request);
    operation.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: allocation => { this.saving.set(false); this.notifications.success(this.isCreate ? 'Employee allocated to project.' : 'Allocation updated.'); void this.router.navigate(this.isCreate ? ['/manager/allocations'] : ['/manager/allocations', allocation.id]); },
      error: error => { const message = apiErrorMessage(error, 'Allocation could not be saved.'); this.errorMessage.set(message); this.notifications.error(message); this.saving.set(false); },
    });
  }
}
