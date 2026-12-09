import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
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
import { TaskManagementService } from '../../../core/tasks/task-management.service';
import { TASK_STATUSES, TaskFilters, TaskRecord, TaskStatus } from '../../../core/tasks/task.models';
import { TaskOptionsService } from '../../../core/tasks/task-options.service';
import { EmployeeRecord } from '../../../core/employee/employee-management.models';
import { ProjectSummary } from '../../../core/projects/project.models';
import { apiErrorMessage } from '../../../core/api/api-error';

@Component({
  selector: 'erm-task-directory', standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatPaginatorModule, MatProgressSpinnerModule, MatSelectModule, MatTableModule],
  template: `
    <div class="page-content"><header class="page-head"><div><p class="eyebrow">WORK DELIVERY</p><h1 class="page-heading">Tasks</h1><p class="page-subtitle">Manage project work, assignments and progress.</p></div><a mat-flat-button color="primary" routerLink="/manager/tasks/new"><mat-icon>add</mat-icon>Create task</a></header>
      <section class="directory-card"><form class="filters" [formGroup]="form" (ngSubmit)="applyFilters()">
        <mat-form-field appearance="outline"><mat-label>Title</mat-label><input matInput formControlName="title" placeholder="Search task title"></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Project</mat-label><mat-select formControlName="projectId"><mat-option [value]="null">All projects</mat-option>@for (project of projects(); track project.id) { <mat-option [value]="project.id">{{ project.name }} · {{ project.code }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Assignee</mat-label><mat-select formControlName="assigneeId"><mat-option [value]="null">All assignees</mat-option>@for (employee of employees(); track employee.id) { <mat-option [value]="employee.id">{{ employee.firstName }} {{ employee.lastName }} · {{ employee.employeeCode }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Status</mat-label><mat-select formControlName="status"><mat-option value="">All statuses</mat-option>@for (status of statuses; track status) { <mat-option [value]="status">{{ statusLabel(status) }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Due from</mat-label><input matInput type="date" formControlName="dueFrom"></mat-form-field><mat-form-field appearance="outline"><mat-label>Due through</mat-label><input matInput type="date" formControlName="dueTo">@if (form.hasError('dateRange')) { <mat-error>End date must be on or after start date.</mat-error> }</mat-form-field>
        <button mat-stroked-button type="submit" class="apply-button">Apply filters</button><button mat-button type="button" (click)="clearFilters()">Clear</button>
      </form>
      @if (optionsError()) { <div class="options-warning" role="status">{{ optionsError() }} Filter choices may be incomplete.</div> }
      @if (errorMessage()) { <div class="error-state" role="alert"><mat-icon>error_outline</mat-icon><span>{{ errorMessage() }}</span><button mat-button (click)="load()">Retry</button></div> }
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading tasks…</span></div> }
      @if (!loading() && !errorMessage() && tasks().length === 0) { <div class="empty-state"><span><mat-icon>task_alt</mat-icon></span><b>{{ hasFilters() ? 'No matching tasks' : 'No tasks yet' }}</b><p>{{ hasFilters() ? 'Adjust the filters to see other tasks.' : 'Create a task under a project to get started.' }}</p>@if (!hasFilters()) { <a mat-stroked-button routerLink="/manager/tasks/new">Create task</a> }</div> }
      @if (!loading() && !errorMessage() && tasks().length > 0) { <div class="table-wrap"><table mat-table [dataSource]="tasks()" aria-label="Task directory">
        <ng-container matColumnDef="id"><th mat-header-cell *matHeaderCellDef>ID</th><td mat-cell *matCellDef="let item">#{{ item.id }}</td></ng-container>
        <ng-container matColumnDef="task"><th mat-header-cell *matHeaderCellDef>Task</th><td mat-cell *matCellDef="let item"><b>{{ item.title }}</b><small>{{ item.progressPercent }}% complete</small></td></ng-container>
        <ng-container matColumnDef="project"><th mat-header-cell *matHeaderCellDef>Project</th><td mat-cell *matCellDef="let item"><b>{{ item.projectName }}</b><small>{{ item.projectCode }}</small></td></ng-container>
        <ng-container matColumnDef="assignee"><th mat-header-cell *matHeaderCellDef>Assignee</th><td mat-cell *matCellDef="let item">{{ item.assigneeName || 'Unassigned' }}@if (item.assigneeEmployeeCode) { <small>{{ item.assigneeEmployeeCode }}</small> }</td></ng-container>
        <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let item"><span class="status-chip" [class]="'status-' + item.status.toLowerCase()"><i></i>{{ statusLabel(item.status) }}</span></td></ng-container>
        <ng-container matColumnDef="due"><th mat-header-cell *matHeaderCellDef>Due date</th><td mat-cell *matCellDef="let item">{{ item.dueDate ? (item.dueDate | date:'mediumDate') : 'No due date' }}</td></ng-container>
        <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef><span class="visually-hidden">Actions</span></th><td mat-cell *matCellDef="let item"><a mat-icon-button [routerLink]="['/manager/tasks', item.id]" [attr.aria-label]="'View task ' + item.title"><mat-icon>visibility</mat-icon></a>@if (isOpen(item.status)) { <a mat-icon-button [routerLink]="['/manager/tasks', item.id, 'edit']" [attr.aria-label]="'Edit task ' + item.title"><mat-icon>edit</mat-icon></a> }</td></ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
      </table></div><mat-paginator [length]="totalElements()" [pageIndex]="pageIndex()" [pageSize]="pageSize()" [pageSizeOptions]="[10,20,50]" (page)="changePage($event)" showFirstLastButtons aria-label="Task directory pagination"></mat-paginator> }
      </section>
    </div>
  `,
  styles: [`
    .page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:22px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.page-head>a{height:42px;border-radius:8px}.page-head>a mat-icon{margin-right:6px}.directory-card{overflow:hidden;background:#fff;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08}.filters{display:grid;grid-template-columns:repeat(4,minmax(145px,1fr));gap:0 12px;padding:18px 18px 4px}.filters mat-form-field{width:100%}.filters button{align-self:start;height:42px;margin-top:2px}.apply-button{border-radius:8px;color:#436c96}.options-warning{padding:10px 16px;color:#82651f;background:#fff7e5;font-size:11px}.table-wrap{overflow-x:auto}table{width:100%;min-width:890px}.mat-mdc-header-row{height:46px;background:#f7f9fc}.mat-mdc-header-cell{color:#78869a;font-size:10px;font-weight:800}.mat-mdc-cell{height:62px;color:#56657a;font-size:11px;border-bottom-color:#edf1f5}.mat-mdc-cell b,.mat-mdc-cell small{display:block}.mat-mdc-cell b{color:#34465e}.mat-mdc-cell small{margin-top:4px;color:#8b97a8;font-size:9px}.mat-column-id{width:62px}.mat-column-status{width:135px}.mat-column-due{width:130px}.mat-column-actions{width:90px}.status-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;border-radius:18px;font-size:10px;font-weight:700;white-space:nowrap}.status-chip i{width:6px;height:6px;border-radius:50%;background:currentColor}.status-todo{color:#577ba0;background:#edf4fb}.status-in_progress{color:#39759a;background:#eaf4fa}.status-blocked{color:#9a762e;background:#fbf4df}.status-completed{color:#338068;background:#e9f5ef}.status-cancelled{color:#a4564e;background:#fff0ee}.loading{height:200px;display:flex;align-items:center;justify-content:center;gap:12px;color:#718097;font-size:12px}.empty-state{min-height:225px;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;color:#34465e}.empty-state>span{display:grid;place-items:center;width:46px;height:46px;margin-bottom:12px;border-radius:14px;background:#edf3fa;color:#5079a0}.empty-state p{margin:7px 0 15px;color:#8995a5;font-size:11px}.error-state{display:flex;align-items:center;gap:9px;padding:13px 18px;color:#a43329;background:#fff4f2;font-size:12px}.error-state button{margin-left:auto}.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}@media(max-width:900px){.filters{grid-template-columns:repeat(2,minmax(145px,1fr))}}@media(max-width:580px){.filters{grid-template-columns:1fr;padding:15px 12px 4px}.page-head{align-items:flex-start;flex-direction:column}.page-head>a{align-self:stretch;justify-content:center}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskDirectoryComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(TaskManagementService);
  private readonly optionsService = inject(TaskOptionsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly form = this.fb.group({ projectId: this.fb.control<number | null>(null), assigneeId: this.fb.control<number | null>(null), status: this.fb.nonNullable.control<TaskStatus | ''>(''), title: this.fb.nonNullable.control(''), dueFrom: this.fb.nonNullable.control(''), dueTo: this.fb.nonNullable.control('') }, { validators: group => {
    const from = group.get('dueFrom')?.value as string; const to = group.get('dueTo')?.value as string;
    return from && to && to < from ? { dateRange: true } : null;
  } });
  readonly tasks = signal<TaskRecord[]>([]);
  readonly employees = signal<EmployeeRecord[]>([]);
  readonly projects = signal<ProjectSummary[]>([]);
  readonly statuses = TASK_STATUSES;
  readonly columns = ['id', 'task', 'project', 'assignee', 'status', 'due', 'actions'];
  readonly loading = signal(true);
  readonly optionsError = signal('');
  readonly errorMessage = signal('');
  readonly totalElements = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(20);
  private filters: TaskFilters = { projectId: null, assigneeId: null, status: '', title: '', dueFrom: '', dueTo: '' };

  ngOnInit(): void {
    this.optionsService.employees().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => this.employees.set(value), error: () => this.optionsError.set('Employee filter choices could not be loaded.') });
    this.optionsService.projects().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => this.projects.set(value), error: () => this.optionsError.set('Project filter choices could not be loaded.') });
    this.load();
  }
  statusLabel(status: TaskStatus): string { return status.replace('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()); }
  isOpen(status: TaskStatus): boolean { return status !== 'COMPLETED' && status !== 'CANCELLED'; }
  hasFilters(): boolean { return Boolean(this.filters.projectId || this.filters.assigneeId || this.filters.status || this.filters.title || this.filters.dueFrom || this.filters.dueTo); }
  applyFilters(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue();
    this.filters = { projectId: value.projectId, assigneeId: value.assigneeId, status: value.status, title: value.title.trim(), dueFrom: value.dueFrom, dueTo: value.dueTo };
    this.pageIndex.set(0); this.load();
  }
  clearFilters(): void { this.form.reset({ projectId: null, assigneeId: null, status: '', title: '', dueFrom: '', dueTo: '' }); this.applyFilters(); }
  changePage(event: PageEvent): void { this.pageIndex.set(event.pageIndex); this.pageSize.set(event.pageSize); this.load(); }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.list(this.pageIndex(), this.pageSize(), this.filters).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => { this.tasks.set(page.content); this.totalElements.set(page.totalElements); this.loading.set(false); },
      error: error => { this.tasks.set([]); this.totalElements.set(0); this.errorMessage.set(apiErrorMessage(error, 'Tasks could not be loaded.')); this.loading.set(false); },
    });
  }
}
