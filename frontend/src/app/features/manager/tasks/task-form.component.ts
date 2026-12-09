import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, debounceTime, of, startWith, switchMap, takeUntil } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { TaskManagementService } from '../../../core/tasks/task-management.service';
import { TaskOptionsService } from '../../../core/tasks/task-options.service';
import { EligibleAssignee, TaskCreateRequest, TaskRecord, TaskUpdateRequest } from '../../../core/tasks/task.models';
import { ProjectSummary } from '../../../core/projects/project.models';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';

function localToday(): string { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; }

@Component({
  selector: 'erm-task-form', standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  template: `
    <div class="page-content"><a class="back-link" [routerLink]="isCreate ? '/manager/tasks' : ['/manager/tasks', id]"><mat-icon>arrow_back</mat-icon>{{ isCreate ? 'Tasks' : 'Task details' }}</a>
      <header class="form-head"><p class="eyebrow">WORK DELIVERY</p><h1 class="page-heading">{{ isCreate ? 'Create task' : 'Edit task' }}</h1><p class="page-subtitle">{{ isCreate ? 'Create work under a project and optionally assign an eligible employee.' : 'Edit task details. Current status and progress remain unchanged.' }}</p></header>
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading task options…</span></div> }
      @if (!loading()) {
        @if (errorMessage()) { <div class="server-error" role="alert"><mat-icon>error_outline</mat-icon>{{ errorMessage() }}</div> }
        @if (editable()) { <form [formGroup]="form" (ngSubmit)="save()" novalidate><mat-card class="form-card"><mat-card-header><mat-card-title>Task details</mat-card-title><mat-card-subtitle>Due dates must fall within the selected project's date range.</mat-card-subtitle></mat-card-header><mat-card-content class="fields">
          <mat-form-field appearance="outline"><mat-label>Project</mat-label><mat-select formControlName="projectId"><mat-option [value]="0" disabled>Select a project</mat-option>@for (project of projects(); track project.id) { <mat-option [value]="project.id">{{ project.name }} · {{ project.code }} · {{ project.status }}</mat-option> }</mat-select>@if (form.controls.projectId.invalid && form.controls.projectId.touched) { <mat-error>Select a project.</mat-error> }</mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Task title</mat-label><input matInput formControlName="title" maxlength="180" placeholder="Describe the task"><mat-hint>Required · up to 180 characters</mat-hint>@if (form.controls.title.invalid && form.controls.title.touched) { <mat-error>Enter a nonblank title up to 180 characters.</mat-error> }</mat-form-field>
          <mat-form-field appearance="outline" class="wide"><mat-label>Description</mat-label><textarea matInput formControlName="description" rows="4" placeholder="Optional task details"></textarea></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Due date</mat-label><input matInput type="date" formControlName="dueDate">@if (form.hasError('dueOutsideProject')) { <mat-error>Due date must fall within the selected project's dates.</mat-error> }</mat-form-field>
          @if (isCreate) { <mat-form-field appearance="outline"><mat-label>Assignee (optional)</mat-label><mat-select formControlName="assigneeId"><mat-option [value]="null">Leave unassigned</mat-option>@for (employee of eligibleAssignees(); track employee.id) { <mat-option [value]="employee.id">{{ employee.firstName }} {{ employee.lastName }} · {{ employee.employeeCode }}</mat-option> }</mat-select><mat-hint>Only employees with an active project allocation on the due date are listed. Without a due date, eligibility is checked for today.</mat-hint></mat-form-field>
            @if (eligibilityLoading()) { <div class="eligibility"><mat-spinner diameter="18"></mat-spinner>Checking active project allocations…</div> }
            @if (eligibilityError()) { <div class="eligibility-warning" role="status">{{ eligibilityError() }} You can leave this task unassigned; the backend validates any assignment.</div> }
            @if (form.controls.projectId.value && !eligibilityLoading() && !eligibilityError() && eligibleAssignees().length === 0) { <div class="eligibility-warning">No employees with an active allocation covering this task date were returned. The task can be created unassigned.</div> }
          }
        </mat-card-content></mat-card><div class="form-actions"><a mat-button [routerLink]="isCreate ? '/manager/tasks' : ['/manager/tasks', id]">Cancel</a><button mat-flat-button color="primary" type="submit" [disabled]="saving() || form.invalid">@if (saving()) { <mat-spinner diameter="18"></mat-spinner> } @else { <mat-icon>save</mat-icon> }<span>{{ isCreate ? 'Create task' : 'Save changes' }}</span></button></div></form> }
      }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.form-head{margin-bottom:20px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.form-card{max-width:900px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.form-card mat-card-header{padding:18px 20px 0}.form-card mat-card-title{font-size:14px;font-weight:800;color:#2e425b}.form-card mat-card-subtitle{font-size:11px;color:#8793a4;white-space:normal}.fields{display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;padding:20px!important}.fields mat-form-field{width:100%}.wide{grid-column:1/-1}.eligibility{display:flex;align-items:center;gap:8px;color:#758399;font-size:11px}.eligibility-warning{padding:10px;border-radius:8px;background:#fff7e5;color:#82651f;font-size:11px;line-height:1.5}.form-actions{max-width:900px;display:flex;justify-content:flex-end;gap:10px;margin:17px 0}.form-actions button{min-width:150px;height:42px;border-radius:8px}.form-actions button mat-icon{margin-right:6px}.server-error{display:flex;align-items:center;gap:8px;max-width:900px;padding:12px 14px;margin-bottom:14px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.loading{min-height:180px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a}@media(max-width:620px){.fields{grid-template-columns:1fr;padding:15px 12px!important}.wide{grid-column:auto}.form-actions{position:sticky;bottom:0;padding:12px;background:#f4f7fb}.form-actions button{flex:1}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(TaskManagementService);
  private readonly optionsService = inject(TaskOptionsService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly isCreate = this.route.snapshot.data['mode'] === 'create';
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly projects = signal<ProjectSummary[]>([]);
  readonly eligibleAssignees = signal<EligibleAssignee[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly editable = signal(false);
  readonly eligibilityLoading = signal(false);
  readonly eligibilityError = signal('');
  readonly errorMessage = signal('');
  readonly form = this.fb.nonNullable.group({
    projectId: [0, Validators.min(1)], title: ['', [Validators.required, Validators.maxLength(180), Validators.pattern(/\S/)]],
    description: [''], dueDate: [''], assigneeId: this.fb.control<number | null>(null),
  }, { validators: (group: AbstractControl): ValidationErrors | null => {
    const project = this.projects().find(item => item.id === Number(group.get('projectId')?.value));
    const due = group.get('dueDate')?.value as string;
    if (!project || !due) return null;
    if (due < project.startDate || (project.endDate && due > project.endDate)) return { dueOutsideProject: true };
    return null;
  } });

  ngOnInit(): void {
    this.optionsService.projects().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: projects => {
        this.projects.set(projects); this.form.updateValueAndValidity();
        if (this.isCreate) { this.loading.set(false); this.editable.set(true); this.watchEligibility(); return; }
        this.service.getManagerTask(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: task => this.prepareEdit(task),
          error: error => { this.errorMessage.set(apiErrorMessage(error, 'Task details could not be loaded.')); this.loading.set(false); },
        });
      },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'Project options could not be loaded.')); this.loading.set(false); },
    });
  }

  private prepareEdit(task: TaskRecord): void {
    if (!this.isOpen(task.status)) { this.errorMessage.set('Completed or cancelled tasks cannot be edited.'); this.loading.set(false); return; }
    this.form.patchValue({ projectId: task.projectId, title: task.title, description: task.description ?? '', dueDate: task.dueDate ?? '', assigneeId: null });
    this.form.controls.assigneeId.disable();
    this.form.updateValueAndValidity(); this.loading.set(false); this.editable.set(true);
  }
  private watchEligibility(): void {
    this.form.controls.projectId.valueChanges.pipe(startWith(this.form.controls.projectId.value), debounceTime(150), switchMap(projectId => {
      const id = Number(projectId);
      if (!id) { this.eligibleAssignees.set([]); this.eligibilityLoading.set(false); return EMPTY; }
      return this.form.controls.dueDate.valueChanges.pipe(startWith(this.form.controls.dueDate.value), debounceTime(150), switchMap(date => {
        this.eligibilityLoading.set(true); this.eligibilityError.set('');
        return this.optionsService.eligibleAssignees(id, date || localToday()).pipe(catchError(error => {
          this.eligibilityError.set(apiErrorMessage(error, 'Employee eligibility could not be checked.')); return of([] as EligibleAssignee[]);
        }));
      }));
    }), takeUntilDestroyed(this.destroyRef)).subscribe(employees => {
      this.eligibleAssignees.set(employees); this.eligibilityLoading.set(false);
      const selected = this.form.controls.assigneeId.value;
      if (selected !== null && !employees.some(employee => employee.id === selected)) this.form.controls.assigneeId.setValue(null);
    });
  }
  private isOpen(status: TaskRecord['status']): boolean { return status !== 'COMPLETED' && status !== 'CANCELLED'; }

  save(): void {
    if (this.form.invalid || this.saving()) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue(); this.saving.set(true); this.errorMessage.set('');
    if (this.isCreate) {
      const request: TaskCreateRequest = { projectId: Number(value.projectId), title: value.title.trim(), description: value.description.trim() || null, dueDate: value.dueDate || null, assigneeId: value.assigneeId };
      this.service.create(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => { this.saving.set(false); this.notifications.success('Task created.'); void this.router.navigate(['/manager/tasks']); },
        error: error => this.fail(error, 'Task could not be created. Check project dates and any selected employee allocation.'),
      });
      return;
    }
    const request: TaskUpdateRequest = { projectId: Number(value.projectId), title: value.title.trim(), description: value.description.trim() || null, dueDate: value.dueDate || null };
    this.service.update(this.id, request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.saving.set(false); this.notifications.success('Task details updated.'); void this.router.navigate(['/manager/tasks', this.id]); },
      error: error => this.fail(error, 'Task could not be updated. Status and progress are preserved; check project dates and allocation coverage.'),
    });
  }
  private fail(error: unknown, fallback: string): void { const message = apiErrorMessage(error, fallback); this.errorMessage.set(message); this.notifications.error(message); this.saving.set(false); }
}
