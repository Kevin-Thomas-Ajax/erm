import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { EmployeeRecord } from '../../../core/employee/employee-management.models';
import { ProjectSummary } from '../../../core/projects/project.models';
import { TaskRecord } from '../../../core/tasks/task.models';
import { TimesheetManagementService } from '../../../core/timesheets/timesheet-management.service';
import { TimesheetOptionsService } from '../../../core/timesheets/timesheet-options.service';
import { TimesheetFilters, TimesheetRecord } from '../../../core/timesheets/timesheet.models';
import { apiErrorMessage } from '../../../core/api/api-error';

@Component({
  selector: 'erm-timesheet-directory', standalone: true,
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatPaginatorModule, MatProgressSpinnerModule, MatSelectModule, MatTableModule],
  template: `
    <div class="page-content"><header class="head"><div><p class="eyebrow">RESOURCE MANAGEMENT</p><h1 class="page-heading">Timesheets</h1><p class="page-subtitle">Review actual hours employees have logged. Entries are approved automatically.</p></div><div class="summary-links"><a mat-stroked-button routerLink="/manager/timesheets/project-hours"><mat-icon>work_outline</mat-icon>Project hours</a><a mat-stroked-button routerLink="/manager/timesheets/task-hours"><mat-icon>task_alt</mat-icon>Task hours</a></div></header>
      <form class="filters" [formGroup]="form" (ngSubmit)="apply()"><mat-form-field appearance="outline"><mat-label>Employee</mat-label><mat-select formControlName="employeeId"><mat-option [value]="null">All employees</mat-option>@for (person of employees(); track person.id) { <mat-option [value]="person.id">{{ person.firstName }} {{ person.lastName }} · {{ person.employeeCode }}</mat-option> }</mat-select></mat-form-field><mat-form-field appearance="outline"><mat-label>Project</mat-label><mat-select formControlName="projectId"><mat-option [value]="null">All projects</mat-option>@for (project of projects(); track project.id) { <mat-option [value]="project.id">{{ project.name }} · {{ project.code }}</mat-option> }</mat-select></mat-form-field><mat-form-field appearance="outline"><mat-label>Task</mat-label><mat-select formControlName="taskId"><mat-option [value]="null">All tasks</mat-option>@for (task of tasks(); track task.id) { <mat-option [value]="task.id">{{ task.title }}</mat-option> }</mat-select></mat-form-field><mat-form-field appearance="outline"><mat-label>From date</mat-label><input matInput type="date" formControlName="fromDate"></mat-form-field><mat-form-field appearance="outline"><mat-label>To date</mat-label><input matInput type="date" formControlName="toDate"></mat-form-field><button mat-flat-button color="primary" type="submit">Apply</button><button mat-button type="button" (click)="clear()">Clear</button></form>
      @if (loading()) { <div class="state"><mat-spinner diameter="30"></mat-spinner><span>Loading company timesheets…</span></div> }
      @if (error()) { <div class="error" role="alert"><mat-icon>error_outline</mat-icon>{{ error() }}<button mat-button (click)="load()">Retry</button></div> }
      @if (!loading() && !error() && rows().length === 0) { <div class="empty"><mat-icon>schedule</mat-icon><b>No entries found</b><p>Try changing the employee, project, task, or date filters.</p></div> }
      @if (!loading() && !error() && rows().length > 0) { <div class="table-wrap"><table mat-table [dataSource]="rows()" aria-label="Company timesheets">
        <ng-container matColumnDef="employee"><th mat-header-cell *matHeaderCellDef>Employee</th><td mat-cell *matCellDef="let row"><a [routerLink]="['/manager/employees', row.employeeId, 'timesheets']"><b>{{ row.employeeName }}</b></a><small>{{ row.employeeCode }}</small></td></ng-container>
        <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Work date</th><td mat-cell *matCellDef="let row">{{ row.workDate | date:'mediumDate' }}</td></ng-container>
        <ng-container matColumnDef="task"><th mat-header-cell *matHeaderCellDef>Task / project</th><td mat-cell *matCellDef="let row"><a [routerLink]="['/manager/tasks', row.taskId]"><b>{{ row.taskTitle }}</b></a><small>{{ row.projectName }} · {{ row.projectCode }}</small></td></ng-container>
        <ng-container matColumnDef="hours"><th mat-header-cell *matHeaderCellDef>Hours</th><td mat-cell *matCellDef="let row">{{ row.workingHours | number:'1.2-2' }}</td></ng-container>
        <ng-container matColumnDef="notes"><th mat-header-cell *matHeaderCellDef>Notes</th><td mat-cell *matCellDef="let row">{{ row.notes || '—' }}</td></ng-container>
        <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let row"><span class="status"><i></i>{{ row.status }}</span></td></ng-container>
        <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef>Details</th><td mat-cell *matCellDef="let row"><a mat-icon-button [routerLink]="['/manager/timesheets', row.id]" [attr.aria-label]="'View timesheet ' + row.id"><mat-icon>visibility</mat-icon></a></td></ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
      </table></div><mat-paginator [length]="total()" [pageIndex]="page()" [pageSize]="size()" [pageSizeOptions]="[10,20,50]" (page)="pageChanged($event)" showFirstLastButtons aria-label="Timesheet pages"></mat-paginator> }
    </div>`,
  styles: [`.head{display:flex;align-items:flex-end;justify-content:space-between;gap:15px;margin-bottom:17px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.14em}.summary-links{display:flex;gap:8px;flex-wrap:wrap}.summary-links a{border-radius:8px}.summary-links mat-icon{margin-right:5px}.filters{display:grid;grid-template-columns:repeat(3,minmax(145px,1fr));gap:0 10px;padding:14px 14px 0;margin-bottom:13px;background:#fff;border:1px solid #e6ebf2;border-radius:12px}.filters button{height:45px;border-radius:8px}.table-wrap{overflow:auto;background:white;border:1px solid #e6ebf2;border-radius:12px}table{width:100%}td a{color:#334a64;text-decoration:none}td a:hover{text-decoration:underline}td small{display:block;margin-top:4px;color:#8995a5;font-size:10px}.status{display:inline-flex;align-items:center;gap:6px;color:#43806e;font-size:10px;font-weight:700}.status i{width:6px;height:6px;border-radius:50%;background:#4a9a7d}.state,.empty{min-height:180px;display:flex;align-items:center;justify-content:center;gap:10px;color:#77859a}.empty{flex-direction:column;border:1px dashed #dbe2eb;border-radius:12px;background:#fff}.empty b{color:#40536c}.empty p{margin:0;font-size:11px}.error{display:flex;align-items:center;gap:8px;padding:12px;border-radius:8px;background:#fff0ef;color:#a43329}.error button{margin-left:auto}@media(max-width:850px){.head{align-items:flex-start;flex-direction:column}.filters{grid-template-columns:repeat(2,1fr)}}@media(max-width:580px){.filters{grid-template-columns:1fr}.summary-links{width:100%}.summary-links a{flex:1;justify-content:center}}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimesheetDirectoryComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(TimesheetManagementService);
  private readonly options = inject(TimesheetOptionsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly employees = signal<EmployeeRecord[]>([]);
  readonly projects = signal<ProjectSummary[]>([]);
  readonly tasks = signal<TaskRecord[]>([]);
  readonly rows = signal<TimesheetRecord[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly total = signal(0);
  readonly page = signal(0);
  readonly size = signal(20);
  readonly columns = ['employee', 'date', 'task', 'hours', 'notes', 'status', 'actions'];
  readonly form = this.fb.group({ employeeId: this.fb.control<number | null>(null), projectId: this.fb.control<number | null>(null), taskId: this.fb.control<number | null>(null), fromDate: this.fb.nonNullable.control(''), toDate: this.fb.nonNullable.control('') });
  private filters: TimesheetFilters = { employeeId: null, projectId: null, taskId: null, fromDate: '', toDate: '' };
  ngOnInit(): void {
    this.options.employees().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => this.employees.set(value) });
    this.options.projects().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => this.projects.set(value) });
    this.options.managerTasks().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => this.tasks.set(value) });
    this.load();
  }
  apply(): void { const value = this.form.getRawValue(); if (value.fromDate && value.toDate && value.toDate < value.fromDate) { this.form.controls.toDate.setErrors({ dateRange: true }); return; } this.filters = value; this.page.set(0); this.load(); }
  clear(): void { this.form.reset({ employeeId: null, projectId: null, taskId: null, fromDate: '', toDate: '' }); this.filters = { employeeId: null, projectId: null, taskId: null, fromDate: '', toDate: '' }; this.page.set(0); this.load(); }
  pageChanged(event: PageEvent): void { this.page.set(event.pageIndex); this.size.set(event.pageSize); this.load(); }
  load(): void { this.loading.set(true); this.error.set(''); this.service.listManager(this.page(), this.size(), this.filters).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: result => { this.rows.set(result.content); this.total.set(result.totalElements); this.loading.set(false); }, error: err => { this.rows.set([]); this.total.set(0); this.error.set(apiErrorMessage(err, 'Company timesheets could not be loaded.')); this.loading.set(false); } }); }
}
