import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TaskManagementService } from '../../../core/tasks/task-management.service';
import { TaskOptionsService } from '../../../core/tasks/task-options.service';
import { EligibleAssignee, TaskRecord } from '../../../core/tasks/task.models';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';

function localToday(): string { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; }

@Component({
  selector: 'erm-task-assignment', standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatProgressSpinnerModule, MatSelectModule],
  template: `
    <div class="page-content"><a class="back-link" [routerLink]="['/manager/tasks', id]"><mat-icon>arrow_back</mat-icon>Task details</a><header class="form-head"><p class="eyebrow">WORK DELIVERY</p><h1 class="page-heading">{{ task()?.assigneeId ? 'Reassign task' : 'Assign task' }}</h1><p class="page-subtitle">Choose an employee with an active allocation covering the task's relevant date.</p></header>
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading task and eligible employees…</span></div> }
      @if (errorMessage()) { <div class="server-error" role="alert"><mat-icon>error_outline</mat-icon>{{ errorMessage() }}<button mat-button (click)="load()">Retry</button></div> }
      @if (!loading() && !errorMessage() && task(); as item) { @if (isOpen(item)) {
        <mat-card class="form-card"><mat-card-header><mat-card-title>{{ item.title }}</mat-card-title><mat-card-subtitle>{{ item.projectName }} · {{ item.projectCode }} · eligibility date {{ item.dueDate || today }}</mat-card-subtitle></mat-card-header><mat-card-content>
          <div class="current-assignee"><span>Current assignee</span><b>{{ item.assigneeName || 'Unassigned' }}</b>@if (item.assigneeEmployeeCode) { <small>{{ item.assigneeEmployeeCode }}</small> }</div>
          @if (eligibilityLoading()) { <div class="loading-options"><mat-spinner diameter="22"></mat-spinner><span>Checking active allocations…</span></div> }
          @if (eligibilityError()) { <div class="server-error" role="alert">{{ eligibilityError() }}<button mat-button (click)="loadEligible()">Retry check</button></div> }
          @if (!eligibilityLoading() && !eligibilityError()) { <form [formGroup]="form" (ngSubmit)="save()"><mat-form-field appearance="outline"><mat-label>Eligible employee</mat-label><mat-select formControlName="assigneeId"><mat-option [value]="0" disabled>Select an employee</mat-option>@for (employee of employees(); track employee.id) { <mat-option [value]="employee.id">{{ employee.firstName }} {{ employee.lastName }} · {{ employee.employeeCode }}</mat-option> }</mat-select>@if (form.controls.assigneeId.invalid && form.controls.assigneeId.touched) { <mat-error>Select an eligible employee.</mat-error> }</mat-form-field>
            @if (employees().length === 0) { <p class="no-options">No active allocation covering this task date was found. The backend validates again when assignment is submitted.</p> }
            @if (saveError()) { <div class="server-error" role="alert">{{ saveError() }}</div> }
            <div class="form-actions"><a mat-button [routerLink]="['/manager/tasks', item.id]">Cancel</a><button mat-flat-button color="primary" type="submit" [disabled]="saving() || form.invalid || employees().length === 0">@if (saving()) { <mat-spinner diameter="18"></mat-spinner> } @else { <mat-icon>person_add</mat-icon> }<span>{{ item.assigneeId ? 'Reassign task' : 'Assign task' }}</span></button></div>
          </form>}
        </mat-card-content></mat-card>
      } @else { <div class="server-error" role="status">Completed or cancelled tasks cannot be assigned.</div> } }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.form-head{margin-bottom:20px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.form-card{max-width:700px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.form-card mat-card-header{padding:18px 20px 0}.form-card mat-card-title{font-size:14px;font-weight:800;color:#2e425b}.form-card mat-card-subtitle{font-size:11px;color:#8793a4;white-space:normal}.form-card mat-card-content{padding:18px 20px 20px}.current-assignee{display:grid;grid-template-columns:1fr auto;gap:5px 10px;margin-bottom:16px;padding:12px;border-radius:8px;background:#f5f7fa}.current-assignee span{color:#8591a2;font-size:10px}.current-assignee b{grid-column:1;color:#34465e;font-size:12px}.current-assignee small{grid-column:2;grid-row:2;color:#8793a4;font-size:10px}.form-card mat-form-field{width:100%}.loading{min-height:160px;display:flex;align-items:center;justify-content:center;gap:11px;color:#77859a}.loading-options{display:flex;align-items:center;gap:9px;margin:14px 0;color:#77859a;font-size:11px}.no-options{padding:10px;border-radius:8px;background:#fff7e5;color:#82651f;font-size:11px;line-height:1.5}.server-error{display:flex;align-items:center;gap:8px;max-width:700px;padding:12px 14px;margin-bottom:14px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.server-error button{margin-left:auto}.form-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:10px}.form-actions button{min-width:165px;height:42px;border-radius:8px}.form-actions button mat-icon{margin-right:6px}@media(max-width:620px){.form-card mat-card-content{padding:14px 12px}.form-actions{position:sticky;bottom:0;padding:12px;background:#f4f7fb}.form-actions button{flex:1}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskAssignmentComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(TaskManagementService);
  private readonly options = inject(TaskOptionsService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly today = localToday();
  readonly task = signal<TaskRecord | null>(null);
  readonly employees = signal<EligibleAssignee[]>([]);
  readonly loading = signal(true);
  readonly eligibilityLoading = signal(false);
  readonly eligibilityError = signal('');
  readonly saveError = signal('');
  readonly errorMessage = signal('');
  readonly saving = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({ assigneeId: [0, [Validators.required, Validators.min(1)]] });
  ngOnInit(): void { this.load(); }
  isOpen(task: TaskRecord): boolean { return task.status !== 'COMPLETED' && task.status !== 'CANCELLED'; }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.getManagerTask(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: task => { this.task.set(task); this.loading.set(false); this.loadEligible(); },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'Task details could not be loaded.')); this.loading.set(false); },
    });
  }
  loadEligible(): void {
    const task = this.task(); if (!task || !this.isOpen(task)) return;
    this.eligibilityLoading.set(true); this.eligibilityError.set('');
    this.options.eligibleAssignees(task.projectId, task.dueDate || this.today).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: employees => { this.employees.set(employees); this.eligibilityLoading.set(false); this.form.controls.assigneeId.setValue(task.assigneeId && employees.some(e => e.id === task.assigneeId) ? task.assigneeId : 0); },
      error: error => { this.eligibilityError.set(apiErrorMessage(error, 'Eligible employees could not be loaded.')); this.eligibilityLoading.set(false); },
    });
  }
  save(): void {
    if (this.form.invalid || this.saving() || !this.task()) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.saveError.set('');
    this.service.assign(this.id, { assigneeId: this.form.controls.assigneeId.value }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.saving.set(false); this.notifications.success('Task assignment updated.'); void this.router.navigate(['/manager/tasks', this.id]); },
      error: error => { const message = apiErrorMessage(error, 'Assignment failed. Check for an active allocation covering the task date.'); this.saveError.set(message); this.notifications.error(message); this.saving.set(false); },
    });
  }
}
