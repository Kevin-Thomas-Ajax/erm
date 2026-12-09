import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { TaskManagementService } from '../../../core/tasks/task-management.service';
import { TASK_STATUSES, TaskRecord, TaskStatus } from '../../../core/tasks/task.models';
import { TaskOptionsService } from '../../../core/tasks/task-options.service';
import { ProjectSummary } from '../../../core/projects/project.models';
import { apiErrorMessage } from '../../../core/api/api-error';

@Component({
  selector: 'erm-my-tasks', standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatPaginatorModule, MatProgressSpinnerModule, MatSelectModule, MatTableModule],
  template: `
    <div class="page-content"><header class="page-head"><div><p class="eyebrow">EMPLOYEE WORKSPACE</p><h1 class="page-heading">My tasks</h1><p class="page-subtitle">View your assigned work and update task progress.</p></div></header>
      <section class="task-card"><form class="filters" [formGroup]="form" (ngSubmit)="applyFilters()"><mat-form-field appearance="outline"><mat-label>Project</mat-label><mat-select formControlName="projectId"><mat-option [value]="null">All projects</mat-option>@for (project of projects(); track project.id) { <mat-option [value]="project.id">{{ project.name }} · {{ project.code }}</mat-option> }</mat-select></mat-form-field><mat-form-field appearance="outline"><mat-label>Status</mat-label><mat-select formControlName="status"><mat-option value="">All statuses</mat-option>@for (status of statuses; track status) { <mat-option [value]="status">{{ statusLabel(status) }}</mat-option> }</mat-select></mat-form-field><button mat-stroked-button type="submit">Apply filters</button><button mat-button type="button" (click)="clearFilters()">Clear</button></form>
        @if (optionsError()) { <div class="options-warning" role="status">{{ optionsError() }} The project filter may be incomplete.</div> }
        @if (errorMessage()) { <div class="error-state" role="alert"><mat-icon>error_outline</mat-icon><span>{{ errorMessage() }}</span><button mat-button (click)="load()">Retry</button></div> }
        @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading your tasks…</span></div> }
        @if (!loading() && !errorMessage() && tasks().length === 0) { <div class="empty-state"><span><mat-icon>task_alt</mat-icon></span><b>No tasks found</b><p>Your assigned project tasks will appear here.</p></div> }
        @if (!loading() && !errorMessage() && tasks().length > 0) { <div class="table-wrap"><table mat-table [dataSource]="tasks()" aria-label="My assigned tasks">
          <ng-container matColumnDef="task"><th mat-header-cell *matHeaderCellDef>Task</th><td mat-cell *matCellDef="let item"><b>{{ item.title }}</b><small>{{ item.progressPercent }}% complete</small></td></ng-container>
          <ng-container matColumnDef="project"><th mat-header-cell *matHeaderCellDef>Project</th><td mat-cell *matCellDef="let item"><b>{{ item.projectName }}</b><small>{{ item.projectCode }}</small></td></ng-container>
          <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let item"><span class="status-chip" [class]="'status-' + item.status.toLowerCase()"><i></i>{{ statusLabel(item.status) }}</span></td></ng-container>
          <ng-container matColumnDef="due"><th mat-header-cell *matHeaderCellDef>Due date</th><td mat-cell *matCellDef="let item">{{ item.dueDate ? (item.dueDate | date:'mediumDate') : 'No due date' }}</td></ng-container>
          <ng-container matColumnDef="details"><th mat-header-cell *matHeaderCellDef></th><td mat-cell *matCellDef="let item"><a mat-stroked-button [routerLink]="['/employee/tasks', item.id]">View task<mat-icon>arrow_forward</mat-icon></a></td></ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table></div><mat-paginator [length]="totalElements()" [pageIndex]="pageIndex()" [pageSize]="pageSize()" [pageSizeOptions]="[10,20,50]" (page)="changePage($event)" showFirstLastButtons aria-label="My tasks pagination"></mat-paginator> }
      </section>
      <p class="hours-note"><mat-icon>info_outline</mat-icon>Approved logged hours are not part of the task response.</p>
    </div>
  `,
  styles: [`
    .page-head{margin-bottom:22px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.task-card{overflow:hidden;background:#fff;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08}.filters{display:flex;align-items:center;gap:12px;padding:18px 18px 3px}.filters mat-form-field{width:min(260px,100%)}.filters button{height:42px;margin-top:-18px}.options-warning{padding:10px 16px;color:#82651f;background:#fff7e5;font-size:11px}.table-wrap{overflow-x:auto}table{width:100%;min-width:700px}.mat-mdc-header-row{height:46px;background:#f7f9fc}.mat-mdc-header-cell{color:#78869a;font-size:10px;font-weight:800}.mat-mdc-cell{height:64px;color:#56657a;font-size:11px;border-bottom-color:#edf1f5}.mat-mdc-cell b,.mat-mdc-cell small{display:block}.mat-mdc-cell b{color:#34465e}.mat-mdc-cell small{margin-top:4px;color:#8b97a8;font-size:9px}.mat-column-details{width:130px}.mat-column-details a{height:34px;font-size:10px}.mat-column-details mat-icon{font-size:15px;width:15px;height:15px;margin-left:4px}.status-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;border-radius:18px;font-size:10px;font-weight:700;white-space:nowrap}.status-chip i{width:6px;height:6px;border-radius:50%;background:currentColor}.status-todo{color:#577ba0;background:#edf4fb}.status-in_progress{color:#39759a;background:#eaf4fa}.status-blocked{color:#9a762e;background:#fbf4df}.status-completed{color:#338068;background:#e9f5ef}.status-cancelled{color:#a4564e;background:#fff0ee}.loading{height:190px;display:flex;align-items:center;justify-content:center;gap:12px;color:#718097;font-size:12px}.empty-state{min-height:210px;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;color:#34465e}.empty-state>span{display:grid;place-items:center;width:46px;height:46px;margin-bottom:12px;border-radius:14px;background:#edf3fa;color:#5079a0}.empty-state p{margin:7px 0 0;color:#8995a5;font-size:11px}.error-state{display:flex;align-items:center;gap:9px;padding:13px 18px;color:#a43329;background:#fff4f2;font-size:12px}.error-state button{margin-left:auto}.hours-note{display:flex;align-items:center;gap:6px;margin:13px 0 0;color:#8a96a7;font-size:10px}.hours-note mat-icon{font-size:16px;width:16px;height:16px}@media(max-width:700px){.filters{align-items:stretch;flex-direction:column;gap:0;padding:16px 12px 3px}.filters mat-form-field{width:100%}.filters button{margin:0 0 7px}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyTasksComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(TaskManagementService);
  private readonly options = inject(TaskOptionsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly form = this.fb.group({ projectId: this.fb.control<number | null>(null), status: this.fb.nonNullable.control<TaskStatus | ''>('') });
  readonly projects = signal<ProjectSummary[]>([]);
  readonly tasks = signal<TaskRecord[]>([]);
  readonly statuses = TASK_STATUSES;
  readonly columns = ['task', 'project', 'status', 'due', 'details'];
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly optionsError = signal('');
  readonly totalElements = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(20);
  private projectFilter: number | null = null;
  private statusFilter: TaskStatus | '' = '';
  ngOnInit(): void {
    this.options.projects().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: projects => this.projects.set(projects), error: error => this.optionsError.set(apiErrorMessage(error, 'Project filter choices could not be loaded.')) });
    this.load();
  }
  statusLabel(status: TaskStatus): string { return status.replace('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()); }
  applyFilters(): void { const value = this.form.getRawValue(); this.projectFilter = value.projectId; this.statusFilter = value.status; this.pageIndex.set(0); this.load(); }
  clearFilters(): void { this.form.reset({ projectId: null, status: '' }); this.applyFilters(); }
  changePage(event: PageEvent): void { this.pageIndex.set(event.pageIndex); this.pageSize.set(event.pageSize); this.load(); }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.listOwn(this.pageIndex(), this.pageSize(), this.projectFilter, this.statusFilter).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => { this.tasks.set(page.content); this.totalElements.set(page.totalElements); this.loading.set(false); },
      error: error => { this.tasks.set([]); this.totalElements.set(0); this.errorMessage.set(apiErrorMessage(error, 'Your tasks could not be loaded.')); this.loading.set(false); },
    });
  }
}
