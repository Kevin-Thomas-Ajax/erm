import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { TaskRecord } from '../../../core/tasks/task.models';
import { TimesheetManagementService } from '../../../core/timesheets/timesheet-management.service';
import { TimesheetOptionsService } from '../../../core/timesheets/timesheet-options.service';
import { TimesheetRecord, TimesheetSummary } from '../../../core/timesheets/timesheet.models';
import { apiErrorMessage } from '../../../core/api/api-error';

function localDate(value: Date): string { return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`; }
function weekBounds(dateString: string): { from: string; to: string } {
  const date = new Date(`${dateString}T12:00:00`); const day = (date.getDay() + 6) % 7;
  const monday = new Date(date); monday.setDate(date.getDate() - day);
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
  return { from: localDate(monday), to: localDate(sunday) };
}

@Component({
  selector: 'erm-my-timesheets', standalone: true,
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatPaginatorModule, MatProgressSpinnerModule, MatSelectModule, MatTableModule],
  template: `
    <div class="page-content"><header class="page-head"><div><p class="eyebrow">EMPLOYEE WORKSPACE</p><h1 class="page-heading">My timesheets</h1><p class="page-subtitle">Log working hours and review approved time entries.</p></div><a mat-flat-button color="primary" routerLink="/employee/timesheets/new"><mat-icon>add</mat-icon>Log hours</a></header>
      <section class="summary-grid"><mat-card class="summary-card"><mat-card-content><div class="summary-heading"><div><span class="summary-label">DAILY HOURS</span><b>{{ selectedDate() | date:'fullDate' }}</b></div><div class="date-nav"><button mat-icon-button aria-label="Previous day" (click)="shiftDate(-1)"><mat-icon>chevron_left</mat-icon></button><button mat-icon-button aria-label="Next day" [disabled]="selectedDate() >= today" (click)="shiftDate(1)"><mat-icon>chevron_right</mat-icon></button></div></div><mat-form-field appearance="outline" class="selected-date"><mat-label>Summary date</mat-label><input matInput type="date" [max]="today" [value]="selectedDate()" (change)="setSelectedDate($any($event.target).value)"></mat-form-field><div class="hours-total">{{ dailyHours() | number:'1.2-2' }} <small>hours</small></div><p class="summary-foot">Actual logged hours for the selected day</p></mat-card-content></mat-card>
        <mat-card class="summary-card"><mat-card-content><span class="summary-label">WEEKLY HOURS</span><b class="week-label">{{ weekBounds().from | date:'mediumDate' }} – {{ weekBounds().to | date:'mediumDate' }}</b><div class="hours-total">{{ weeklyHours() | number:'1.2-2' }} <small>hours</small></div><p class="summary-foot">Monday through Sunday · actual logged hours</p></mat-card-content></mat-card>
      </section>
      @if (summaryLoading()) { <div class="summary-loading"><mat-spinner diameter="20"></mat-spinner><span>Refreshing hour summaries…</span></div> }
      @if (summaryError()) { <div class="summary-error" role="alert"><mat-icon>error_outline</mat-icon>{{ summaryError() }}</div> }
      <section class="entry-card"><header class="entry-heading"><div><h2>Time entries</h2><p>Only your entries are shown. Submitted entries are automatically approved.</p></div><span class="approved-note"><i></i>Approved automatically</span></header>
        <form class="filters" [formGroup]="filterForm" (ngSubmit)="applyFilters()"><mat-form-field appearance="outline"><mat-label>Project</mat-label><mat-select formControlName="projectId"><mat-option [value]="null">All projects</mat-option>@for (project of projects(); track project.id) { <mat-option [value]="project.id">{{ project.name }} · {{ project.code }}</mat-option> }</mat-select></mat-form-field><mat-form-field appearance="outline"><mat-label>Task</mat-label><mat-select formControlName="taskId"><mat-option [value]="null">All tasks</mat-option>@for (task of tasks(); track task.id) { <mat-option [value]="task.id">{{ task.title }}</mat-option> }</mat-select></mat-form-field><mat-form-field appearance="outline"><mat-label>From date</mat-label><input matInput type="date" formControlName="fromDate"></mat-form-field><mat-form-field appearance="outline"><mat-label>To date</mat-label><input matInput type="date" formControlName="toDate">@if (filterForm.hasError('dateRange')) { <mat-error>To date must be on or after from date.</mat-error> }</mat-form-field><button mat-stroked-button type="submit">Apply</button><button mat-button type="button" (click)="clearFilters()">Clear</button></form>
        @if (loading()) { <div class="loading"><mat-spinner diameter="30"></mat-spinner><span>Loading timesheets…</span></div> }
        @if (errorMessage()) { <div class="error-state" role="alert"><mat-icon>error_outline</mat-icon><span>{{ errorMessage() }}</span><button mat-button (click)="load()">Retry</button></div> }
        @if (!loading() && !errorMessage() && entries().length === 0) { <div class="empty-state"><span><mat-icon>schedule</mat-icon></span><b>No time entries found</b><p>Log hours against a task assigned to you, or adjust the date filters.</p><a mat-stroked-button routerLink="/employee/timesheets/new">Log hours</a></div> }
        @if (!loading() && !errorMessage() && entries().length > 0) { <div class="table-wrap"><table mat-table [dataSource]="entries()" aria-label="My timesheet entries">
          <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Work date</th><td mat-cell *matCellDef="let item">{{ item.workDate | date:'mediumDate' }}</td></ng-container>
          <ng-container matColumnDef="task"><th mat-header-cell *matHeaderCellDef>Task</th><td mat-cell *matCellDef="let item"><b>{{ item.taskTitle }}</b><small>{{ item.projectName }} · {{ item.projectCode }}</small></td></ng-container>
          <ng-container matColumnDef="hours"><th mat-header-cell *matHeaderCellDef>Hours</th><td mat-cell *matCellDef="let item"><b>{{ item.workingHours | number:'1.2-2' }}</b></td></ng-container>
          <ng-container matColumnDef="notes"><th mat-header-cell *matHeaderCellDef>Notes</th><td mat-cell *matCellDef="let item">{{ item.notes || '—' }}</td></ng-container>
          <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let item"><span class="approved-chip"><i></i>{{ item.status }}</span></td></ng-container>
          <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef><span class="visually-hidden">Actions</span></th><td mat-cell *matCellDef="let item"><a mat-icon-button [routerLink]="['/employee/timesheets', item.id]" [attr.aria-label]="'View timesheet ' + item.id"><mat-icon>visibility</mat-icon></a><a mat-icon-button [routerLink]="['/employee/timesheets', item.id, 'edit']" [attr.aria-label]="'Edit timesheet ' + item.id"><mat-icon>edit</mat-icon></a></td></ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table></div><mat-paginator [length]="totalElements()" [pageIndex]="pageIndex()" [pageSize]="pageSize()" [pageSizeOptions]="[10,20,50]" (page)="changePage($event)" showFirstLastButtons aria-label="My timesheets pagination"></mat-paginator> }
      </section>
    </div>
  `,
  styles: [`
    .page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:19px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.page-head>a{height:41px;border-radius:8px}.page-head>a mat-icon{margin-right:6px}.summary-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px;margin-bottom:12px}.summary-card,.entry-card{border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.summary-card mat-card-content{padding:16px 19px}.summary-heading{display:flex;justify-content:space-between;align-items:flex-start}.summary-label{display:block;margin-bottom:7px;color:#8190a3;font-size:9px;font-weight:800;letter-spacing:.14em}.summary-heading b,.week-label{color:#34465e;font-size:12px}.date-nav{display:flex;margin:-8px -8px 0 0}.selected-date{display:block;width:190px;margin-top:8px}.selected-date .mat-mdc-form-field-subscript-wrapper{display:none}.hours-total{color:#315f8b;font:800 27px Manrope,sans-serif}.hours-total small{color:#8793a4;font:600 11px Inter,sans-serif}.summary-foot{margin:6px 0 0;color:#8995a5;font-size:10px}.week-label{display:block;margin-bottom:16px}.summary-loading{display:flex;align-items:center;gap:9px;margin:7px 0 14px;color:#8793a4;font-size:10px}.summary-error{display:flex;align-items:center;gap:8px;margin:8px 0 14px;padding:10px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:11px}.entry-card{overflow:hidden;margin-top:13px;padding-top:17px}.entry-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 18px 10px}.entry-heading h2{margin:0;color:#2e425b;font-size:16px}.entry-heading p{margin:5px 0 0;color:#8793a4;font-size:10px}.approved-note{display:flex;align-items:center;gap:6px;color:#43806e;font-size:10px;white-space:nowrap}.approved-note i,.approved-chip i{width:6px;height:6px;border-radius:50%;background:currentColor}.filters{display:grid;grid-template-columns:repeat(4,minmax(130px,1fr));gap:0 10px;padding:5px 17px 1px}.filters mat-form-field{width:100%}.filters button{height:40px;margin-top:1px}.table-wrap{overflow-x:auto}table{width:100%;min-width:790px}.mat-mdc-header-row{height:44px;background:#f7f9fc}.mat-mdc-header-cell{color:#78869a;font-size:10px;font-weight:800}.mat-mdc-cell{height:59px;color:#56657a;font-size:11px;border-bottom-color:#edf1f5}.mat-mdc-cell b,.mat-mdc-cell small{display:block}.mat-mdc-cell b{color:#34465e}.mat-mdc-cell small{margin-top:4px;color:#8995a5;font-size:9px}.mat-column-actions{width:82px}.approved-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 8px;border-radius:16px;background:#e9f5ef;color:#338068;font-size:9px;font-weight:800}.loading{height:175px;display:flex;align-items:center;justify-content:center;gap:11px;color:#77859a;font-size:11px}.error-state{display:flex;align-items:center;gap:8px;padding:12px 16px;background:#fff4f2;color:#a43329;font-size:11px}.error-state button{margin-left:auto}.empty-state{min-height:190px;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;color:#34465e}.empty-state>span{display:grid;place-items:center;width:44px;height:44px;margin-bottom:10px;border-radius:13px;background:#edf3fa;color:#5079a0}.empty-state p{margin:7px 12px 13px;color:#8995a5;font-size:11px}.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}@media(max-width:850px){.filters{grid-template-columns:repeat(2,1fr)}}@media(max-width:620px){.page-head{align-items:flex-start;flex-direction:column}.page-head>a{align-self:stretch;justify-content:center}.summary-grid{grid-template-columns:1fr}.filters{grid-template-columns:1fr;padding:5px 11px}.entry-heading{align-items:flex-start;flex-direction:column}.approved-note{margin-bottom:5px}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyTimesheetsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(TimesheetManagementService);
  private readonly options = inject(TimesheetOptionsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly today = localDate(new Date());
  readonly selectedDate = signal(this.today);
  readonly projects = signal<Array<{ id: number; code: string; name: string }>>([]);
  readonly tasks = signal<TaskRecord[]>([]);
  readonly entries = signal<TimesheetRecord[]>([]);
  readonly summary = signal<TimesheetSummary | null>(null);
  readonly loading = signal(true);
  readonly summaryLoading = signal(true);
  readonly errorMessage = signal('');
  readonly summaryError = signal('');
  readonly totalElements = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(20);
  readonly columns = ['date', 'task', 'hours', 'notes', 'status', 'actions'];
  readonly filterForm = this.fb.group({ projectId: this.fb.control<number | null>(null), taskId: this.fb.control<number | null>(null), fromDate: this.fb.nonNullable.control(''), toDate: this.fb.nonNullable.control('') }, { validators: (control: AbstractControl): ValidationErrors | null => {
    const from = control.get('fromDate')?.value as string; const to = control.get('toDate')?.value as string;
    return from && to && to < from ? { dateRange: true } : null;
  } });
  private filters = { projectId: null as number | null, taskId: null as number | null, fromDate: '', toDate: '' };

  ngOnInit(): void {
    this.options.ownTasks().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => {
      this.tasks.set(value);
      const uniqueProjects = new Map(value.map(task => [task.projectId, { id: task.projectId, code: task.projectCode, name: task.projectName }]));
      this.projects.set([...uniqueProjects.values()].sort((left, right) => left.name.localeCompare(right.name)));
    } });
    this.load(); this.loadSummary();
  }
  weekBounds(): { from: string; to: string } { return weekBounds(this.selectedDate()); }
  dailyHours(): number { return Number(this.summary()?.dailyTotals.find(item => item.workDate === this.selectedDate())?.totalHours ?? 0); }
  weeklyHours(): number { return Number(this.summary()?.weeklyTotals.find(item => item.weekStart === this.weekBounds().from)?.totalHours ?? 0); }
  setSelectedDate(value: string): void { if (!value || value > this.today) return; this.selectedDate.set(value); this.loadSummary(); }
  shiftDate(offset: number): void { const date = new Date(`${this.selectedDate()}T12:00:00`); date.setDate(date.getDate() + offset); const next = localDate(date); if (next <= this.today) this.setSelectedDate(next); }
  applyFilters(): void {
    if (this.filterForm.invalid) { this.filterForm.markAllAsTouched(); return; }
    const value = this.filterForm.getRawValue(); this.filters = { projectId: value.projectId, taskId: value.taskId, fromDate: value.fromDate, toDate: value.toDate };
    this.pageIndex.set(0); this.load();
  }
  clearFilters(): void { this.filterForm.reset({ projectId: null, taskId: null, fromDate: '', toDate: '' }); this.applyFilters(); }
  changePage(event: PageEvent): void { this.pageIndex.set(event.pageIndex); this.pageSize.set(event.pageSize); this.load(); }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.listOwn(this.pageIndex(), this.pageSize(), this.filters.projectId, this.filters.taskId, this.filters.fromDate, this.filters.toDate).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => { this.entries.set(page.content); this.totalElements.set(page.totalElements); this.loading.set(false); },
      error: error => { this.entries.set([]); this.totalElements.set(0); this.errorMessage.set(apiErrorMessage(error, 'Your timesheets could not be loaded.')); this.loading.set(false); },
    });
  }
  loadSummary(): void {
    const bounds = this.weekBounds(); this.summaryLoading.set(true); this.summaryError.set('');
    this.service.ownSummary(bounds.from, bounds.to).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: summary => { this.summary.set(summary); this.summaryLoading.set(false); },
      error: error => { this.summaryError.set(apiErrorMessage(error, 'Hour summaries could not be loaded.')); this.summaryLoading.set(false); },
    });
  }
}
