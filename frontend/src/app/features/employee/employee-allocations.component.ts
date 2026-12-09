import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { AllocationManagementService } from '../../core/allocations/allocation-management.service';
import { AllocationRecord, AllocationStatus } from '../../core/allocations/allocation.models';
import { apiErrorMessage } from '../../core/api/api-error';

@Component({
  selector: 'erm-employee-allocations', standalone: true,
  imports: [DatePipe, MatPaginatorModule, MatProgressSpinnerModule, MatTableModule, MatIconModule],
  template: `
    <div class="page-content"><header class="page-head"><div><p class="eyebrow">EMPLOYEE WORKSPACE</p><h1 class="page-heading">My allocations</h1><p class="page-subtitle">View your project commitments and allocation history.</p></div></header>
      <section class="allocation-card">
        <div class="legend"><span><i class="dot active"></i>Active</span><span><i class="dot completed"></i>Completed</span><span><i class="dot cancelled"></i>Cancelled</span><small>Only your own allocations are shown.</small></div>
        @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading your allocations…</span></div> }
        @if (errorMessage()) { <div class="error-state" role="alert"><mat-icon>error_outline</mat-icon>{{ errorMessage() }}</div> }
        @if (!loading() && !errorMessage() && allocations().length === 0) { <div class="empty-state"><span><mat-icon>pie_chart_outline</mat-icon></span><b>No allocations found</b><p>Your project commitments will appear here when they are assigned.</p></div> }
        @if (!loading() && !errorMessage() && allocations().length > 0) { <div class="table-wrap"><table mat-table [dataSource]="allocations()" aria-label="My resource allocations">
          <ng-container matColumnDef="project"><th mat-header-cell *matHeaderCellDef>Project</th><td mat-cell *matCellDef="let item"><b>{{ item.projectName }}</b><small>{{ item.projectCode }}</small></td></ng-container>
          <ng-container matColumnDef="percentage"><th mat-header-cell *matHeaderCellDef>Allocation</th><td mat-cell *matCellDef="let item"><span class="percent">{{ item.allocationPercentage }}%</span></td></ng-container>
          <ng-container matColumnDef="dates"><th mat-header-cell *matHeaderCellDef>Dates</th><td mat-cell *matCellDef="let item">{{ item.startDate | date:'mediumDate' }} – {{ item.endDate ? (item.endDate | date:'mediumDate') : 'Open' }}</td></ng-container>
          <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let item"><span class="status-chip" [class]="'status-' + item.status.toLowerCase()"><i></i>{{ statusLabel(item.status) }}</span></td></ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table></div><mat-paginator [length]="totalElements()" [pageIndex]="pageIndex()" [pageSize]="pageSize()" [pageSizeOptions]="[10,20,50]" (page)="changePage($event)" showFirstLastButtons aria-label="My allocations pagination"></mat-paginator> }
      </section>
    </div>
  `,
  styles: [`
    .page-head{margin-bottom:22px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.allocation-card{overflow:hidden;background:#fff;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08}.legend{display:flex;align-items:center;gap:15px;padding:17px 20px;color:#6f7d91;font-size:10px}.legend span{display:flex;align-items:center;gap:5px}.legend small{margin-left:auto;color:#8a96a7}.dot{width:7px;height:7px;border-radius:50%}.dot.active{background:#338068}.dot.completed{background:#8490a0}.dot.cancelled{background:#b2625a}.table-wrap{overflow-x:auto}table{width:100%;min-width:560px}.mat-mdc-header-row{height:46px;background:#f7f9fc}.mat-mdc-header-cell{color:#78869a;font-size:10px;font-weight:800}.mat-mdc-cell{height:64px;color:#56657a;font-size:11px;border-bottom-color:#edf1f5}.mat-mdc-cell b,.mat-mdc-cell small{display:block}.mat-mdc-cell b{color:#34465e}.mat-mdc-cell small{margin-top:4px;color:#8b97a8;font-size:9px}.percent{padding:6px 8px;border-radius:8px;background:#edf3fa;color:#456f98;font-weight:800}.status-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;border-radius:18px;font-size:10px;font-weight:700}.status-chip i{width:6px;height:6px;border-radius:50%;background:currentColor}.status-active{color:#338068;background:#e9f5ef}.status-completed{color:#69788c;background:#eef1f5}.status-cancelled{color:#a4564e;background:#fff0ee}.loading{height:200px;display:flex;align-items:center;justify-content:center;gap:12px;color:#718097;font-size:12px}.empty-state{min-height:210px;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;color:#34465e}.empty-state>span{display:grid;place-items:center;width:46px;height:46px;margin-bottom:12px;border-radius:14px;background:#edf3fa;color:#5079a0}.empty-state p{margin:7px 0 0;color:#8995a5;font-size:11px}.error-state{display:flex;align-items:center;gap:9px;padding:13px 18px;color:#a43329;background:#fff4f2;font-size:12px}@media(max-width:620px){.legend{align-items:flex-start;flex-wrap:wrap;padding:14px}.legend small{width:100%;margin:0}.allocation-card{margin:0 -4px}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeAllocationsComponent implements OnInit {
  private readonly service = inject(AllocationManagementService);
  private readonly destroyRef = inject(DestroyRef);
  readonly allocations = signal<AllocationRecord[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly totalElements = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(20);
  readonly columns = ['project', 'percentage', 'dates', 'status'];
  ngOnInit(): void { this.load(); }
  statusLabel(status: AllocationStatus): string { return status.charAt(0) + status.slice(1).toLowerCase(); }
  changePage(event: PageEvent): void { this.pageIndex.set(event.pageIndex); this.pageSize.set(event.pageSize); this.load(); }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.own(this.pageIndex(), this.pageSize()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => { this.allocations.set(page.content); this.totalElements.set(page.totalElements); this.loading.set(false); },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'Your allocations could not be loaded.')); this.loading.set(false); },
    });
  }
}
