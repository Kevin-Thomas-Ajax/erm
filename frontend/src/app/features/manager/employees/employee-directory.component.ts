import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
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
import { apiErrorMessage } from '../../../core/api/api-error';

@Component({
  selector: 'erm-employee-directory', standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatPaginatorModule, MatProgressSpinnerModule, MatTableModule],
  template: `
    <div class="page-content">
      <header class="page-head"><div><p class="eyebrow">PEOPLE DIRECTORY</p><h1 class="page-heading">Employees</h1><p class="page-subtitle">Browse employee profiles and manage account-linked information.</p></div><a mat-flat-button color="primary" routerLink="/manager/employees/new"><mat-icon>person_add</mat-icon>Create employee</a></header>
      <section class="directory-card">
        <form class="search-row" (submit)="$event.preventDefault(); search()"><mat-form-field appearance="outline" class="search-field"><mat-label>Search by name or email</mat-label><mat-icon matPrefix>search</mat-icon><input matInput [formControl]="searchControl" placeholder="For example, Avery or avery@company.com"><button mat-icon-button matSuffix type="button" aria-label="Clear search" (click)="clearSearch()" [disabled]="!searchControl.value"><mat-icon>close</mat-icon></button></mat-form-field><button mat-stroked-button type="submit" class="search-button">Search</button></form>
        @if (errorMessage()) { <div class="error-state" role="alert"><mat-icon>error_outline</mat-icon><span>{{ errorMessage() }}</span><button mat-button (click)="load()">Retry</button></div> }
        @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading employees…</span></div> }
        @if (!loading() && !errorMessage() && employees().length === 0) { <div class="empty-state"><span><mat-icon>people_outline</mat-icon></span><b>{{ searchControl.value ? 'No matching employees' : 'No employees yet' }}</b><p>{{ searchControl.value ? 'Try a different name or email.' : 'Create an employee account to get started.' }}</p>@if (!searchControl.value) { <a mat-stroked-button routerLink="/manager/employees/new">Create employee</a> }</div> }
        @if (!loading() && !errorMessage() && employees().length > 0) {
          <div class="table-wrap"><table mat-table [dataSource]="employees()" aria-label="Employee directory">
            <ng-container matColumnDef="employee"><th mat-header-cell *matHeaderCellDef>Employee</th><td mat-cell *matCellDef="let employee"><div class="person-cell"><span class="avatar">{{ initials(employee) }}</span><span><b>{{ employee.firstName }} {{ employee.lastName }}</b><small>{{ employee.employeeCode }}</small></span></div></td></ng-container>
            <ng-container matColumnDef="email"><th mat-header-cell *matHeaderCellDef>Email</th><td mat-cell *matCellDef="let employee">{{ employee.email || '—' }}</td></ng-container>
            <ng-container matColumnDef="username"><th mat-header-cell *matHeaderCellDef>Username</th><td mat-cell *matCellDef="let employee">{{ employee.username || '—' }}</td></ng-container>
            <ng-container matColumnDef="role"><th mat-header-cell *matHeaderCellDef>Role</th><td mat-cell *matCellDef="let employee"><span class="role-badge">EMPLOYEE</span></td></ng-container>
            <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef><span class="visually-hidden">Actions</span></th><td mat-cell *matCellDef="let employee"><div class="actions"><a mat-icon-button [routerLink]="['/manager/employees', employee.id]" [attr.aria-label]="'View ' + employee.firstName + ' ' + employee.lastName"><mat-icon>visibility</mat-icon></a><a mat-icon-button [routerLink]="['/manager/employees', employee.id, 'edit']" [attr.aria-label]="'Edit ' + employee.firstName + ' ' + employee.lastName"><mat-icon>edit</mat-icon></a></div></td></ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table></div>
          <mat-paginator [length]="totalElements()" [pageIndex]="pageIndex()" [pageSize]="pageSize()" [pageSizeOptions]="[10, 20, 50]" (page)="changePage($event)" showFirstLastButtons aria-label="Employee directory pagination"></mat-paginator>
        }
      </section>
    </div>
  `,
  styles: [`
    .page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:22px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.page-head>a{height:42px;border-radius:8px}.page-head>a mat-icon{margin-right:7px}.directory-card{overflow:hidden;background:#fff;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08}.search-row{display:flex;align-items:center;gap:10px;padding:20px 20px 4px}.search-field{width:min(480px,100%)}.search-field mat-icon{color:#76879b}.search-button{height:55px;margin-top:-21px;border-radius:8px;color:#436c96}.table-wrap{overflow-x:auto}table{width:100%;min-width:720px}.mat-mdc-header-row{height:46px;background:#f7f9fc}.mat-mdc-header-cell{color:#78869a;font-size:10px;font-weight:800;letter-spacing:.04em}.mat-mdc-cell{height:64px;color:#526177;font-size:12px;border-bottom-color:#edf1f5}.mat-column-actions{width:100px}.person-cell{display:flex;align-items:center;gap:10px}.person-cell b,.person-cell small{display:block}.person-cell b{color:#30435c;font-size:12px}.person-cell small{margin-top:4px;color:#8b97a8;font-size:10px}.avatar{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:#eaf1f8;color:#456d95;font-size:11px;font-weight:800}.role-badge{padding:5px 8px;border-radius:20px;background:#edf4fb;color:#55799d;font-size:9px;font-weight:800;letter-spacing:.06em}.actions{display:flex}.actions a{width:34px;height:34px;color:#74849a}.actions mat-icon{font-size:18px;width:18px;height:18px}.loading{height:220px;display:flex;align-items:center;justify-content:center;gap:12px;color:#718097;font-size:12px}.empty-state{min-height:260px;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;color:#34465e}.empty-state>span{display:grid;place-items:center;width:48px;height:48px;margin-bottom:14px;border-radius:14px;background:#edf3fa;color:#5079a0}.empty-state p{margin:7px 0 16px;color:#8995a5;font-size:12px}.error-state{display:flex;align-items:center;gap:9px;padding:13px 18px;color:#a43329;background:#fff4f2;font-size:12px}.error-state button{margin-left:auto}.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}@media(max-width:620px){.page-head{align-items:flex-start;flex-direction:column}.page-head>a{align-self:stretch;justify-content:center}.search-row{align-items:stretch;flex-direction:column;padding:18px 14px 4px}.search-field{width:100%}.search-button{height:42px;margin:0 0 8px}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeDirectoryComponent implements OnInit {
  private readonly service = inject(EmployeeManagementService);
  private readonly destroyRef = inject(DestroyRef);
  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly employees = signal<EmployeeRecord[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly totalElements = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(20);
  readonly columns = ['employee', 'email', 'username', 'role', 'actions'];
  private searchTerm = '';

  ngOnInit(): void { this.load(); }
  search(): void { this.searchTerm = this.searchControl.value.trim(); this.pageIndex.set(0); this.load(); }
  clearSearch(): void { this.searchControl.setValue(''); this.search(); }
  changePage(event: PageEvent): void { this.pageIndex.set(event.pageIndex); this.pageSize.set(event.pageSize); this.load(); }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.list(this.pageIndex(), this.pageSize(), this.searchTerm)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: page => { this.employees.set(page.content); this.totalElements.set(page.totalElements); this.loading.set(false); },
        error: error => { this.employees.set([]); this.totalElements.set(0); this.errorMessage.set(apiErrorMessage(error, 'The employee directory could not be loaded.')); this.loading.set(false); },
      });
  }
  initials(employee: EmployeeRecord): string { return `${employee.firstName[0] ?? ''}${employee.lastName[0] ?? ''}`.toUpperCase(); }
}
