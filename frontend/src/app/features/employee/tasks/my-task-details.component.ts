import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { TaskManagementService } from '../../../core/tasks/task-management.service';
import { TaskRecord, TaskStatus } from '../../../core/tasks/task.models';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';

const TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  TODO: ['IN_PROGRESS'],
  IN_PROGRESS: ['IN_PROGRESS', 'BLOCKED', 'COMPLETED'],
  BLOCKED: ['BLOCKED', 'IN_PROGRESS', 'COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

@Component({
  selector: 'erm-my-task-details', standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  template: `
    <div class="page-content"><a class="back-link" routerLink="/employee/tasks"><mat-icon>arrow_back</mat-icon>My tasks</a>
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading task…</span></div> }
      @if (errorMessage()) { <div class="server-error" role="alert"><mat-icon>error_outline</mat-icon><span>{{ errorMessage() }}</span><button mat-button (click)="load()">Retry</button></div> }
      @if (!loading() && !errorMessage() && task(); as item) {
        <header class="page-head"><div><p class="eyebrow">MY WORK · TASK #{{ item.id }}</p><h1 class="page-heading">{{ item.title }}</h1><p class="page-subtitle">{{ item.projectName }} · {{ item.projectCode }}</p></div><span class="status-chip" [class]="'status-' + item.status.toLowerCase()"><i></i>{{ statusLabel(item.status) }}</span></header>
        <mat-card class="detail-card"><mat-card-content class="grid"><div><span>PROJECT</span><b>{{ item.projectName }}</b><small>{{ item.projectCode }} · #{{ item.projectId }}</small></div><div><span>STATUS</span><b>{{ statusLabel(item.status) }}</b></div><div><span>PROGRESS</span><b class="progress-value">{{ item.progressPercent }}%</b><div class="progress-track"><i [style.width.%]="item.progressPercent"></i></div></div><div><span>DUE DATE</span><b>{{ item.dueDate ? (item.dueDate | date:'longDate') : 'No due date' }}</b></div><div class="description"><span>DESCRIPTION</span><p>{{ item.description || 'No description provided.' }}</p></div></mat-card-content></mat-card>
        @if (isEditable(item.status)) { <section class="progress-section"><div class="section-head"><div><h2>Update progress</h2><p>Choose a permitted status and enter your current completion percentage.</p></div></div>@if (progressError()) { <div class="server-error" role="alert">{{ progressError() }}</div> }<form [formGroup]="form" (ngSubmit)="save()" novalidate><mat-card class="form-card"><mat-card-content class="fields"><mat-form-field appearance="outline"><mat-label>Task status</mat-label><mat-select formControlName="status">@for (status of allowedStatuses(); track status) { <mat-option [value]="status">{{ statusLabel(status) }}</mat-option> }</mat-select></mat-form-field><mat-form-field appearance="outline"><mat-label>Progress percentage</mat-label><input matInput type="number" formControlName="progressPercent" min="0" max="100" step="1"><mat-hint>Whole number from 0 to 100</mat-hint>@if (form.controls.progressPercent.invalid && form.controls.progressPercent.touched) { <mat-error>Enter a whole number from 0 to 100.</mat-error> }</mat-form-field>@if (form.hasError('completionProgress')) { <p class="validation-error">Set progress to 100% before completing this task.</p> }@if (form.hasError('invalidTransition')) { <p class="validation-error">Choose a status allowed from the current task status.</p> }</mat-card-content></mat-card><div class="form-actions"><button mat-flat-button color="primary" type="submit" [disabled]="saving() || form.invalid">@if (saving()) { <mat-spinner diameter="18"></mat-spinner> } @else { <mat-icon>save</mat-icon> }<span>Save progress</span></button></div></form></section> }
        @if (!isEditable(item.status)) { <p class="terminal-note"><mat-icon>lock</mat-icon>This task is {{ statusLabel(item.status).toLowerCase() }}. Its progress can no longer be changed.</p> }
        <p class="hours-note"><mat-icon>info_outline</mat-icon>Approved logged hours are not included in the task response.</p>
      }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:20px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.detail-card,.form-card{max-width:1000px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px 24px;padding:22px!important}.grid>div>span:first-child{display:block;margin-bottom:8px;color:#8591a2;font-size:9px;font-weight:800;letter-spacing:.13em}.grid b,.grid small{display:block}.grid b{color:#34465e;font-size:12px}.grid small{margin-top:5px;color:#8995a5;font-size:10px}.progress-value{font-size:17px!important;color:#456f98!important}.progress-track{height:5px;margin-top:9px;overflow:hidden;border-radius:4px;background:#e9eef4}.progress-track i{display:block;height:100%;background:#5a91c2}.description{grid-column:1/-1;border-top:1px solid #eef1f5;padding-top:16px}.description p{margin:0;color:#68778c;font-size:12px;line-height:1.6;white-space:pre-wrap}.status-chip{display:inline-flex;align-items:center;gap:6px;padding:7px 10px;border-radius:18px;font-size:10px;font-weight:700}.status-chip i{width:6px;height:6px;border-radius:50%;background:currentColor}.status-todo{color:#577ba0;background:#edf4fb}.status-in_progress{color:#39759a;background:#eaf4fa}.status-blocked{color:#9a762e;background:#fbf4df}.status-completed{color:#338068;background:#e9f5ef}.status-cancelled{color:#a4564e;background:#fff0ee}.progress-section{max-width:1000px;margin-top:24px}.section-head h2{margin:0;color:#2e425b;font-size:17px}.section-head p{margin:6px 0 13px;color:#8793a4;font-size:11px}.form-card mat-card-content{padding:20px!important}.fields{display:grid;grid-template-columns:1fr 1fr;gap:10px 16px}.fields mat-form-field{width:100%}.validation-error{grid-column:1/-1;margin:0;padding:10px;border-radius:7px;background:#fff0ef;color:#a43329;font-size:11px}.form-actions{display:flex;justify-content:flex-end;margin-top:12px}.form-actions button{min-width:155px;height:42px;border-radius:8px}.form-actions mat-icon{margin-right:6px}.terminal-note,.hours-note{display:flex;align-items:center;gap:7px;margin:14px 0 0;color:#758398;font-size:10px}.hours-note{color:#8995a5}.loading{min-height:180px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a}.server-error{display:flex;align-items:center;gap:8px;padding:12px 14px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.server-error button{margin-left:auto}@media(max-width:650px){.page-head{align-items:flex-start;flex-direction:column}.grid{grid-template-columns:1fr 1fr;padding:16px!important}.description{grid-column:1/-1}.fields{grid-template-columns:1fr}.validation-error{grid-column:auto}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyTaskDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(TaskManagementService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly task = signal<TaskRecord | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  readonly progressError = signal('');
  readonly form = this.fb.nonNullable.group({ progressPercent: [0, [Validators.required, Validators.min(0), Validators.max(100), Validators.pattern(/^\d+$/)]], status: ['IN_PROGRESS' as TaskStatus, Validators.required] }, { validators: group => {
    const task = this.task(); const next = group.get('status')?.value as TaskStatus;
    if (task && !TRANSITIONS[task.status].includes(next)) return { invalidTransition: true };
    return next === 'COMPLETED' && Number(group.get('progressPercent')?.value) !== 100 ? { completionProgress: true } : null;
  } });
  ngOnInit(): void { this.load(); }
  statusLabel(status: TaskStatus): string { return status.replace('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()); }
  allowedStatuses(): TaskStatus[] { const current = this.task()?.status; return current ? TRANSITIONS[current] : []; }
  isEditable(status: TaskStatus): boolean { return TRANSITIONS[status].length > 0; }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.getOwnTask(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: task => {
        this.task.set(task);
        if (this.isEditable(task.status)) this.form.patchValue({ progressPercent: task.progressPercent, status: TRANSITIONS[task.status][0] });
        this.loading.set(false);
      },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'This task could not be loaded. It may not be assigned to your account.')); this.loading.set(false); },
    });
  }
  save(): void {
    if (this.form.invalid || this.saving() || !this.task() || !this.isEditable(this.task()!.status)) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.progressError.set('');
    this.service.updateProgress(this.id, this.form.getRawValue()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.saving.set(false); this.notifications.success('Task progress updated.'); this.load(); },
      error: error => { const message = apiErrorMessage(error, 'Progress could not be updated. Check the status transition and completion percentage.'); this.progressError.set(message); this.notifications.error(message); this.saving.set(false); },
    });
  }
}
