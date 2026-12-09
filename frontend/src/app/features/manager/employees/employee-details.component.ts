import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { EmployeeManagementService } from '../../../core/employee/employee-management.service';
import { EmployeeRecord } from '../../../core/employee/employee-management.models';
import { EmployeeSkillRecord, SkillRecord } from '../../../core/skills/skill.models';
import { SkillManagementService } from '../../../core/skills/skill-management.service';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';

@Component({
  selector: 'erm-employee-details', standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatProgressSpinnerModule, MatSelectModule],
  template: `
    <div class="page-content">
      <a class="back-link" routerLink="/manager/employees"><mat-icon>arrow_back</mat-icon>Employee directory</a>
      @if (loading()) { <div class="loading"><mat-spinner diameter="34"></mat-spinner><span>Loading employee details…</span></div> }
      @if (errorMessage()) { <div class="error-state" role="alert"><mat-icon>error_outline</mat-icon>{{ errorMessage() }}<button mat-button (click)="load()">Retry</button></div> }
      @if (employee(); as person) {
        <header class="detail-head"><div><p class="eyebrow">EMPLOYEE PROFILE</p><h1 class="page-heading">{{ person.firstName }} {{ person.lastName }}</h1><p class="page-subtitle">{{ person.jobTitle || 'Employee' }}@if (person.department) { · {{ person.department }} }</p></div><a mat-flat-button color="primary" [routerLink]="['/manager/employees', person.id, 'edit']"><mat-icon>edit</mat-icon>Edit profile</a></header>
        <section class="info-grid">
          <mat-card class="info-card"><mat-card-content><span class="label">Employee code</span><b>{{ person.employeeCode }}</b></mat-card-content></mat-card>
          <mat-card class="info-card"><mat-card-content><span class="label">Email</span><b>{{ person.email || 'Not available' }}</b></mat-card-content></mat-card>
          <mat-card class="info-card"><mat-card-content><span class="label">Username</span><b>{{ person.username || 'Not available' }}</b></mat-card-content></mat-card>
          <mat-card class="info-card"><mat-card-content><span class="label">Hire date</span><b>{{ person.hireDate ? (person.hireDate | date:'mediumDate') : 'Not specified' }}</b></mat-card-content></mat-card>
        </section>

        <section class="skills-card">
          <div class="section-heading"><div><p class="eyebrow">TECHNICAL CAPABILITIES</p><h2>Employee skills</h2><p>Manage this employee’s catalogue skills and proficiency.</p></div><span class="count-badge">{{ employeeSkills().length }} skills</span></div>
          @if (employeeSkills().length === 0) { <div class="empty-skills"><mat-icon>psychology</mat-icon><span>No skills have been assigned yet.</span></div> }
          @if (employeeSkills().length > 0) {
            <div class="skill-table"><div class="skill-row skill-header"><span>Skill</span><span>Category</span><span>Proficiency</span><span></span></div>
              @for (skill of employeeSkills(); track skill.skillId) {
                <div class="skill-row"><div class="skill-name"><b>{{ skill.skillName }}</b>@if (!isActive(skill.skillId)) { <span class="inactive-pill">Inactive in catalogue</span> }</div><span class="category">{{ skill.category || '—' }}</span><mat-form-field appearance="outline" class="level-field"><mat-label>Level</mat-label><mat-select [value]="skill.proficiencyLevel" (selectionChange)="updateProficiency(skill, $event.value)" [disabled]="savingSkillId() === skill.skillId"><mat-option [value]="1">1 · Beginner</mat-option><mat-option [value]="2">2 · Developing</mat-option><mat-option [value]="3">3 · Proficient</mat-option><mat-option [value]="4">4 · Advanced</mat-option><mat-option [value]="5">5 · Expert</mat-option></mat-select></mat-form-field><span class="level-label">{{ levelName(skill.proficiencyLevel) }}</span></div>
              }
            </div>
          }
          <form class="add-skill" [formGroup]="addSkillForm" (ngSubmit)="addSkill()">
            <h3>Add a skill</h3><div class="add-grid"><mat-form-field appearance="outline"><mat-label>Catalogue skill</mat-label><mat-select formControlName="skillId"><mat-option [value]="0">Select a skill</mat-option>@for (skill of availableSkills(); track skill.id) { <mat-option [value]="skill.id">{{ skill.name }}@if (skill.category) { · {{ skill.category }} }</mat-option> }</mat-select>@if (addSkillForm.controls.skillId.invalid && addSkillForm.controls.skillId.touched) { <mat-error>Select an active skill that is not already assigned.</mat-error> }</mat-form-field><mat-form-field appearance="outline"><mat-label>Proficiency level</mat-label><mat-select formControlName="proficiencyLevel"><mat-option [value]="1">1 · Beginner</mat-option><mat-option [value]="2">2 · Developing</mat-option><mat-option [value]="3">3 · Proficient</mat-option><mat-option [value]="4">4 · Advanced</mat-option><mat-option [value]="5">5 · Expert</mat-option></mat-select></mat-form-field><button mat-flat-button color="primary" type="submit" [disabled]="savingAdd() || availableSkills().length === 0"><mat-icon>add</mat-icon>Add skill</button></div>
            @if (availableSkills().length === 0) { <p class="hint">All active catalogue skills are already assigned, or none are available.</p> }
          </form>
        </section>
      }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.detail-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:18px}.detail-head .eyebrow,.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.detail-head>a{height:40px;border-radius:8px}.detail-head>a mat-icon{margin-right:6px}.info-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.info-card{border:1px solid #e6ebf2;border-radius:11px;box-shadow:0 4px 16px #19304d08!important}.info-card mat-card-content{padding:16px}.label{display:block;margin-bottom:7px;color:#8793a4;font-size:10px}.info-card b{color:#34465e;font-size:12px;overflow-wrap:anywhere}.skills-card{margin-top:17px;padding:20px;background:white;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08}.section-heading{display:flex;justify-content:space-between;align-items:center;gap:15px;margin-bottom:14px}.section-heading .eyebrow{margin-bottom:5px}.section-heading h2{margin:0;color:#2f425a;font:800 17px Manrope,sans-serif}.section-heading p:not(.eyebrow){margin:5px 0 0;color:#8793a4;font-size:11px}.count-badge{padding:6px 10px;border-radius:18px;background:#edf4fb;color:#4a7198;font-size:10px;font-weight:800}.skill-table{width:100%}.skill-row{display:grid;grid-template-columns:1.3fr 1fr 200px 100px;align-items:center;gap:12px;min-height:58px;border-bottom:1px solid #edf0f4;color:#56657a;font-size:12px}.skill-header{min-height:38px;color:#8290a2;font-size:10px;font-weight:800}.skill-name{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.skill-name b{color:#30435c}.category{color:#78869a}.level-field{margin:9px 0 0}.level-label{color:#78869a;font-size:10px}.inactive-pill{padding:3px 6px;border-radius:10px;background:#fff2e1;color:#9d6b1e;font-size:9px}.empty-skills{display:flex;align-items:center;gap:9px;padding:22px 2px;color:#8793a4;font-size:12px}.empty-skills mat-icon{color:#6785a4}.add-skill{margin-top:19px;padding:17px;background:#f7f9fc;border:1px solid #edf0f4;border-radius:10px}.add-skill h3{margin:0 0 12px;color:#374a63;font-size:12px}.add-grid{display:grid;grid-template-columns:minmax(180px,1fr) minmax(180px,.7fr) auto;align-items:start;gap:12px}.add-grid mat-form-field{width:100%}.add-grid button{height:55px;border-radius:8px}.add-grid button mat-icon{margin-right:6px}.hint{margin:0;color:#8995a5;font-size:10px}.loading{min-height:190px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a}.error-state{display:flex;align-items:center;gap:9px;padding:13px 15px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.error-state button{margin-left:auto}@media(max-width:850px){.info-grid{grid-template-columns:repeat(2,1fr)}.skill-row{grid-template-columns:1.2fr .7fr 170px}.skill-row>span:last-child{display:none}}@media(max-width:600px){.detail-head{align-items:flex-start;flex-direction:column}.detail-head>a{align-self:stretch;justify-content:center}.info-grid{grid-template-columns:1fr 1fr}.skills-card{padding:15px 10px}.skill-row{grid-template-columns:1fr 130px;gap:7px;padding:8px 0}.skill-header{display:none}.category{display:none}.level-label{display:none}.add-grid{grid-template-columns:1fr}.add-grid button{width:100%}.section-heading{align-items:flex-start}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeDetailsComponent implements OnInit {
  private readonly employeeService = inject(EmployeeManagementService);
  private readonly skillService = inject(SkillManagementService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  readonly employeeId = Number(this.route.snapshot.paramMap.get('id'));
  readonly employee = signal<EmployeeRecord | null>(null);
  readonly employeeSkills = signal<EmployeeSkillRecord[]>([]);
  readonly catalogue = signal<SkillRecord[]>([]);
  readonly availableSkills = computed(() => {
    const assigned = new Set(this.employeeSkills().map(skill => skill.skillId));
    return this.catalogue().filter(skill => skill.active && !assigned.has(skill.id));
  });
  readonly loading = signal(true);
  readonly savingAdd = signal(false);
  readonly savingSkillId = signal<number | null>(null);
  readonly errorMessage = signal('');
  readonly addSkillForm = inject(FormBuilder).nonNullable.group({
    skillId: [0, [Validators.required, Validators.min(1)]],
    proficiencyLevel: [3, [Validators.required, Validators.min(1), Validators.max(5)]],
  });

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    forkJoin({ employee: this.employeeService.getById(this.employeeId), skills: this.skillService.employeeSkills(this.employeeId), catalogue: this.skillService.list() })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: result => { this.employee.set(result.employee); this.employeeSkills.set(result.skills); this.catalogue.set(result.catalogue); this.loading.set(false); },
        error: error => { this.errorMessage.set(apiErrorMessage(error, 'Employee details or assigned skills could not be loaded.')); this.loading.set(false); },
      });
  }
  isActive(skillId: number): boolean { return this.catalogue().find(skill => skill.id === skillId)?.active ?? false; }
  levelName(level: number): string { return ['', 'Beginner', 'Developing', 'Proficient', 'Advanced', 'Expert'][level] ?? `Level ${level}`; }

  addSkill(): void {
    if (this.addSkillForm.invalid || this.savingAdd()) { this.addSkillForm.markAllAsTouched(); return; }
    const value = this.addSkillForm.getRawValue();
    this.savingAdd.set(true);
    this.skillService.updateEmployeeSkills(this.employeeId, { skills: [{ skillId: value.skillId, proficiencyLevel: value.proficiencyLevel }] })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: skills => { this.employeeSkills.set(skills); this.addSkillForm.reset({ skillId: 0, proficiencyLevel: 3 }); this.savingAdd.set(false); this.notifications.success('Skill assigned to employee.'); },
        error: error => { this.savingAdd.set(false); this.notifications.error(apiErrorMessage(error, 'Skill could not be assigned.')); },
      });
  }

  updateProficiency(skill: EmployeeSkillRecord, level: number): void {
    if (level === skill.proficiencyLevel || this.savingSkillId() !== null) return;
    this.savingSkillId.set(skill.skillId);
    this.skillService.updateEmployeeSkills(this.employeeId, { skills: [{ skillId: skill.skillId, proficiencyLevel: level }] })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: skills => { this.employeeSkills.set(skills); this.savingSkillId.set(null); this.notifications.success(`${skill.skillName} proficiency updated.`); },
        error: error => { this.savingSkillId.set(null); this.notifications.error(apiErrorMessage(error, 'Proficiency could not be updated.')); },
      });
  }
}
