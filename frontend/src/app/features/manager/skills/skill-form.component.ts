import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { filter } from 'rxjs';
import { SkillManagementService } from '../../../core/skills/skill-management.service';
import { SkillCreateRequest, SkillUpdateRequest } from '../../../core/skills/skill.models';
import { NotificationService } from '../../../core/notifications/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/confirm-dialog.component';

@Component({
  selector: 'erm-skill-form', standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSlideToggleModule],
  template: `
    <div class="page-content"><a class="back-link" routerLink="/manager/skills"><mat-icon>arrow_back</mat-icon>Skills catalogue</a>
      <header class="form-head"><p class="eyebrow">SKILLS CATALOGUE</p><h1 class="page-heading">{{ isCreate ? 'Create skill' : 'Edit skill' }}</h1><p class="page-subtitle">{{ isCreate ? 'Add a capability to the shared skills catalogue.' : 'Update the skill details or make it unavailable for new assignments.' }}</p></header>
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading skill…</span></div> }
      @if (!loading()) {
        @if (errorMessage()) { <div class="server-error" role="alert"><mat-icon>error_outline</mat-icon>{{ errorMessage() }}</div> }
        <form [formGroup]="form" (ngSubmit)="save()" novalidate><mat-card class="form-card"><mat-card-header><mat-card-title>Skill details</mat-card-title><mat-card-subtitle>Skill names must be unique in the catalogue.</mat-card-subtitle></mat-card-header><mat-card-content class="fields">
          <mat-form-field appearance="outline"><mat-label>Skill name</mat-label><input matInput formControlName="name" maxlength="120" placeholder="e.g. Java"><mat-hint>Required · up to 120 characters</mat-hint>@if (form.controls.name.invalid && (form.controls.name.touched || form.controls.name.dirty)) { <mat-error>Enter a skill name up to 120 characters.</mat-error> }</mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Category</mat-label><input matInput formControlName="category" maxlength="100" placeholder="e.g. Platform"><mat-hint>Optional · up to 100 characters</mat-hint>@if (form.controls.category.invalid) { <mat-error>Use at most 100 characters.</mat-error> }</mat-form-field>
          @if (!isCreate) { <div class="active-control"><mat-slide-toggle formControlName="active">Active in catalogue</mat-slide-toggle><p>Inactive skills remain visible on existing employee profiles but cannot be newly assigned.</p></div> }
        </mat-card-content></mat-card><div class="form-actions"><a mat-button routerLink="/manager/skills">Cancel</a><button mat-flat-button color="primary" type="submit" [disabled]="saving() || form.invalid">@if (!saving()) { <mat-icon>save</mat-icon> } @if (saving()) { <mat-spinner diameter="18"></mat-spinner> } @else { <span>{{ isCreate ? 'Create skill' : 'Save changes' }}</span> }</button></div></form>
      }
    </div>
  `,
  styles: [`
    .back-link{display:inline-flex;align-items:center;gap:5px;margin:0 0 20px;color:#53779b;text-decoration:none;font-size:11px;font-weight:700}.back-link mat-icon{font-size:17px;width:17px;height:17px}.form-head{margin-bottom:20px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.form-card{max-width:780px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.form-card mat-card-header{padding:18px 20px 0}.form-card mat-card-title{font-size:14px;font-weight:800;color:#2e425b}.form-card mat-card-subtitle{font-size:11px;color:#8793a4}.fields{display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;padding:20px!important}.fields mat-form-field{width:100%}.active-control{grid-column:1/-1;padding:7px 0}.active-control p{margin:7px 0 0;color:#8491a2;font-size:11px}.form-actions{max-width:780px;display:flex;justify-content:flex-end;gap:10px;margin:17px 0}.form-actions button{min-width:145px;height:42px;border-radius:8px}.form-actions button mat-icon{margin-right:6px}.server-error{display:flex;align-items:center;gap:8px;max-width:780px;padding:12px 14px;margin-bottom:14px;border-radius:8px;background:#fff0ef;color:#a43329;font-size:12px}.loading{min-height:180px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a}@media(max-width:620px){.fields{grid-template-columns:1fr;padding:15px 12px!important}.active-control{grid-column:auto}.form-actions{position:sticky;bottom:0;padding:12px;background:#f4f7fb}.form-actions button{flex:1}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkillFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(SkillManagementService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  readonly isCreate = this.route.snapshot.data['mode'] === 'create';
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  private currentActive = true;
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    category: ['', Validators.maxLength(100)],
    active: [true],
  });

  ngOnInit(): void {
    if (this.isCreate) return;
    this.loading.set(true);
    this.service.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: skills => {
        const skill = skills.find(item => item.id === this.id);
        if (!skill) { this.errorMessage.set('That skill was not found in the catalogue.'); this.loading.set(false); return; }
        this.currentActive = skill.active;
        this.form.patchValue({ name: skill.name, category: skill.category ?? '', active: skill.active });
        this.loading.set(false);
      },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'Skill details could not be loaded.')); this.loading.set(false); },
    });
  }

  save(): void {
    if (this.form.invalid || this.saving()) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue();
    if (!this.isCreate && this.currentActive && !value.active) {
      const data: ConfirmDialogData = { title: 'Deactivate this skill?', message: 'Employees will keep this skill on their profiles, but it will no longer be available for new assignments.', confirmLabel: 'Deactivate skill' };
      this.dialog.open(ConfirmDialogComponent, { data, width: '420px', maxWidth: 'calc(100vw - 32px)' }).afterClosed()
        .pipe(filter(confirmed => confirmed === true), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.persist(value.name, value.category, value.active));
      return;
    }
    this.persist(value.name, value.category, value.active);
  }

  private persist(name: string, category: string, active: boolean): void {
    this.saving.set(true); this.errorMessage.set('');
    if (this.isCreate) {
      const request: SkillCreateRequest = { name: name.trim(), category: category.trim() || null };
      this.service.create(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => { this.saving.set(false); this.notifications.success('Skill added to the catalogue.'); void this.router.navigate(['/manager/skills']); },
        error: error => this.fail(error, 'Skill could not be created. Check whether its name is already in use.'),
      });
      return;
    }
    const request: SkillUpdateRequest = { name: name.trim(), category: category.trim() || null, active };
    this.service.update(this.id, request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.saving.set(false); this.notifications.success('Skill catalogue entry updated.'); void this.router.navigate(['/manager/skills']); },
      error: error => this.fail(error, 'Skill changes could not be saved.'),
    });
  }

  private fail(error: unknown, fallback: string): void {
    const message = apiErrorMessage(error, fallback); this.errorMessage.set(message); this.notifications.error(message); this.saving.set(false);
  }
}
