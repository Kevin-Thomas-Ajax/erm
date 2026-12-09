import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { forkJoin, filter } from 'rxjs';
import { ProjectManagementService } from '../../../core/projects/project-management.service';
import { ProjectDetails, ProjectRequirement, ProjectRequirementRequest, ProjectStatus } from '../../../core/projects/project.models';
import { SkillManagementService } from '../../../core/skills/skill-management.service';
import { SkillRecord } from '../../../core/skills/skill.models';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/confirm-dialog.component';
import { ProjectRequirementFormDialogComponent, ProjectRequirementDialogData } from './project-requirement-form-dialog.component';

@Component({
  selector: 'erm-project-details', standalone: true,
  imports: [DatePipe, RouterLink, MatButtonModule, MatCardModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule, MatTableModule],
  template: `
    <div class="page-content">
      <a class="back-link" routerLink="/manager/projects"><mat-icon>arrow_back</mat-icon>Projects</a>
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading project…</span></div> }
      @if (errorMessage()) { <div class="server-error" role="alert"><mat-icon>error_outline</mat-icon><span>{{ errorMessage() }}</span><button mat-button (click)="load()">Retry</button></div> }
      @if (!loading() && !errorMessage() && project()) {
        <header class="page-head"><div><p class="eyebrow">PROJECT PORTFOLIO · {{ project()!.code }}</p><h1 class="page-heading">{{ project()!.name }}</h1><p class="page-subtitle">Project #{{ project()!.id }} · Managed project overview</p></div><a mat-stroked-button [routerLink]="['/manager/projects', project()!.id, 'edit']"><mat-icon>edit</mat-icon>Edit project</a></header>
        <mat-card class="summary-card"><mat-card-content class="summary-grid"><div class="summary-field"><span>STATUS</span><b><span class="status-chip" [class]="'status-' + project()!.status.toLowerCase()">{{ statusLabel(project()!.status) }}</span></b></div><div class="summary-field"><span>START DATE</span><b>{{ project()!.startDate | date:'longDate' }}</b></div><div class="summary-field"><span>END DATE</span><b>{{ project()!.endDate ? (project()!.endDate | date:'longDate') : 'No end date' }}</b></div><div class="summary-field description"><span>DESCRIPTION</span><p>{{ project()!.description || 'No description provided.' }}</p></div></mat-card-content></mat-card>
        <section class="requirements-section"><header class="section-head"><div><p class="eyebrow">TEAM PLANNING</p><h2>Skill requirements <span>{{ requirements().length }}</span></h2><p class="section-subtitle">Define catalogue skills, minimum proficiency and headcount for this project.</p></div><button mat-flat-button color="primary" (click)="openRequirement()" [disabled]="!canAddRequirement()"><mat-icon>add</mat-icon>Add requirement</button></header>
          @if (requirements().length === 0) { <div class="empty-state"><span><mat-icon>psychology</mat-icon></span><b>No skill requirements yet</b><p>Add the skills and proficiency levels needed for this project.</p>@if (skills().length === 0) { <p>Create skills in the catalogue before adding project requirements.</p> }</div> }
          @if (requirements().length > 0) { <mat-card class="requirement-card"><div class="table-wrap"><table mat-table [dataSource]="requirements()" aria-label="Project skill requirements">
            <ng-container matColumnDef="skill"><th mat-header-cell *matHeaderCellDef>Required skill</th><td mat-cell *matCellDef="let item"><b>{{ item.skillName }}</b>@if (item.category) { <small>{{ item.category }}</small> }@if (isInactiveSkill(item.skillId)) { <span class="inactive-badge">Inactive</span> }</td></ng-container>
            <ng-container matColumnDef="proficiency"><th mat-header-cell *matHeaderCellDef>Minimum proficiency</th><td mat-cell *matCellDef="let item"><span class="level">{{ item.minimumProficiency }}<small>/5</small></span></td></ng-container>
            <ng-container matColumnDef="count"><th mat-header-cell *matHeaderCellDef>People needed</th><td mat-cell *matCellDef="let item">{{ item.requiredCount }}</td></ng-container>
            <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef><span class="visually-hidden">Actions</span></th><td mat-cell *matCellDef="let item"><div class="actions"><button mat-icon-button [attr.aria-label]="'Edit ' + item.skillName + ' requirement'" (click)="openRequirement(item)"><mat-icon>edit</mat-icon></button><button mat-icon-button [attr.aria-label]="'Delete ' + item.skillName + ' requirement'" (click)="deleteRequirement(item)"><mat-icon>delete_outline</mat-icon></button></div></td></ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table></div></mat-card> }
        </section>
      }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:20px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.page-head>a{height:40px;border-radius:8px;white-space:nowrap}.page-head>a mat-icon{margin-right:6px}.summary-card,.requirement-card{border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.summary-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px 24px;padding:22px!important}.summary-field>span{display:block;margin-bottom:8px;color:#8591a2;font-size:9px;font-weight:800;letter-spacing:.13em}.summary-field>b{color:#354860;font-size:12px}.description{grid-column:1/-1;border-top:1px solid #edf0f4;padding-top:17px}.description p{margin:0;color:#64738a;font-size:12px;line-height:1.6;white-space:pre-wrap}.status-chip{display:inline-block;padding:6px 9px;border-radius:18px;font-size:10px}.status-planned{color:#577ba0;background:#edf4fb}.status-active{color:#338068;background:#e9f5ef}.status-on_hold{color:#9a762e;background:#fbf4df}.status-completed{color:#69788c;background:#eef1f5}.status-cancelled{color:#a4564e;background:#fff0ee}.requirements-section{margin-top:28px}.section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:15px}.section-head h2{margin:0;color:#2e425b;font-size:18px}.section-head h2 span{display:inline-grid;place-items:center;min-width:22px;height:22px;margin-left:5px;border-radius:12px;background:#eaf0f7;color:#58799a;font-size:11px}.section-subtitle{margin:6px 0 0;color:#8591a2;font-size:11px}.section-head button{height:40px;border-radius:8px;white-space:nowrap}.section-head button mat-icon{margin-right:5px}.table-wrap{overflow-x:auto}table{width:100%;min-width:580px}.mat-mdc-header-row{height:46px;background:#f7f9fc}.mat-mdc-header-cell{color:#78869a;font-size:10px;font-weight:800}.mat-mdc-cell{height:62px;color:#56657a;font-size:12px;border-bottom-color:#edf1f5}.mat-mdc-cell b,.mat-mdc-cell small{display:inline-block}.mat-mdc-cell small{margin-left:8px;color:#8793a4;font-size:10px}.mat-column-actions{width:100px}.actions{display:flex}.actions button{width:34px;height:34px;color:#74849a}.actions mat-icon{font-size:18px;width:18px;height:18px}.level{display:inline-grid;place-items:center;width:29px;height:29px;border-radius:8px;background:#edf3fa;color:#426b93;font-weight:800}.level small{margin:0!important;color:#8392a5!important}.inactive-badge{margin-left:8px;padding:3px 6px;border-radius:9px;background:#fff3df;color:#98712a;font-size:9px}.empty-state{min-height:190px;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;background:#fff;border:1px solid #e6ebf2;border-radius:13px;color:#34465e}.empty-state>span{display:grid;place-items:center;width:44px;height:44px;margin-bottom:10px;border-radius:13px;background:#edf3fa;color:#5079a0}.empty-state p{margin:7px 12px 0;color:#8995a5;font-size:11px}.loading{min-height:180px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a}.server-error{display:flex;align-items:center;gap:8px;padding:12px 14px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.server-error button{margin-left:auto}.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}@media(max-width:650px){.page-head,.section-head{align-items:flex-start;flex-direction:column}.page-head>a,.section-head button{align-self:stretch;justify-content:center}.summary-grid{grid-template-columns:1fr 1fr;padding:16px!important}.description{grid-column:1/-1}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly projectsService = inject(ProjectManagementService);
  private readonly skillsService = inject(SkillManagementService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly project = signal<ProjectDetails | null>(null);
  readonly requirements = signal<ProjectRequirement[]>([]);
  readonly skills = signal<SkillRecord[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly columns = ['skill', 'proficiency', 'count', 'actions'];

  ngOnInit(): void { this.load(); }
  statusLabel(status: ProjectStatus): string { return status === 'ON_HOLD' ? 'On hold' : status.charAt(0) + status.slice(1).toLowerCase(); }
  canAddRequirement(): boolean { return this.skills().some(skill => !this.requirements().some(item => item.skillId === skill.id)); }
  isInactiveSkill(skillId: number): boolean { return this.skills().find(skill => skill.id === skillId)?.active === false; }

  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    forkJoin({ project: this.projectsService.getById(this.id), requirements: this.projectsService.requirements(this.id), skills: this.skillsService.list() })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: result => { this.project.set(result.project); this.requirements.set(result.requirements); this.skills.set(result.skills); this.loading.set(false); },
        error: error => { this.errorMessage.set(apiErrorMessage(error, 'Project information could not be loaded.')); this.loading.set(false); },
      });
  }

  openRequirement(existing?: ProjectRequirement): void {
    const data: ProjectRequirementDialogData = { skills: this.skills(), requirement: existing, alreadyRequiredSkillIds: this.requirements().map(item => item.skillId) };
    this.dialog.open(ProjectRequirementFormDialogComponent, { data, width: '480px', maxWidth: 'calc(100vw - 32px)' }).afterClosed()
      .pipe(filter((request): request is ProjectRequirementRequest => Boolean(request)), takeUntilDestroyed(this.destroyRef)).subscribe(request => {
        const operation = existing
          ? this.projectsService.updateRequirement(this.id, existing.id, request)
          : this.projectsService.addRequirement(this.id, request);
        operation.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: () => { this.notifications.success(existing ? 'Project requirement updated.' : 'Project requirement added.'); this.load(); },
          error: error => this.notifications.error(apiErrorMessage(error, 'Requirement could not be saved. A skill can appear only once per project.')),
        });
      });
  }

  deleteRequirement(requirement: ProjectRequirement): void {
    const data: ConfirmDialogData = { title: 'Remove this requirement?', message: `Remove ${requirement.skillName} from this project's skill requirements?`, confirmLabel: 'Remove requirement' };
    this.dialog.open(ConfirmDialogComponent, { data, width: '420px', maxWidth: 'calc(100vw - 32px)' }).afterClosed()
      .pipe(filter(confirmed => confirmed === true), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        this.projectsService.removeRequirement(this.id, requirement.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: () => { this.notifications.success('Project requirement removed.'); this.load(); },
          error: error => this.notifications.error(apiErrorMessage(error, 'Requirement could not be removed.')),
        });
      });
  }
}
