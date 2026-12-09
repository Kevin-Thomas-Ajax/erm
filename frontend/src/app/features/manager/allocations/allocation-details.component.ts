import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { filter } from 'rxjs';
import { AllocationManagementService } from '../../../core/allocations/allocation-management.service';
import { AllocationRecord, AllocationStatus } from '../../../core/allocations/allocation.models';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/confirm-dialog.component';
import { EndAllocationDialogComponent } from './end-allocation-dialog.component';

@Component({
  selector: 'erm-allocation-details', standalone: true,
  imports: [DatePipe, RouterLink, MatButtonModule, MatCardModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="page-content"><a class="back-link" routerLink="/manager/allocations"><mat-icon>arrow_back</mat-icon>Allocations</a>
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading allocation…</span></div> }
      @if (errorMessage()) { <div class="server-error" role="alert"><mat-icon>error_outline</mat-icon><span>{{ errorMessage() }}</span><button mat-button (click)="load()">Retry</button></div> }
      @if (!loading() && !errorMessage() && allocation(); as item) {
        <header class="page-head"><div><p class="eyebrow">RESOURCE PLANNING · ALLOCATION #{{ item.id }}</p><h1 class="page-heading">{{ item.firstName }} {{ item.lastName }}</h1><p class="page-subtitle">{{ item.employeeCode }} assigned to {{ item.projectName }} · {{ item.projectCode }}</p></div>@if (item.status === 'ACTIVE') { <div class="head-actions"><a mat-stroked-button [routerLink]="['/manager/allocations', item.id, 'edit']"><mat-icon>edit</mat-icon>Edit</a><button mat-stroked-button (click)="end(item)"><mat-icon>event_busy</mat-icon>End</button><button mat-stroked-button color="warn" (click)="cancel(item)"><mat-icon>cancel</mat-icon>Cancel</button></div> }</header>
        <mat-card class="detail-card"><mat-card-content class="detail-grid"><div><span>ALLOCATION STATUS</span><b><span class="status-chip" [class]="'status-' + item.status.toLowerCase()"><i></i>{{ statusLabel(item.status) }}</span></b></div><div><span>ALLOCATION</span><b class="percentage">{{ item.allocationPercentage }}%</b></div><div><span>EMPLOYEE</span><b>{{ item.firstName }} {{ item.lastName }}</b><small>{{ item.employeeCode }} · #{{ item.employeeId }}</small></div><div><span>PROJECT</span><b>{{ item.projectName }}</b><small>{{ item.projectCode }} · {{ item.projectStatus }} · #{{ item.projectId }}</small></div><div><span>START DATE</span><b>{{ item.startDate | date:'longDate' }}</b></div><div><span>END DATE</span><b>{{ item.endDate ? (item.endDate | date:'longDate') : 'Open ended' }}</b></div></mat-card-content></mat-card>
        @if (item.status !== 'ACTIVE') { <p class="history-note"><mat-icon>history</mat-icon>This allocation is historical. Its employee, project, dates and percentage are preserved.</p> }
      }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:20px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.head-actions{display:flex;gap:8px}.head-actions button,.head-actions a{height:40px;border-radius:8px}.head-actions mat-icon{margin-right:5px}.detail-card{max-width:1000px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.detail-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px 24px;padding:24px!important}.detail-grid>div>span:first-child{display:block;margin-bottom:8px;color:#8591a2;font-size:9px;font-weight:800;letter-spacing:.13em}.detail-grid b,.detail-grid small{display:block}.detail-grid b{color:#34465e;font-size:12px}.detail-grid small{margin-top:5px;color:#8995a5;font-size:10px}.percentage{font-size:16px!important;color:#456f98!important}.status-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;border-radius:18px;font-size:10px}.status-chip i{width:6px;height:6px;border-radius:50%;background:currentColor}.status-active{color:#338068;background:#e9f5ef}.status-completed{color:#69788c;background:#eef1f5}.status-cancelled{color:#a4564e;background:#fff0ee}.history-note{display:flex;align-items:center;gap:8px;max-width:1000px;margin:15px 0;padding:12px 14px;border-radius:8px;background:#f0f4f8;color:#68788c;font-size:11px}.history-note mat-icon{font-size:17px}.loading{min-height:180px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a}.server-error{display:flex;align-items:center;gap:8px;padding:12px 14px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.server-error button{margin-left:auto}@media(max-width:780px){.page-head{align-items:flex-start;flex-direction:column}.head-actions{width:100%;flex-wrap:wrap}.detail-grid{grid-template-columns:1fr 1fr;padding:18px!important}}@media(max-width:520px){.detail-grid{grid-template-columns:1fr}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AllocationDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(AllocationManagementService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly allocation = signal<AllocationRecord | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  ngOnInit(): void { this.load(); }
  statusLabel(status: AllocationStatus): string { return status.charAt(0) + status.slice(1).toLowerCase(); }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.getById(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: item => { this.allocation.set(item); this.loading.set(false); },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'Allocation details could not be loaded.')); this.loading.set(false); },
    });
  }
  end(item: AllocationRecord): void {
    this.dialog.open(EndAllocationDialogComponent, { data: { startDate: item.startDate }, width: '460px', maxWidth: 'calc(100vw - 32px)' }).afterClosed()
      .pipe(filter((request): request is { endDate: string } => Boolean(request)), takeUntilDestroyed(this.destroyRef)).subscribe(request => {
        this.service.end(item.id, request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: () => { this.notifications.success('Allocation ended and retained as history.'); this.load(); },
          error: error => this.notifications.error(apiErrorMessage(error, 'Allocation could not be ended.')),
        });
      });
  }
  cancel(item: AllocationRecord): void {
    const data: ConfirmDialogData = { title: 'Cancel allocation?', message: `Cancel this active allocation for ${item.firstName} ${item.lastName} on ${item.projectName}? The allocation history will be preserved.`, confirmLabel: 'Cancel allocation' };
    this.dialog.open(ConfirmDialogComponent, { data, width: '440px', maxWidth: 'calc(100vw - 32px)' }).afterClosed()
      .pipe(filter(confirmed => confirmed === true), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        this.service.cancel(item.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: () => { this.notifications.success('Allocation cancelled; its history is preserved.'); this.load(); },
          error: error => this.notifications.error(apiErrorMessage(error, 'Allocation could not be cancelled.')),
        });
      });
  }
}
