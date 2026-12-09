import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import { ProjectRequirementFormDialogComponent, ProjectRequirementDialogData } from './project-requirement-form-dialog.component';

describe('ProjectRequirementFormDialogComponent', () => {
  const data: ProjectRequirementDialogData = {
    skills: [
      { id: 1, name: 'Java', category: 'Platform', active: true },
      { id: 2, name: 'Legacy DB', category: null, active: false },
      { id: 3, name: 'Angular', category: 'Web', active: true },
    ],
    alreadyRequiredSkillIds: [1],
  };

  beforeEach(() => TestBed.configureTestingModule({
    imports: [ProjectRequirementFormDialogComponent],
    providers: [{ provide: MAT_DIALOG_DATA, useValue: data }, { provide: MatDialogRef, useValue: { close: vi.fn() } }],
  }));

  it('prevents duplicate skill requirements and validates proficiency and positive headcount', () => {
    const component = TestBed.createComponent(ProjectRequirementFormDialogComponent).componentInstance;
    expect(component.availableSkills.map(skill => skill.id)).toEqual([2, 3]);
    expect(component.availableSkills[0].active).toBe(false); // Backend permits inactive catalogue entries.
    expect(component.form.invalid).toBe(true);
    component.form.setValue({ skillId: 3, minimumProficiency: 5, requiredCount: 2 });
    expect(component.form.valid).toBe(true);
    component.form.controls.minimumProficiency.setValue(6);
    expect(component.form.invalid).toBe(true);
    component.form.controls.minimumProficiency.setValue(1);
    component.form.controls.requiredCount.setValue(0);
    expect(component.form.invalid).toBe(true);
  });
});
