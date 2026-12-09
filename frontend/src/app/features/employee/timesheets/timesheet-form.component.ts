import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, combineLatest, debounceTime, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { TaskRecord } from '../../../core/tasks/task.models';
import { TimesheetManagementService } from '../../../core/timesheets/timesheet-management.service';
import { TimesheetOptionsService } from '../../../core/timesheets/timesheet-options.service';
import { TimesheetRecord } from '../../../core/timesheets/timesheet.models';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';

function localDate(value: Date): string { return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`; }

@Component({
  selector: 'erm-timesheet-form', standalone: true,
  imports: [DecimalPipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  template: `
    <div class="page-content"><a class="back-link" [routerLink]="isCreate ? '/employee/timesheets' : ['/employee/timesheets', id]"><mat-icon>arrow_back</mat-icon>{{ isCreate ? 'My timesheets' : 'Entry details' }}</a><header class="form-head"><p class="eyebrow">EMPLOYEE WORKSPACE</p><h1 class="page-heading">{{ isCreate ? 'Log working hours' : 'Edit time entry' }}</h1><p class="page-subtitle">{{ isCreate ? 'Record your hours against an assigned task.' : 'Update hours and notes for your existing entry.' }}</p></header>
      @if (loading()) { <div class="loading"><mat-spinner diameter="30"></mat-spinner><span>{{ isCreate ? 'Loading assigned tasks…' : 'Loading time entry…' }}</span></div> }
      @if (errorMessage()) { <div class="server-error" role="alert"><mat-icon>error_outline</mat-icon><span>{{ errorMessage() }}</span><button mat-button (click)="load()">Retry</button></div> }
      @if (!loading() && !errorMessage()) { <form [formGroup]="form" (ngSubmit)="save()" novalidate><mat-card class="form-card"><mat-card-header><mat-card-title>{{ isCreate ? 'Time entry' : entry()?.taskTitle }}</mat-card-title><mat-card-subtitle>{{ isCreate ? 'Entries are approved automatically. Repeating the same task and date updates that entry.' : entry()?.projectName + ' · ' + entry()?.projectCode }}</mat-card-subtitle></mat-card-header><mat-card-content class="fields">
        @if (isCreate) { <mat-form-field appearance="outline"><mat-label>Assigned task</mat-label><mat-select formControlName="taskId"><mat-option [value]="0" disabled>Select a task</mat-option>@for (task of tasks(); track task.id) { <mat-option [value]="task.id">{{ task.title }} · {{ task.projectName }}@if (task.status === 'COMPLETED') { · Completed (historical time allowed) }</mat-option> }</mat-select>@if (form.controls.taskId.invalid && form.controls.taskId.touched) { <mat-error>Select a task assigned to you.</mat-error> }</mat-form-field> }
        @else { <div class="readonly-field"><span>TASK</span><b>{{ entry()?.taskTitle }}</b><small>{{ entry()?.projectName }} · {{ entry()?.projectCode }}</small></div> }
        <mat-form-field appearance="outline"><mat-label>Work date</mat-label><input matInput type="date" formControlName="workDate" [max]="today"><mat-hint>Today or an earlier date</mat-hint>@if (form.hasError('futureDate')) { <mat-error>Future work dates are not allowed.</mat-error> }@if (form.controls.workDate.invalid && form.controls.workDate.touched) { <mat-error>Work date is required.</mat-error> }</mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Hours worked</mat-label><input matInput type="number" formControlName="workingHours" min="0.01" max="24" step="0.01" placeholder="e.g. 7.50"><mat-hint>Greater than 0 · up to 24 hours · 2 decimals</mat-hint>@if (form.controls.workingHours.invalid && form.controls.workingHours.touched) { <mat-error>Enter a positive number no greater than 24, with up to 2 decimal places.</mat-error> }</mat-form-field>
        <mat-form-field appearance="outline" class="wide"><mat-label>Notes</mat-label><textarea matInput formControlName="notes" rows="3" placeholder="Optional work summary"></textarea></mat-form-field>
        <div class="daily-context"><span>Already logged on this date</span><b>{{ dailyHours() | number:'1.2-2' }} / 24.00 hours</b>@if (contextLoading()) { <mat-spinner diameter="17"></mat-spinner> }</div>
        @if (contextError()) { <p class="context-error" role="status">{{ contextError() }} Daily limit is still enforced by the server.</p> }
        @if (isCreate && duplicateEntry()) { <div class="upsert-notice"><mat-icon>sync</mat-icon>Entry #{{ duplicateEntry()!.id }} already exists for this task and date. Submitting will update it instead of creating a duplicate.</div> }
        @if (wouldExceedLimit()) { <div class="limit-error" role="alert"><mat-icon>error_outline</mat-icon>This change would put your daily total above 24.00 hours. Reduce the hours before submitting.</div> }
        @else if (projectedHours() >= 20) { <div class="limit-warning"><mat-icon>info_outline</mat-icon>This will bring your day's total close to the 24-hour limit.</div> }
        @if (tasks().length === 0 && isCreate) { <p class="empty-options">No eligible assigned tasks were returned. Cancelled tasks cannot receive timesheets.</p> }
      </mat-card-content></mat-card><div class="form-actions"><a mat-button [routerLink]="isCreate ? '/employee/timesheets' : ['/employee/timesheets', id]">Cancel</a><button mat-flat-button color="primary" type="submit" [disabled]="saving() || form.invalid || (isCreate && tasks().length === 0) || wouldExceedLimit()">@if (saving()) { <mat-spinner diameter="18"></mat-spinner> } @else { <mat-icon>save</mat-icon> }<span>{{ isCreate ? 'Submit hours' : 'Save changes' }}</span></button></div></form> }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.form-head{margin-bottom:20px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.form-card{max-width:850px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.form-card mat-card-header{padding:18px 20px 0}.form-card mat-card-title{font-size:14px;font-weight:800;color:#2e425b}.form-card mat-card-subtitle{font-size:11px;color:#8793a4;white-space:normal}.fields{display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;padding:20px!important}.fields mat-form-field{width:100%}.wide{grid-column:1/-1}.readonly-field{align-self:start;padding:14px 2px}.readonly-field span,.readonly-field b,.readonly-field small{display:block}.readonly-field span{margin-bottom:7px;color:#8793a4;font-size:9px;font-weight:800;letter-spacing:.12em}.readonly-field b{color:#34465e;font-size:12px}.readonly-field small{margin-top:5px;color:#8995a5;font-size:10px}.daily-context{grid-column:1/-1;display:flex;align-items:center;gap:9px;padding:12px;border-radius:8px;background:#f4f7fa;color:#78869a;font-size:11px}.daily-context b{color:#385f84}.daily-context mat-spinner{margin-left:auto}.upsert-notice,.limit-warning,.limit-error,.context-error{grid-column:1/-1;display:flex;align-items:center;gap:8px;padding:10px;border-radius:8px;font-size:11px;line-height:1.5}.upsert-notice{background:#edf4fb;color:#426b92}.limit-warning{background:#fff7e5;color:#85681f}.limit-error,.context-error{background:#fff0ef;color:#a43329}.empty-options{grid-column:1/-1;margin:0;color:#8793a4;font-size:11px}.form-actions{max-width:850px;display:flex;justify-content:flex-end;gap:10px;margin:17px 0}.form-actions button{min-width:155px;height:42px;border-radius:8px}.form-actions button mat-icon{margin-right:6px}.server-error{display:flex;align-items:center;gap:8px;max-width:850px;padding:12px 14px;margin-bottom:14px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.server-error button{margin-left:auto}.loading{min-height:170px;display:flex;align-items:center;justify-content:center;gap:11px;color:#77859a}.loading mat-spinner{flex:0 0 auto}@media(max-width:620px){.fields{grid-template-columns:1fr;padding:15px 12px!important}.wide,.daily-context,.upsert-notice,.limit-warning,.limit-error,.context-error,.empty-options{grid-column:auto}.form-actions{position:sticky;bottom:0;padding:12px;background:#f4f7fb}.form-actions button{flex:1}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimesheetFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(TimesheetManagementService);
  private readonly options = inject(TimesheetOptionsService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly isCreate = this.route.snapshot.data['mode'] !== 'edit';
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly today = localDate(new Date());
  readonly tasks = signal<TaskRecord[]>([]);
  readonly entry = signal<TimesheetRecord | null>(null);
  readonly duplicateEntry = signal<TimesheetRecord | null>(null);
  readonly dailyHours = signal(0);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly contextLoading = signal(false);
  readonly contextError = signal('');
  readonly errorMessage = signal('');
  readonly form = this.fb.group({
    taskId: this.fb.control(0, [Validators.required, Validators.min(1)]),
    workDate: this.fb.nonNullable.control(this.today, Validators.required),
    workingHours: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01), Validators.max(24), Validators.pattern(/^\d+(\.\d{1,2})?$/)]),
    notes: this.fb.nonNullable.control(''),
  }, { validators: (control: AbstractControl): ValidationErrors | null => {
    const date = control.get('workDate')?.value as string;
    const hours = Number(control.get('workingHours')?.value ?? 0);
    const oldHours = this.entry()?.workingHours ?? this.duplicateEntry()?.workingHours ?? 0;
    if (date && date > this.today) return { futureDate: true };
    return this.dailyHours() - oldHours + hours > 24 ? { dailyLimit: true } : null;
  } });

  ngOnInit(): void { this.load(); }
  projectedHours(): number { const old = this.entry()?.workingHours ?? this.duplicateEntry()?.workingHours ?? 0; return Math.max(0, this.dailyHours() - old) + Number(this.form.controls.workingHours.value ?? 0); }
  wouldExceedLimit(): boolean { return this.form.hasError('dailyLimit'); }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    if (this.isCreate) {
      this.options.ownTasks().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: tasks => { this.tasks.set(tasks); this.loading.set(false); this.watchDateContext(); },
        error: error => { this.errorMessage.set(apiErrorMessage(error, 'Your assigned tasks could not be loaded.')); this.loading.set(false); },
      });
      return;
    }
    this.service.getOwn(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: entry => {
        this.entry.set(entry); this.form.patchValue({ taskId: entry.taskId, workDate: entry.workDate, workingHours: entry.workingHours, notes: entry.notes ?? '' });
        this.form.controls.taskId.disable(); this.form.controls.workDate.disable(); this.loading.set(false); this.watchDateContext();
      },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'This timesheet entry could not be loaded.')); this.loading.set(false); },
    });
  }
  private watchDateContext(): void {
    combineLatest([
      this.form.controls.taskId.valueChanges.pipe(startWith(this.form.controls.taskId.value)),
      this.form.controls.workDate.valueChanges.pipe(startWith(this.form.controls.workDate.value)),
    ]).pipe(debounceTime(120), switchMap(([taskId, workDate]) => {
      if (!workDate) return EMPTY;
      this.contextLoading.set(true); this.contextError.set('');
      const summary = this.service.ownSummary(workDate, workDate);
      const existing = this.isCreate && Number(taskId) > 0
        ? this.service.listOwn(0, 20, null, Number(taskId), workDate, workDate).pipe(map(page => page.content[0] ?? null))
        : of(this.entry());
      return forkJoin({ summary, existing });
    }), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: context => { this.dailyHours.set(Number(context.summary.dailyTotals.find(item => item.workDate === this.form.controls.workDate.value)?.totalHours ?? 0)); this.duplicateEntry.set(context.existing); this.contextLoading.set(false); this.form.updateValueAndValidity(); },
      error: error => { this.contextError.set(apiErrorMessage(error, 'Daily hours could not be checked.')); this.contextLoading.set(false); this.duplicateEntry.set(null); this.form.updateValueAndValidity(); },
    });
  }
  save(): void {
    if (this.form.invalid || this.saving()) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue(); this.saving.set(true); this.errorMessage.set('');
    if (this.isCreate) {
      this.service.submit({ taskId: Number(value.taskId), workDate: value.workDate, workingHours: Number(value.workingHours), notes: value.notes.trim() || null }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: response => { this.saving.set(false); this.notifications.success(response.status === 201 ? 'Time entry submitted and automatically approved.' : 'Existing time entry updated and automatically approved.'); void this.router.navigate(['/employee/timesheets']); },
        error: error => this.fail(error, 'Hours could not be submitted. Check task assignment, work date, and the 24-hour daily limit.'),
      });
      return;
    }
    this.service.updateOwn(this.id, { workingHours: Number(value.workingHours), notes: value.notes.trim() || null }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.saving.set(false); this.notifications.success('Time entry updated and remains automatically approved.'); void this.router.navigate(['/employee/timesheets', this.id]); },
      error: error => this.fail(error, 'Time entry could not be updated. Check the 24-hour daily limit.'),
    });
  }
  private fail(error: unknown, fallback: string): void { const message = apiErrorMessage(error, fallback); this.errorMessage.set(message); this.notifications.error(message); this.saving.set(false); }
}
