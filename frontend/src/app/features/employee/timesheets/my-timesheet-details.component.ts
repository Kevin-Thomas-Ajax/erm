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
  selector: 'erm-my-timesheet-details', standalone: true,
  imports: [DatePipe, DecimalPipe, RouterLink, MatButtonModule, MatCardModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="page-content"><a class="back-link" routerLink="/employee/timesheets"><mat-icon>arrow_back</mat-icon>My timesheets</a>
      @if (loading()) { <div class="loading"><mat-spinner diameter="30"></mat-spinner><span>Loading time entry…</span></div> }
      @if (error()) { <div class="error" role="alert"><mat-icon>error_outline</mat-icon>{{ error() }}<button mat-button (click)="load()">Retry</button></div> }
      @if (entry(); as item) { <header class="head"><div><p class="eyebrow">APPROVED TIME ENTRY · #{{ item.id }}</p><h1 class="page-heading">{{ item.taskTitle }}</h1><p class="page-subtitle">{{ item.projectName }} · {{ item.projectCode }}</p></div><a mat-flat-button color="primary" [routerLink]="['/employee/timesheets', item.id, 'edit']"><mat-icon>edit</mat-icon>Edit hours</a></header>
        <mat-card class="details"><mat-card-content class="grid"><div><span>WORK DATE</span><b>{{ item.workDate | date:'fullDate' }}</b></div><div><span>HOURS LOGGED</span><b>{{ item.workingHours | number:'1.2-2' }} hours</b></div><div><span>STATUS</span><b class="approved"><i></i>{{ item.status }} automatically</b></div><div><span>SUBMITTED</span><b>{{ item.submittedAt | date:'medium' }}</b></div><div class="wide"><span>NOTES</span><p>{{ item.notes || 'No notes provided.' }}</p></div></mat-card-content></mat-card>
      }
    </div>`,
  styles: [`.back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.head{display:flex;align-items:flex-end;justify-content:space-between;gap:15px;margin-bottom:19px}.head>a{height:40px;border-radius:8px}.head>a mat-icon{margin-right:6px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.14em}.details{max-width:850px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:22px;padding:22px!important}.grid>div>span{display:block;margin-bottom:7px;color:#8793a4;font-size:9px;font-weight:800;letter-spacing:.12em}.grid b{color:#34465e;font-size:12px}.approved{display:inline-flex;align-items:center;gap:7px;color:#43806e!important}.approved i{width:7px;height:7px;border-radius:50%;background:#4a9a7d}.wide{grid-column:1/-1;border-top:1px solid #edf0f4;padding-top:14px}.wide p{margin:0;color:#68778c;font-size:12px;white-space:pre-wrap}.loading{min-height:170px;display:flex;align-items:center;justify-content:center;gap:10px;color:#77859a}.error{display:flex;align-items:center;gap:8px;padding:12px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.error button{margin-left:auto}@media(max-width:600px){.head{align-items:flex-start;flex-direction:column}.head>a{align-self:stretch;justify-content:center}.grid{grid-template-columns:1fr;padding:16px!important}.wide{grid-column:auto}}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyTimesheetDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(TimesheetManagementService);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly entry = signal<TimesheetRecord | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true); this.error.set('');
    this.service.getOwn(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: entry => { this.entry.set(entry); this.loading.set(false); },
      error: err => { this.error.set(apiErrorMessage(err, 'This timesheet entry could not be loaded.')); this.loading.set(false); },
    });
  }
}
