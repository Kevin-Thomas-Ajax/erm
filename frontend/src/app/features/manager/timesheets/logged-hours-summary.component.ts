import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ProjectSummary } from '../../../core/projects/project.models';
import { TaskRecord } from '../../../core/tasks/task.models';
import { TimesheetManagementService } from '../../../core/timesheets/timesheet-management.service';
import { TimesheetOptionsService } from '../../../core/timesheets/timesheet-options.service';
import { LoggedHoursSummary } from '../../../core/timesheets/timesheet.models';
import { apiErrorMessage } from '../../../core/api/api-error';

@Component({
  selector: 'erm-logged-hours-summary', standalone: true,
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  template: `<div class="page-content"><a class="back" routerLink="/manager/timesheets"><mat-icon>arrow_back</mat-icon>Timesheets</a><header class="head"><p class="eyebrow">ACTUAL APPROVED TIME</p><h1 class="page-heading">{{ title() }}</h1><p class="page-subtitle">View hours employees actually logged. Planned or estimated hours are not included.</p></header>
    <form class="filters" [formGroup]="form" (ngSubmit)="search()"><mat-form-field appearance="outline"><mat-label>{{ scope() === 'PROJECT' ? 'Project' : 'Task' }}</mat-label><mat-select formControlName="scopeId"><mat-option [value]="0">Choose {{ scope() === 'PROJECT' ? 'a project' : 'a task' }}</mat-option>@if (scope() === 'PROJECT') { @for (project of projects(); track project.id) { <mat-option [value]="project.id">{{ project.name }} · {{ project.code }}</mat-option> } } @else { @for (task of tasks(); track task.id) { <mat-option [value]="task.id">{{ task.title }} · {{ task.projectName }}</mat-option> } }</mat-select>@if (form.controls.scopeId.invalid && form.controls.scopeId.touched) { <mat-error>Choose an item.</mat-error> }</mat-form-field><mat-form-field appearance="outline"><mat-label>From date (optional)</mat-label><input matInput type="date" formControlName="fromDate"></mat-form-field><mat-form-field appearance="outline"><mat-label>To date (optional)</mat-label><input matInput type="date" formControlName="toDate"></mat-form-field><button mat-flat-button color="primary" type="submit" [disabled]="loading()"><mat-icon>search</mat-icon>View hours</button></form>
    @if (loading()) { <div class="state"><mat-spinner diameter="28"></mat-spinner>Loading logged hours…</div> } @if (error()) { <div class="error" role="alert"><mat-icon>error_outline</mat-icon>{{ error() }}</div> }
    @if (result(); as value) { <mat-card class="result"><mat-card-content><span class="label">ACTUAL LOGGED HOURS</span><div class="hours">{{ value.totalHours | number:'1.2-2' }} <small>hours</small></div><p>{{ value.entryCount }} approved {{ value.entryCount === 1 ? 'entry' : 'entries' }}@if (form.controls.fromDate.value || form.controls.toDate.value) { · filtered range @if (form.controls.fromDate.value) { from {{ form.controls.fromDate.value | date:'mediumDate' }} }@if (form.controls.toDate.value) { through {{ form.controls.toDate.value | date:'mediumDate' }} }}</p></mat-card-content></mat-card> }
  </div>`,
  styles: [`.back{display:inline-flex;align-items:center;gap:5px;margin-bottom:18px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back mat-icon{font-size:17px;width:17px;height:17px}.head{margin-bottom:17px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.14em}.filters{display:grid;grid-template-columns:1.4fr 1fr 1fr auto;align-items:start;gap:0 12px;padding:16px 16px 0;background:white;border:1px solid #e6ebf2;border-radius:12px}.filters button{height:55px;border-radius:8px}.filters button mat-icon{margin-right:5px}.result{max-width:700px;margin-top:16px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.result mat-card-content{padding:22px}.label{color:#8793a4;font-size:9px;font-weight:800;letter-spacing:.14em}.hours{margin-top:12px;color:#315f8b;font:800 32px Manrope,sans-serif}.hours small{color:#8793a4;font:600 12px Inter,sans-serif}.result p{margin:8px 0 0;color:#78869a;font-size:11px}.state{min-height:150px;display:flex;align-items:center;justify-content:center;gap:10px;color:#77859a}.error{display:flex;align-items:center;gap:8px;padding:12px;border-radius:8px;background:#fff0ef;color:#a43329;margin-top:10px}@media(max-width:850px){.filters{grid-template-columns:1fr 1fr}.filters button{grid-column:1/-1;margin-bottom:12px}}@media(max-width:520px){.filters{grid-template-columns:1fr}}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoggedHoursSummaryComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(TimesheetManagementService);
  private readonly options = inject(TimesheetOptionsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly scope = signal<'PROJECT' | 'TASK'>(this.route.snapshot.data['scope'] === 'TASK' ? 'TASK' : 'PROJECT');
  readonly title = computed(() => this.scope() === 'PROJECT' ? 'Project logged hours' : 'Task logged hours');
  readonly projects = signal<ProjectSummary[]>([]);
  readonly tasks = signal<TaskRecord[]>([]);
  readonly result = signal<LoggedHoursSummary | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly form = this.fb.group({ scopeId: this.fb.nonNullable.control(0, [Validators.required, Validators.min(1)]), fromDate: this.fb.nonNullable.control(''), toDate: this.fb.nonNullable.control('') });
  ngOnInit(): void {
    if (this.scope() === 'PROJECT') this.options.projects().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: list => this.projects.set(list), error: err => this.error.set(apiErrorMessage(err, 'Projects could not be loaded.')) });
    else this.options.managerTasks().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: list => this.tasks.set(list), error: err => this.error.set(apiErrorMessage(err, 'Tasks could not be loaded.')) });
  }
  search(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue();
    if (value.fromDate && value.toDate && value.toDate < value.fromDate) { this.form.controls.toDate.setErrors({ dateRange: true }); return; }
    this.loading.set(true); this.error.set(''); this.result.set(null);
    const request = this.scope() === 'PROJECT' ? this.service.projectHours(value.scopeId, value.fromDate, value.toDate) : this.service.taskHours(value.scopeId, value.fromDate, value.toDate);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: result => { this.result.set(result); this.loading.set(false); }, error: err => { this.error.set(apiErrorMessage(err, 'Logged hours could not be loaded.')); this.loading.set(false); } });
  }
}
