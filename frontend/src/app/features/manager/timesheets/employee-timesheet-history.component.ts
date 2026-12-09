import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { EmployeeManagementService } from '../../../core/employee/employee-management.service';
import { EmployeeRecord } from '../../../core/employee/employee-management.models';
import { TimesheetManagementService } from '../../../core/timesheets/timesheet-management.service';
import { TimesheetRecord } from '../../../core/timesheets/timesheet.models';
import { apiErrorMessage } from '../../../core/api/api-error';

@Component({
  selector: 'erm-employee-timesheet-history', standalone: true,
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatPaginatorModule, MatProgressSpinnerModule, MatTableModule],
  template: `<div class="page-content"><a class="back" [routerLink]="['/manager/employees', employeeId]"><mat-icon>arrow_back</mat-icon>Employee details</a>
    @if (employee(); as person) { <header class="head"><div><p class="eyebrow">EMPLOYEE TIME HISTORY · {{ person.employeeCode }}</p><h1 class="page-heading">{{ person.firstName }} {{ person.lastName }}</h1><p class="page-subtitle">{{ person.jobTitle || 'Employee' }} · {{ person.email || 'No email' }}</p></div></header> }
    @if (employeeError()) { <div class="error" role="alert">{{ employeeError() }}</div> }
    <form class="filters" [formGroup]="form" (ngSubmit)="apply()"><mat-form-field appearance="outline"><mat-label>From date</mat-label><input matInput type="date" formControlName="fromDate"></mat-form-field><mat-form-field appearance="outline"><mat-label>To date</mat-label><input matInput type="date" formControlName="toDate"></mat-form-field><button mat-flat-button color="primary" type="submit">Apply</button><button mat-button type="button" (click)="clear()">Clear</button></form>
    @if (loading()) { <div class="state"><mat-spinner diameter="30"></mat-spinner>Loading employee history…</div> } @if (error()) { <div class="error" role="alert"><mat-icon>error_outline</mat-icon>{{ error() }}<button mat-button (click)="load()">Retry</button></div> }
    @if (!loading() && !error() && entries().length === 0) { <div class="empty"><mat-icon>schedule</mat-icon><b>No time entries in this range</b><p>Choose a different date range to see logged work.</p></div> }
    @if (!loading() && !error() && entries().length > 0) { <div class="table-wrap"><table mat-table [dataSource]="entries()" aria-label="Employee timesheet history">
      <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Work date</th><td mat-cell *matCellDef="let item">{{ item.workDate | date:'mediumDate' }}</td></ng-container><ng-container matColumnDef="task"><th mat-header-cell *matHeaderCellDef>Task / project</th><td mat-cell *matCellDef="let item"><b>{{ item.taskTitle }}</b><small>{{ item.projectName }} · {{ item.projectCode }}</small></td></ng-container><ng-container matColumnDef="hours"><th mat-header-cell *matHeaderCellDef>Hours</th><td mat-cell *matCellDef="let item">{{ item.workingHours | number:'1.2-2' }}</td></ng-container><ng-container matColumnDef="notes"><th mat-header-cell *matHeaderCellDef>Notes</th><td mat-cell *matCellDef="let item">{{ item.notes || '—' }}</td></ng-container><ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let item"><span class="approved">{{ item.status }}</span></td></ng-container><ng-container matColumnDef="details"><th mat-header-cell *matHeaderCellDef>Details</th><td mat-cell *matCellDef="let item"><a mat-icon-button [routerLink]="['/manager/timesheets', item.id]" [attr.aria-label]="'View entry ' + item.id"><mat-icon>visibility</mat-icon></a></td></ng-container><tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
    </table></div><mat-paginator [length]="total()" [pageIndex]="page()" [pageSize]="size()" [pageSizeOptions]="[10,20,50]" (page)="pageChanged($event)" showFirstLastButtons aria-label="Employee history pages"></mat-paginator> }
    <p class="note">The history API provides paginated entries, not daily or weekly aggregate totals. Hours shown here are actual approved entries.</p>
  </div>`,
  styles: [`.back{display:inline-flex;align-items:center;gap:5px;margin-bottom:18px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back mat-icon{font-size:17px;width:17px;height:17px}.head{margin-bottom:14px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.14em}.filters{display:flex;align-items:start;gap:10px;padding:14px 14px 0;margin-bottom:13px;background:#fff;border:1px solid #e6ebf2;border-radius:12px}.filters button{height:45px;border-radius:8px}.table-wrap{overflow:auto;background:white;border:1px solid #e6ebf2;border-radius:12px}table{width:100%}td small{display:block;margin-top:4px;color:#8995a5;font-size:10px}.approved{color:#43806e;font-size:10px;font-weight:700}.state,.empty{min-height:170px;display:flex;align-items:center;justify-content:center;gap:10px;color:#77859a}.empty{flex-direction:column;border:1px dashed #dbe2eb;border-radius:12px;background:white}.empty b{color:#40536c}.empty p{margin:0;font-size:11px}.error{display:flex;align-items:center;gap:8px;padding:12px;border-radius:8px;background:#fff0ef;color:#a43329}.error button{margin-left:auto}.note{margin-top:12px;color:#8995a5;font-size:10px}@media(max-width:560px){.filters{display:grid;grid-template-columns:1fr 1fr}.filters button{width:100%}}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeTimesheetHistoryComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly employees = inject(EmployeeManagementService);
  private readonly service = inject(TimesheetManagementService);
  private readonly destroyRef = inject(DestroyRef);
  readonly employeeId = Number(this.route.snapshot.paramMap.get('employeeId'));
  readonly employee = signal<EmployeeRecord | null>(null);
  readonly employeeError = signal('');
  readonly entries = signal<TimesheetRecord[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly total = signal(0);
  readonly page = signal(0);
  readonly size = signal(20);
  readonly columns = ['date', 'task', 'hours', 'notes', 'status', 'details'];
  readonly form = this.fb.nonNullable.group({ fromDate: '', toDate: '' });
  private fromDate = ''; private toDate = '';
  ngOnInit(): void {
    this.employees.getById(this.employeeId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: person => this.employee.set(person), error: err => this.employeeError.set(apiErrorMessage(err, 'Employee profile could not be loaded.')) });
    this.load();
  }
  apply(): void { const range = this.form.getRawValue(); if (range.fromDate && range.toDate && range.toDate < range.fromDate) { this.form.controls.toDate.setErrors({ dateRange: true }); return; } this.fromDate = range.fromDate; this.toDate = range.toDate; this.page.set(0); this.load(); }
  clear(): void { this.form.reset({ fromDate: '', toDate: '' }); this.fromDate = ''; this.toDate = ''; this.page.set(0); this.load(); }
  pageChanged(event: PageEvent): void { this.page.set(event.pageIndex); this.size.set(event.pageSize); this.load(); }
  load(): void { this.loading.set(true); this.error.set(''); this.service.employeeHistory(this.employeeId, this.page(), this.size(), this.fromDate, this.toDate).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: result => { this.entries.set(result.content); this.total.set(result.totalElements); this.loading.set(false); }, error: err => { this.entries.set([]); this.total.set(0); this.error.set(apiErrorMessage(err, 'Employee timesheets could not be loaded.')); this.loading.set(false); } }); }
}
