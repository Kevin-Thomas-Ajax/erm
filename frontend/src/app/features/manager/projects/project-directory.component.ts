import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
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
import { ProjectManagementService } from '../../../core/projects/project-management.service';
import { ProjectStatus, ProjectSummary } from '../../../core/projects/project.models';
import { apiErrorMessage } from '../../../core/api/api-error';

export const PROJECT_STATUSES: ProjectStatus[] = ['PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];

@Component({
  selector: 'erm-project-directory', standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatPaginatorModule, MatProgressSpinnerModule, MatSelectModule, MatTableModule],
  template: `
    <div class="page-content">
      <header class="page-head"><div><p class="eyebrow">PORTFOLIO MANAGEMENT</p><h1 class="page-heading">Projects</h1><p class="page-subtitle">View project timelines and lifecycle status.</p></div><a mat-flat-button color="primary" routerLink="/manager/projects/new"><mat-icon>add</mat-icon>Create project</a></header>
      <section class="directory-card">
        <form class="filters" (submit)="$event.preventDefault(); applyFilters()"><mat-form-field appearance="outline" class="search-field"><mat-label>Search project name</mat-label><mat-icon matPrefix>search</mat-icon><input matInput [formControl]="nameControl" placeholder="Enter a project name"><button mat-icon-button matSuffix type="button" aria-label="Clear project name" (click)="nameControl.setValue('')" [disabled]="!nameControl.value"><mat-icon>close</mat-icon></button></mat-form-field><mat-form-field appearance="outline" class="status-filter"><mat-label>Status</mat-label><mat-select [formControl]="statusControl"><mat-option value="">All statuses</mat-option>@for (status of statuses; track status) { <mat-option [value]="status">{{ statusLabel(status) }}</mat-option> }</mat-select></mat-form-field><button mat-stroked-button type="submit" class="filter-button">Apply filters</button></form>
        @if (errorMessage()) { <div class="error-state" role="alert"><mat-icon>error_outline</mat-icon><span>{{ errorMessage() }}</span><button mat-button (click)="load()">Retry</button></div> }
        @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading projects…</span></div> }
        @if (!loading() && !errorMessage() && projects().length === 0) { <div class="empty-state"><span><mat-icon>work_outline</mat-icon></span><b>{{ hasFilters() ? 'No matching projects' : 'No projects yet' }}</b><p>{{ hasFilters() ? 'Adjust the name or status filters.' : 'Create a project to begin planning work.' }}</p>@if (!hasFilters()) { <a mat-stroked-button routerLink="/manager/projects/new">Create project</a> }</div> }
        @if (!loading() && !errorMessage() && projects().length > 0) {
          <div class="table-wrap"><table mat-table [dataSource]="projects()" aria-label="Project directory">
            <ng-container matColumnDef="project"><th mat-header-cell *matHeaderCellDef>Project</th><td mat-cell *matCellDef="let project"><div class="project-cell"><span class="project-icon"><mat-icon>work_outline</mat-icon></span><span><b>{{ project.name }}</b><small>{{ project.code }} · #{{ project.id }}</small></span></div></td></ng-container>
            <ng-container matColumnDef="dates"><th mat-header-cell *matHeaderCellDef>Timeline</th><td mat-cell *matCellDef="let project"><span class="dates">{{ project.startDate | date:'mediumDate' }}<mat-icon>arrow_forward</mat-icon>{{ project.endDate ? (project.endDate | date:'mediumDate') : 'No end date' }}</span></td></ng-container>
            <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let project"><span class="status-chip" [class]="'status-' + project.status.toLowerCase()"><i></i>{{ statusLabel(project.status) }}</span></td></ng-container>
            <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef><span class="visually-hidden">Actions</span></th><td mat-cell *matCellDef="let project"><div class="actions"><a mat-icon-button [routerLink]="['/manager/projects', project.id]" [attr.aria-label]="'View project ' + project.name"><mat-icon>visibility</mat-icon></a><a mat-icon-button [routerLink]="['/manager/projects', project.id, 'edit']" [attr.aria-label]="'Edit project ' + project.name"><mat-icon>edit</mat-icon></a></div></td></ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table></div>
          <mat-paginator [length]="totalElements()" [pageIndex]="pageIndex()" [pageSize]="pageSize()" [pageSizeOptions]="[10, 20, 50]" (page)="changePage($event)" showFirstLastButtons aria-label="Project directory pagination"></mat-paginator>
        }
      </section>
    </div>
  `,
  styles: [`
    .page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:22px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.page-head>a{height:42px;border-radius:8px}.page-head>a mat-icon{margin-right:7px}.directory-card{overflow:hidden;background:#fff;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08}.filters{display:flex;align-items:center;gap:12px;padding:20px 20px 4px}.search-field{width:min(440px,100%)}.status-filter{width:190px}.filters mat-icon{color:#7b899c}.filter-button{height:55px;margin-top:-21px;border-radius:8px;color:#436c96}.table-wrap{overflow-x:auto}table{width:100%;min-width:670px}.mat-mdc-header-row{height:46px;background:#f7f9fc}.mat-mdc-header-cell{color:#78869a;font-size:10px;font-weight:800}.mat-mdc-cell{height:64px;color:#56657a;font-size:12px;border-bottom-color:#edf1f5}.mat-column-actions{width:100px}.project-cell{display:flex;align-items:center;gap:10px}.project-cell b,.project-cell small{display:block}.project-cell b{color:#30435c}.project-cell small{margin-top:4px;color:#8b97a8;font-size:10px}.project-icon{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:#eef3fa;color:#52799f}.project-icon mat-icon{font-size:19px}.dates{display:flex;align-items:center;gap:5px;white-space:nowrap;color:#65748a;font-size:11px}.dates mat-icon{font-size:15px;width:15px;height:15px;color:#99a4b3}.status-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;border-radius:18px;font-size:10px;font-weight:700;white-space:nowrap}.status-chip i{width:6px;height:6px;border-radius:50%;background:currentColor}.status-planned{color:#577ba0;background:#edf4fb}.status-active{color:#338068;background:#e9f5ef}.status-on_hold{color:#9a762e;background:#fbf4df}.status-completed{color:#69788c;background:#eef1f5}.status-cancelled{color:#a4564e;background:#fff0ee}.actions{display:flex}.actions a{width:34px;height:34px;color:#74849a}.actions mat-icon{font-size:18px;width:18px;height:18px}.loading{height:210px;display:flex;align-items:center;justify-content:center;gap:12px;color:#718097;font-size:12px}.empty-state{min-height:250px;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;color:#34465e}.empty-state>span{display:grid;place-items:center;width:48px;height:48px;margin-bottom:14px;border-radius:14px;background:#edf3fa;color:#5079a0}.empty-state p{margin:7px 0 16px;color:#8995a5;font-size:12px}.error-state{display:flex;align-items:center;gap:9px;padding:13px 18px;color:#a43329;background:#fff4f2;font-size:12px}.error-state button{margin-left:auto}.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}@media(max-width:700px){.page-head{align-items:flex-start;flex-direction:column}.page-head>a{align-self:stretch;justify-content:center}.filters{align-items:stretch;flex-direction:column;padding:18px 13px 4px;gap:2px}.search-field,.status-filter{width:100%}.filter-button{height:42px;margin:0 0 8px}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectDirectoryComponent implements OnInit {
  private readonly service = inject(ProjectManagementService);
  private readonly destroyRef = inject(DestroyRef);
  readonly nameControl = new FormControl('', { nonNullable: true });
  readonly statusControl = new FormControl<ProjectStatus | ''>('', { nonNullable: true });
  readonly statuses = PROJECT_STATUSES;
  readonly projects = signal<ProjectSummary[]>([]);
  readonly totalElements = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(20);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly columns = ['project', 'dates', 'status', 'actions'];
  private nameFilter = '';
  private statusFilter: ProjectStatus | '' = '';

  ngOnInit(): void { this.load(); }
  applyFilters(): void { this.nameFilter = this.nameControl.value.trim(); this.statusFilter = this.statusControl.value; this.pageIndex.set(0); this.load(); }
  changePage(event: PageEvent): void { this.pageIndex.set(event.pageIndex); this.pageSize.set(event.pageSize); this.load(); }
  hasFilters(): boolean { return Boolean(this.nameFilter || this.statusFilter); }
  statusLabel(status: ProjectStatus): string { return status === 'ON_HOLD' ? 'On hold' : status.charAt(0) + status.slice(1).toLowerCase(); }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.list(this.pageIndex(), this.pageSize(), this.nameFilter, this.statusFilter)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: page => { this.projects.set(page.content); this.totalElements.set(page.totalElements); this.loading.set(false); },
        error: error => { this.projects.set([]); this.totalElements.set(0); this.errorMessage.set(apiErrorMessage(error, 'Projects could not be loaded.')); this.loading.set(false); },
      });
  }
}
