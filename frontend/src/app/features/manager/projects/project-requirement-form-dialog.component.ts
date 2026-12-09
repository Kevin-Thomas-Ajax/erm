import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ProjectRequirement, ProjectRequirementRequest } from '../../../core/projects/project.models';
import { SkillRecord } from '../../../core/skills/skill.models';

export interface ProjectRequirementDialogData {
  skills: SkillRecord[];
  requirement?: ProjectRequirement;
  alreadyRequiredSkillIds: number[];
}

@Component({
  selector: 'erm-project-requirement-form-dialog', standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>{{ data.requirement ? 'Edit skill requirement' : 'Add skill requirement' }}</h2>
    <mat-dialog-content><p class="hint">Set the minimum proficiency and number of people needed for this project.</p>
      <form [formGroup]="form" class="fields">
        <mat-form-field appearance="outline"><mat-label>Skill</mat-label><mat-select formControlName="skillId"><mat-option [value]="null" disabled>Select a catalogue skill</mat-option>@for (skill of availableSkills; track skill.id) { <mat-option [value]="skill.id">{{ skill.name }}{{ skill.category ? ' · ' + skill.category : '' }}{{ skill.active ? '' : ' · Inactive' }}</mat-option> }</mat-select>@if (form.controls.skillId.invalid && form.controls.skillId.touched) { <mat-error>Select a skill.</mat-error> }</mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Minimum proficiency</mat-label><mat-select formControlName="minimumProficiency">@for (level of levels; track level) { <mat-option [value]="level">{{ level }} / 5</mat-option> }</mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>People required</mat-label><input matInput type="number" min="1" step="1" formControlName="requiredCount">@if (form.controls.requiredCount.invalid && form.controls.requiredCount.touched) { <mat-error>Enter a positive whole number.</mat-error> }</mat-form-field>
      </form>
      @if (availableSkills.length === 0) { <p class="no-skills">Every catalogue skill is already listed for this project.</p> }
      <p class="inactive-note">Inactive catalogue skills are shown because the project API permits existing inactive skills to be used in requirements.</p>
    </mat-dialog-content><mat-dialog-actions align="end"><button mat-button mat-dialog-close>Cancel</button><button mat-flat-button color="primary" [disabled]="form.invalid" (click)="save()">{{ data.requirement ? 'Save requirement' : 'Add requirement' }}</button></mat-dialog-actions>
  `,
  styles: [`.hint{margin:0 0 16px;color:#748198;font-size:12px}.fields{display:grid;gap:5px}.fields mat-form-field{width:100%}.no-skills{padding:10px;border-radius:7px;background:#f4f6f9;color:#728097;font-size:11px}.inactive-note{margin:3px 0 0;color:#8995a5;font-size:10px;line-height:1.5}mat-dialog-actions{padding-bottom:18px}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectRequirementFormDialogComponent {
  readonly data = inject<ProjectRequirementDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<ProjectRequirementFormDialogComponent, ProjectRequirementRequest>);
  private readonly fb = inject(FormBuilder);
  readonly levels = [1, 2, 3, 4, 5];
  readonly availableSkills = this.data.skills.filter(skill => !this.data.alreadyRequiredSkillIds.includes(skill.id) || skill.id === this.data.requirement?.skillId);
  readonly form = this.fb.nonNullable.group({
    skillId: [this.data.requirement?.skillId ?? 0, [Validators.required, Validators.min(1)]],
    minimumProficiency: [this.data.requirement?.minimumProficiency ?? 1, [Validators.required, Validators.min(1), Validators.max(5)]],
    requiredCount: [this.data.requirement?.requiredCount ?? 1, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
  });
  save(): void { if (this.form.invalid) { this.form.markAllAsTouched(); return; } this.dialogRef.close(this.form.getRawValue()); }
}
