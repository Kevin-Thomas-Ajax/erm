import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { AllocationManagementService } from '../../../core/allocations/allocation-management.service';
import { AllocationOptionsService } from '../../../core/allocations/allocation-options.service';
import { AllocationFilters, AllocationRecord, AllocationStatus } from '../../../core/allocations/allocation.models';
import { EmployeeRecord } from '../../../core/employee/employee-management.models';
import { ProjectSummary } from '../../../core/projects/project.models';
import { apiErrorMessage } from '../../../core/api/api-error';

const STATUSES: AllocationStatus[] = ['ACTIVE', 'COMPLETED', 'CANCELLED'];

@Component({
  selector: 'erm-allocation-directory', standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatPaginatorModule, MatProgressSpinnerModule, MatSelectModule, MatTableModule],
  template: `
    <div class="page-content"><header class="page-head"><div><p class="eyebrow">RESOURCE PLANNING</p><h1 class="page-heading">Allocations</h1><p class="page-subtitle">Review employee commitments and project assignments.</p></div><a mat-flat-button color="primary" routerLink="/manager/allocations/new"><mat-icon>add</mat-icon>Create allocation</a></header>
      <section class="directory-card"><form class="filters" [formGroup]="form" (ngSubmit)="applyFilters()">
        <mat-form-field appearance="outline"><mat-label>Employee</mat-label><mat-select formControlName="employeeId"><mat-option [value]="null">All employees</mat-option>@for (employee of employees(); track employee.id) { <mat-option [value]="employee.id">{{ employee.firstName }} {{ employee.lastName }} · {{ employee.employeeCode }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Project</mat-label><mat-select formControlName="projectId"><mat-option [value]="null">All projects</mat-option>@for (project of projects(); track project.id) { <mat-option [value]="project.id">{{ project.name }} · {{ project.code }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Status</mat-label><mat-select formControlName="status"><mat-option value="">All statuses</mat-option>@for (status of statuses; track status) { <mat-option [value]="status">{{ statusLabel(status) }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Overlapping from</mat-label><input matInput type="date" formControlName="fromDate"></mat-form-field><mat-form-field appearance="outline"><mat-label>Overlapping through</mat-label><input matInput type="date" formControlName="toDate">@if (form.hasError('dateRange')) { <mat-error>End date must be on or after start date.</mat-error> }</mat-form-field>
        <button mat-stroked-button type="submit" class="apply-button">Apply</button><button mat-button type="button" (click)="clearFilters()">Clear</button>
      </form>
      @if (optionsError()) { <div class="options-warning" role="status">{{ optionsError() }} Filter choices may be incomplete.</div> }
      @if (errorMessage()) { <div class="error-state" role="alert"><mat-icon>error_outline</mat-icon><span>{{ errorMessage() }}</span><button mat-button (click)="load()">Retry</button></div> }
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading allocations…</span></div> }
      @if (!loading() && !errorMessage() && allocations().length === 0) { <div class="empty-state"><span><mat-icon>pie_chart_outline</mat-icon></span><b>{{ hasFilters() ? 'No matching allocations' : 'No allocations yet' }}</b><p>{{ hasFilters() ? 'Adjust the filters to see other allocation records.' : 'Create an allocation to assign an employee to a project.' }}</p>@if (!hasFilters()) { <a mat-stroked-button routerLink="/manager/allocations/new">Create allocation</a> }</div> }
      @if (!loading() && !errorMessage() && allocations().length > 0) { <div class="table-wrap"><table mat-table [dataSource]="allocations()" aria-label="Resource allocations">
        <ng-container matColumnDef="id"><th mat-header-cell *matHeaderCellDef>ID</th><td mat-cell *matCellDef="let item">#{{ item.id }}</td></ng-container>
        <ng-container matColumnDef="employee"><th mat-header-cell *matHeaderCellDef>Employee</th><td mat-cell *matCellDef="let item"><b>{{ item.firstName }} {{ item.lastName }}</b><small>{{ item.employeeCode }}</small></td></ng-container>
        <ng-container matColumnDef="project"><th mat-header-cell *matHeaderCellDef>Project</th><td mat-cell *matCellDef="let item"><b>{{ item.projectName }}</b><small>{{ item.projectCode }}</small></td></ng-container>
        <ng-container matColumnDef="percentage"><th mat-header-cell *matHeaderCellDef>Allocation</th><td mat-cell *matCellDef="let item"><span class="percent">{{ item.allocationPercentage }}%</span></td></ng-container>
        <ng-container matColumnDef="dates"><th mat-header-cell *matHeaderCellDef>Dates</th><td mat-cell *matCellDef="let item"><span class="dates">{{ item.startDate | date:'mediumDate' }} – {{ item.endDate ? (item.endDate | date:'mediumDate') : 'Open' }}</span></td></ng-container>
        <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let item"><span class="status-chip" [class]="'status-' + item.status.toLowerCase()"><i></i>{{ statusLabel(item.status) }}</span></td></ng-container>
        <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef><span class="visually-hidden">Actions</span></th><td mat-cell *matCellDef="let item"><a mat-icon-button [routerLink]="['/manager/allocations', item.id]" [attr.aria-label]="'View allocation ' + item.id"><mat-icon>visibility</mat-icon></a>@if (item.status === 'ACTIVE') { <a mat-icon-button [routerLink]="['/manager/allocations', item.id, 'edit']" [attr.aria-label]="'Edit allocation ' + item.id"><mat-icon>edit</mat-icon></a> }</td></ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
      </table></div><mat-paginator [length]="totalElements()" [pageIndex]="pageIndex()" [pageSize]="pageSize()" [pageSizeOptions]="[10,20,50]" (page)="changePage($event)" showFirstLastButtons aria-label="Allocation directory pagination"></mat-paginator> }
      </section>
    </div>
  `,
  styles: [`
    .page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:22px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.page-head>a{height:42px;border-radius:8px}.page-head>a mat-icon{margin-right:6px}.directory-card{overflow:hidden;background:#fff;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08}.filters{display:grid;grid-template-columns:repeat(3,minmax(150px,1fr));gap:0 12px;padding:18px 18px 4px}.filters mat-form-field{width:100%}.filters mat-button,.filters button{align-self:start;height:42px;margin-top:2px}.apply-button{border-radius:8px;color:#436c96}.table-wrap{overflow-x:auto}table{width:100%;min-width:920px}.mat-mdc-header-row{height:46px;background:#f7f9fc}.mat-mdc-header-cell{color:#78869a;font-size:10px;font-weight:800}.mat-mdc-cell{height:62px;color:#56657a;font-size:11px;border-bottom-color:#edf1f5}.mat-mdc-cell b,.mat-mdc-cell small{display:block}.mat-mdc-cell b{color:#34465e}.mat-mdc-cell small{margin-top:4px;color:#8b97a8;font-size:9px}.mat-column-id{width:65px}.mat-column-percentage{width:95px}.mat-column-status{width:120px}.mat-column-actions{width:85px}.percent{padding:6px 8px;border-radius:8px;background:#edf3fa;color:#456f98;font-weight:800}.dates{white-space:nowrap;color:#68778c}.status-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;border-radius:18px;font-size:10px;font-weight:700;white-space:nowrap}.status-chip i{width:6px;height:6px;border-radius:50%;background:currentColor}.status-active{color:#338068;background:#e9f5ef}.status-completed{color:#69788c;background:#eef1f5}.status-cancelled{color:#a4564e;background:#fff0ee}.loading{height:200px;display:flex;align-items:center;justify-content:center;gap:12px;color:#718097;font-size:12px}.empty-state{min-height:225px;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;color:#34465e}.empty-state>span{display:grid;place-items:center;width:46px;height:46px;margin-bottom:12px;border-radius:14px;background:#edf3fa;color:#5079a0}.empty-state p{margin:7px 0 15px;color:#8995a5;font-size:11px}.error-state{display:flex;align-items:center;gap:9px;padding:13px 18px;color:#a43329;background:#fff4f2;font-size:12px}.error-state button{margin-left:auto}.options-warning{padding:10px 16px;color:#82651f;background:#fff7e5;font-size:11px}.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}@media(max-width:800px){.filters{grid-template-columns:1fr 1fr}.page-head{align-items:flex-start;flex-direction:column}.page-head>a{align-self:stretch;justify-content:center}}@media(max-width:520px){.filters{grid-template-columns:1fr;padding:16px 12px 4px}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AllocationDirectoryComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(AllocationManagementService);
  private readonly optionsService = inject(AllocationOptionsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly form = this.fb.group({ employeeId: this.fb.control<number | null>(null), projectId: this.fb.control<number | null>(null), status: this.fb.nonNullable.control<AllocationStatus | ''>(''), fromDate: this.fb.nonNullable.control(''), toDate: this.fb.nonNullable.control('') }, { validators: group => {
    const from = group.get('fromDate')?.value as string; const to = group.get('toDate')?.value as string;
    return from && to && to < from ? { dateRange: true } : null;
  } });
  readonly employees = signal<EmployeeRecord[]>([]);
  readonly projects = signal<ProjectSummary[]>([]);
  readonly allocations = signal<AllocationRecord[]>([]);
  readonly statuses = STATUSES;
  readonly columns = ['id', 'employee', 'project', 'percentage', 'dates', 'status', 'actions'];
  readonly loading = signal(true);
  readonly optionsError = signal('');
  readonly errorMessage = signal('');
  readonly totalElements = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(20);
  private filters: AllocationFilters = { employeeId: null, projectId: null, status: '', fromDate: '', toDate: '' };

  ngOnInit(): void {
    this.optionsService.employees().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => this.employees.set(value), error: () => this.optionsError.set('Employee filter options could not be loaded.') });
    this.optionsService.projects().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => this.projects.set(value), error: () => this.optionsError.set('Project filter options could not be loaded.') });
    this.load();
  }
  statusLabel(status: AllocationStatus): string { return status.charAt(0) + status.slice(1).toLowerCase(); }
  hasFilters(): boolean { return Boolean(this.filters.employeeId || this.filters.projectId || this.filters.status || this.filters.fromDate || this.filters.toDate); }
  applyFilters(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue();
    this.filters = { employeeId: value.employeeId, projectId: value.projectId, status: value.status ?? '', fromDate: value.fromDate, toDate: value.toDate };
    this.pageIndex.set(0); this.load();
  }
  clearFilters(): void { this.form.reset({ employeeId: null, projectId: null, status: '', fromDate: '', toDate: '' }); this.applyFilters(); }
  changePage(event: PageEvent): void { this.pageIndex.set(event.pageIndex); this.pageSize.set(event.pageSize); this.load(); }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.list(this.pageIndex(), this.pageSize(), this.filters).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => { this.allocations.set(page.content); this.totalElements.set(page.totalElements); this.loading.set(false); },
      error: error => { this.allocations.set([]); this.totalElements.set(0); this.errorMessage.set(apiErrorMessage(error, 'Allocations could not be loaded.')); this.loading.set(false); },
    });
  }
}
