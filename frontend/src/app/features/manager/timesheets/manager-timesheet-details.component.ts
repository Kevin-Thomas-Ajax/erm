import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TimesheetManagementService } from '../../../core/timesheets/timesheet-management.service';
import { TimesheetRecord } from '../../../core/timesheets/timesheet.models';
import { apiErrorMessage } from '../../../core/api/api-error';

@Component({
  selector: 'erm-manager-timesheet-details', standalone: true,
  imports: [DatePipe, DecimalPipe, RouterLink, MatButtonModule, MatCardModule, MatIconModule, MatProgressSpinnerModule],
  template: `<div class="page-content"><a class="back" routerLink="/manager/timesheets"><mat-icon>arrow_back</mat-icon>Timesheets</a>
    @if (loading()) { <div class="state"><mat-spinner diameter="30"></mat-spinner>Loading entry…</div> } @if (error()) { <div class="error" role="alert">{{ error() }}<button mat-button (click)="load()">Retry</button></div> }
    @if (entry(); as item) { <header class="head"><div><p class="eyebrow">APPROVED TIME ENTRY · #{{ item.id }}</p><h1 class="page-heading">{{ item.taskTitle }}</h1><p class="page-subtitle">{{ item.projectName }} · {{ item.projectCode }}</p></div><a mat-stroked-button [routerLink]="['/manager/employees', item.employeeId, 'timesheets']">Employee history</a></header><mat-card class="card"><mat-card-content class="grid"><div><span>EMPLOYEE</span><a [routerLink]="['/manager/employees', item.employeeId, 'timesheets']"><b>{{ item.employeeName }}</b><small>{{ item.employeeCode }} · #{{ item.employeeId }}</small></a></div><div><span>WORK DATE</span><b>{{ item.workDate | date:'fullDate' }}</b></div><div><span>HOURS</span><b>{{ item.workingHours | number:'1.2-2' }}</b></div><div><span>STATUS</span><b class="approved">{{ item.status }} automatically</b></div><div><span>SUBMITTED</span><b>{{ item.submittedAt | date:'medium' }}</b></div><div class="wide"><span>NOTES</span><p>{{ item.notes || 'No notes provided.' }}</p></div></mat-card-content></mat-card>}
  </div>`,
  styles: [`.back{display:inline-flex;align-items:center;gap:5px;margin-bottom:20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back mat-icon{font-size:17px;width:17px;height:17px}.head{display:flex;justify-content:space-between;align-items:flex-end;gap:15px;margin-bottom:18px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.14em}.card{max-width:900px;border:1px solid #e6ebf2;border-radius:13px}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:20px;padding:22px!important}.grid>div>span{display:block;margin-bottom:7px;color:#8793a4;font-size:9px;font-weight:800;letter-spacing:.12em}.grid b{color:#34465e;font-size:12px}.grid a{color:inherit;text-decoration:none}.grid small{display:block;margin-top:4px;color:#8995a5;font-size:10px}.approved{color:#43806e!important}.wide{grid-column:1/-1;border-top:1px solid #edf0f4;padding-top:13px}.wide p{margin:0;color:#68778c;font-size:12px;white-space:pre-wrap}.state{min-height:160px;display:flex;align-items:center;justify-content:center;gap:10px;color:#77859a}.error{display:flex;justify-content:space-between;padding:12px;border-radius:8px;background:#fff0ef;color:#a43329}@media(max-width:600px){.head{align-items:flex-start;flex-direction:column}.grid{grid-template-columns:1fr;padding:16px!important}.wide{grid-column:auto}}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManagerTimesheetDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(TimesheetManagementService);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly entry = signal<TimesheetRecord | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  ngOnInit(): void { this.load(); }
  load(): void { this.loading.set(true); this.error.set(''); this.service.getManager(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: entry => { this.entry.set(entry); this.loading.set(false); }, error: err => { this.error.set(apiErrorMessage(err, 'Timesheet details could not be loaded.')); this.loading.set(false); } }); }
}
