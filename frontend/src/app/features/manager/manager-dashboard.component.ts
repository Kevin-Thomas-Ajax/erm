import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { DashboardResponse } from '../../core/dashboard/dashboard.models';
import { DashboardService } from '../../core/dashboard/dashboard.service';
import { apiErrorMessage } from '../../core/api/api-error';

function localDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

@Component({
  selector: 'erm-manager-dashboard', standalone: true,
  imports: [DatePipe, DecimalPipe, MatButtonModule, MatCardModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="page-content">
      <header class="welcome-row">
        <div><p class="eyebrow">MANAGEMENT OVERVIEW</p><h1 class="page-heading">Good work starts with a clear view.</h1><p class="page-subtitle">Your organization at a glance, using live data from the resource platform.</p></div>
        <label class="date-filter"><mat-icon>calendar_today</mat-icon><span>As of</span><input type="date" [value]="selectedDate()" (change)="onDateChange($event)" aria-label="Dashboard report date"></label>
      </header>
      @if (errorMessage()) { <div class="error-banner" role="alert"><mat-icon>error_outline</mat-icon>{{ errorMessage() }}<button mat-button (click)="load()">Retry</button></div> }
      @if (loading()) { <div class="loading"><mat-spinner diameter="34"></mat-spinner><span>Loading organization metrics…</span></div> }
      @if (dashboard(); as data) {
        <section class="metric-grid" aria-label="Organization metrics">
          <article class="metric-card"><div class="metric-top"><span>Employees</span><span class="metric-icon blue"><mat-icon>groups</mat-icon></span></div><strong>{{ data.totalEmployees | number }}</strong><small>{{ data.activeEmployees | number }} active employees</small></article>
          <article class="metric-card"><div class="metric-top"><span>Projects</span><span class="metric-icon violet"><mat-icon>work_outline</mat-icon></span></div><strong>{{ data.totalProjects | number }}</strong><small>{{ data.activeProjects | number }} active projects</small></article>
          <article class="metric-card"><div class="metric-top"><span>Tasks</span><span class="metric-icon amber"><mat-icon>task_alt</mat-icon></span></div><strong>{{ data.totalTasks | number }}</strong><small>Across all projects</small></article>
          <article class="metric-card"><div class="metric-top"><span>Approved hours</span><span class="metric-icon green"><mat-icon>schedule</mat-icon></span></div><strong>{{ data.approvedLoggedHours | number:'1.0-2' }}<em>h</em></strong><small>{{ data.fromDate | date:'MMM d' }} – {{ data.toDate | date:'MMM d, y' }}</small></article>
        </section>
        <section class="detail-grid">
          <mat-card class="detail-card"><mat-card-header><div mat-card-avatar class="card-avatar"><mat-icon>donut_large</mat-icon></div><mat-card-title>Capacity utilization</mat-card-title><mat-card-subtitle>Active allocation on {{ data.toDate | date:'longDate' }}</mat-card-subtitle></mat-card-header>
            <mat-card-content><div class="utilization"><strong>{{ data.activeAllocationCapacityUtilizationPercentage | number:'1.0-1' }}<span>%</span></strong><span class="utilization-note">{{ data.employeesWithActiveAllocations | number }} employees with active allocations</span></div><div class="progress-track"><div class="progress-fill" [style.width.%]="Math.min(100, Math.max(0, data.activeAllocationCapacityUtilizationPercentage))"></div></div><p class="card-footnote">Utilization is calculated from the active allocations recorded by the system.</p></mat-card-content>
          </mat-card>
          <mat-card class="detail-card task-card"><mat-card-header><div mat-card-avatar class="card-avatar task-avatar"><mat-icon>checklist</mat-icon></div><mat-card-title>Tasks by status</mat-card-title><mat-card-subtitle>{{ data.totalTasks | number }} tasks in the system</mat-card-subtitle></mat-card-header>
            <mat-card-content>@if (data.tasksByStatus.length) { <div class="status-list">@for (status of data.tasksByStatus; track status.status) { <div class="status-row"><span class="status-dot" [class.dot-todo]="status.status === 'TODO'" [class.dot-in_progress]="status.status === 'IN_PROGRESS'" [class.dot-blocked]="status.status === 'BLOCKED'" [class.dot-completed]="status.status === 'COMPLETED'" [class.dot-cancelled]="status.status === 'CANCELLED'"></span><span>{{ status.status.replaceAll('_', ' ') }}</span><b>{{ status.count | number }}</b></div> }</div> } @else { <div class="empty-inline"><mat-icon>inbox</mat-icon><span>No task status data is available yet.</span></div> }</mat-card-content>
          </mat-card>
        </section>
        <section class="project-summary"><div><span class="summary-label">PROJECT PORTFOLIO</span><span class="summary-date">Snapshot for {{ data.toDate | date:'mediumDate' }}</span></div><div class="project-stats"><span><i class="dot-active"></i>{{ data.activeProjects }} active</span><span><i class="dot-planned"></i>{{ data.plannedProjects }} planned</span><span><i class="dot-completed"></i>{{ data.completedProjects }} completed</span><span><i class="dot-cancelled"></i>{{ data.cancelledProjects }} cancelled</span></div></section>
      }
    </div>
  `,
  styles: [`
    .welcome-row{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:27px}.eyebrow{margin:0 0 9px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.page-heading{font-size:clamp(23px,2.2vw,31px)}.date-filter{height:43px;display:flex;align-items:center;gap:8px;padding:0 10px;background:#fff;border:1px solid #e2e8f0;border-radius:9px;color:#718097;font-size:12px;white-space:nowrap}.date-filter mat-icon{font-size:17px;width:17px;height:17px;color:#5279a2}.date-filter input{width:130px;color:#293b54;border:0;outline:0;background:transparent;font-size:12px}.metric-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}.metric-card{padding:19px 20px 18px;background:white;border:1px solid #e7ecf2;border-radius:13px;box-shadow:0 4px 16px #19304d08}.metric-top{display:flex;align-items:center;justify-content:space-between;color:#728097;font-size:12px;font-weight:600}.metric-icon{width:34px;height:34px;border-radius:10px;display:grid;place-items:center}.metric-icon mat-icon{font-size:19px;width:19px;height:19px}.blue{background:#e9f2fc;color:#3979b8}.violet{background:#f0edfc;color:#7665b3}.amber{background:#fff4e2;color:#c28a29}.green{background:#e5f5ef;color:#3c9876}.metric-card>strong{display:block;margin-top:13px;font:800 30px/1 Manrope,sans-serif;letter-spacing:-.04em;color:#20334d}.metric-card>strong em{font-size:14px;font-style:normal;color:#7f8ba0;margin-left:3px}.metric-card>small{display:block;margin-top:8px;color:#8490a2;font-size:11px}.detail-grid{display:grid;grid-template-columns:1.05fr 1fr;gap:16px;margin-top:17px}.detail-card{padding:6px 8px;border:1px solid #e7ecf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.detail-card mat-card-header{align-items:center}.detail-card mat-card-title{font-size:14px;font-weight:700;color:#2c3e57}.detail-card mat-card-subtitle{font-size:11px;color:#8894a6}.card-avatar{display:grid!important;place-items:center;background:#eaf2fc;color:#477aa8}.card-avatar mat-icon{margin:0}.task-avatar{background:#fff3e2;color:#b9842c}.utilization{display:flex;align-items:baseline;gap:13px;margin:20px 0 12px}.utilization strong{font:800 34px Manrope,sans-serif;color:#243a55}.utilization strong span{font-size:17px;color:#74839a}.utilization-note{color:#7b899c;font-size:11px}.progress-track{height:8px;background:#edf1f5;border-radius:8px;overflow:hidden}.progress-fill{height:100%;min-width:0;background:linear-gradient(90deg,#5f9bd2,#74b4a0);border-radius:8px}.card-footnote{margin:14px 0 4px;color:#8490a2;font-size:10px}.status-list{padding-top:10px}.status-row{display:flex;align-items:center;gap:9px;padding:9px 0;border-bottom:1px solid #f0f2f5;color:#69788e;font-size:12px;text-transform:capitalize}.status-row:last-child{border-bottom:0}.status-row b{margin-left:auto;color:#293d57}.status-dot,.project-stats i{width:8px;height:8px;border-radius:50%;background:#91a2b5}.dot-todo{background:#8ba2b9}.dot-in_progress{background:#5c99d0}.dot-blocked{background:#dc7d71}.dot-completed{background:#55a987}.empty-inline{min-height:95px;display:flex;align-items:center;justify-content:center;gap:8px;color:#8a95a6;font-size:12px}.empty-inline mat-icon{color:#a6b3c3}.project-summary{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-top:17px;padding:18px 20px;background:white;border:1px solid #e7ecf2;border-radius:13px}.summary-label,.summary-date{display:block}.summary-label{font-size:10px;font-weight:800;letter-spacing:.1em;color:#536d89}.summary-date{margin-top:5px;color:#8a95a6;font-size:10px}.project-stats{display:flex;flex-wrap:wrap;gap:18px;color:#718096;font-size:11px}.project-stats span{display:flex;align-items:center;gap:7px}.dot-active{background:#5ba788!important}.dot-planned{background:#75a2cf!important}.dot-completed{background:#8795a8!important}.dot-cancelled{background:#d08a80!important}.error-banner{display:flex;align-items:center;gap:10px;padding:12px 15px;margin-bottom:15px;border-radius:9px;background:#fff0ef;color:#a43329;font-size:13px}.error-banner button{margin-left:auto}.loading{min-height:240px;display:flex;align-items:center;justify-content:center;gap:13px;color:#748197;font-size:13px}@media(max-width:960px){.metric-grid{grid-template-columns:repeat(2,1fr)}}@media(max-width:680px){.welcome-row{align-items:flex-start;flex-direction:column}.metric-grid{gap:10px}.metric-card{padding:15px}.metric-card>strong{font-size:25px}.detail-grid{grid-template-columns:1fr}.project-summary{align-items:flex-start;flex-direction:column}.project-stats{gap:12px}.date-filter{align-self:stretch}.date-filter input{flex:1}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManagerDashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly destroyRef = inject(DestroyRef);
  readonly selectedDate = signal(localDate(new Date()));
  readonly dashboard = signal<DashboardResponse | null>(null);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly Math = Math;

  ngOnInit(): void { this.load(); }
  onDateChange(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    if (value) { this.selectedDate.set(value); this.load(); }
  }
  load(): void {
    const date = new Date(`${this.selectedDate()}T12:00:00`);
    const fromDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
    this.loading.set(true); this.errorMessage.set(''); this.dashboard.set(null);
    this.dashboardService.getManagerDashboard(fromDate, this.selectedDate(), this.selectedDate())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => { this.dashboard.set(response); this.loading.set(false); },
        error: error => { this.errorMessage.set(apiErrorMessage(error, 'Dashboard metrics could not be loaded.')); this.loading.set(false); },
      });
  }
}
