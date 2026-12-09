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
import { TaskManagementService } from '../../../core/tasks/task-management.service';
import { TaskRecord, TaskStatus } from '../../../core/tasks/task.models';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/confirm-dialog.component';

@Component({
  selector: 'erm-manager-task-details', standalone: true,
  imports: [DatePipe, RouterLink, MatButtonModule, MatCardModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="page-content"><a class="back-link" routerLink="/manager/tasks"><mat-icon>arrow_back</mat-icon>Tasks</a>
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading task…</span></div> }
      @if (errorMessage()) { <div class="server-error" role="alert"><mat-icon>error_outline</mat-icon><span>{{ errorMessage() }}</span><button mat-button (click)="load()">Retry</button></div> }
      @if (!loading() && !errorMessage() && task(); as item) {
        <header class="page-head"><div><p class="eyebrow">WORK DELIVERY · TASK #{{ item.id }}</p><h1 class="page-heading">{{ item.title }}</h1><p class="page-subtitle">{{ item.projectName }} · {{ item.projectCode }}</p></div>@if (isOpen(item.status)) { <div class="actions"><a mat-stroked-button [routerLink]="['/manager/tasks', item.id, 'edit']"><mat-icon>edit</mat-icon>Edit details</a><a mat-stroked-button [routerLink]="['/manager/tasks', item.id, 'assignment']"><mat-icon>person_add</mat-icon>{{ item.assigneeId ? 'Reassign' : 'Assign' }}</a><button mat-flat-button color="primary" (click)="complete(item)"><mat-icon>task_alt</mat-icon>Complete</button><button mat-stroked-button color="warn" (click)="cancel(item)"><mat-icon>cancel</mat-icon>Cancel</button></div> }</header>
        <mat-card class="detail-card"><mat-card-content class="grid"><div><span>STATUS</span><b><span class="status-chip" [class]="'status-' + item.status.toLowerCase()"><i></i>{{ statusLabel(item.status) }}</span></b></div><div><span>PROGRESS</span><b class="progress-value">{{ item.progressPercent }}%</b></div><div><span>PROJECT</span><b>{{ item.projectName }}</b><small>{{ item.projectCode }} · #{{ item.projectId }}</small></div><div><span>ASSIGNED EMPLOYEE</span><b>{{ item.assigneeName || 'Unassigned' }}</b><small>{{ item.assigneeEmployeeCode || (item.assigneeId ? '#' + item.assigneeId : 'No assignee') }}</small></div><div><span>DUE DATE</span><b>{{ item.dueDate ? (item.dueDate | date:'longDate') : 'No due date' }}</b></div><div class="description"><span>DESCRIPTION</span><p>{{ item.description || 'No description provided.' }}</p></div></mat-card-content></mat-card>
        @if (!isOpen(item.status)) { <p class="terminal-note"><mat-icon>lock</mat-icon>This task is {{ statusLabel(item.status).toLowerCase() }} and cannot be changed.</p> }
        <p class="hours-note">Approved timesheet hours are not included in the task response, so no hours total is displayed here.</p>
      }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:20px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.actions{display:flex;flex-wrap:wrap;gap:7px}.actions button,.actions a{height:39px;border-radius:8px}.actions mat-icon{margin-right:5px}.detail-card{max-width:1050px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px 24px;padding:24px!important}.grid>div>span:first-child{display:block;margin-bottom:8px;color:#8591a2;font-size:9px;font-weight:800;letter-spacing:.13em}.grid b,.grid small{display:block}.grid b{color:#34465e;font-size:12px}.grid small{margin-top:5px;color:#8995a5;font-size:10px}.progress-value{font-size:17px!important;color:#456f98!important}.description{grid-column:1/-1;border-top:1px solid #eef1f5;padding-top:16px}.description p{margin:0;color:#68778c;font-size:12px;line-height:1.6;white-space:pre-wrap}.status-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;border-radius:18px;font-size:10px}.status-chip i{width:6px;height:6px;border-radius:50%;background:currentColor}.status-todo{color:#577ba0;background:#edf4fb}.status-in_progress{color:#39759a;background:#eaf4fa}.status-blocked{color:#9a762e;background:#fbf4df}.status-completed{color:#338068;background:#e9f5ef}.status-cancelled{color:#a4564e;background:#fff0ee}.hours-note,.terminal-note{display:flex;align-items:center;gap:7px;margin:13px 0 0;color:#8995a5;font-size:10px}.terminal-note{color:#68788c}.loading{min-height:180px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a}.server-error{display:flex;align-items:center;gap:8px;padding:12px 14px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.server-error button{margin-left:auto}@media(max-width:900px){.page-head{align-items:flex-start;flex-direction:column}.actions{width:100%}}@media(max-width:620px){.grid{grid-template-columns:1fr 1fr;padding:18px!important}.description{grid-column:1/-1}.actions>*{flex:1}}@media(max-width:420px){.grid{grid-template-columns:1fr}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(TaskManagementService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly task = signal<TaskRecord | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  ngOnInit(): void { this.load(); }
  statusLabel(status: TaskStatus): string { return status.replace('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()); }
  isOpen(status: TaskStatus): boolean { return status !== 'COMPLETED' && status !== 'CANCELLED'; }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.getManagerTask(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: task => { this.task.set(task); this.loading.set(false); },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'Task details could not be loaded.')); this.loading.set(false); },
    });
  }
  complete(task: TaskRecord): void { this.confirmAction(task, 'Complete task?', 'Mark this task completed? Progress will be set to 100%.', 'Complete task', () => this.service.complete(task.id), 'Task completed.'); }
  cancel(task: TaskRecord): void { this.confirmAction(task, 'Cancel task?', 'Cancel this task? The task will remain available in history.', 'Cancel task', () => this.service.cancel(task.id), 'Task cancelled.'); }
  private confirmAction(task: TaskRecord, title: string, message: string, confirmLabel: string, action: () => ReturnType<TaskManagementService['complete']>, successMessage: string): void {
    const data: ConfirmDialogData = { title, message: `${task.title}: ${message}`, confirmLabel };
    this.dialog.open(ConfirmDialogComponent, { data, width: '440px', maxWidth: 'calc(100vw - 32px)' }).afterClosed()
      .pipe(filter(confirmed => confirmed === true), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        action().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.notifications.success(successMessage); this.load(); }, error: error => this.notifications.error(apiErrorMessage(error, 'Task action could not be completed.')) });
      });
  }
}
