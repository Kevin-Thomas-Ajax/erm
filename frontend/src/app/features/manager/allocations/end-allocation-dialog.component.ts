import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AllocationEndRequest } from '../../../core/allocations/allocation.models';

export interface EndAllocationDialogData { startDate: string; }

function endDateRange(control: AbstractControl): ValidationErrors | null {
  const date = control.get('endDate')?.value as string | null;
  if (!date) return null;
  if (date < (control.get('startDate')?.value as string ?? '')) return { beforeStart: true };
  const today = new Date();
  const localToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return date > localToday ? { futureDate: true } : null;
}

@Component({
  selector: 'erm-end-allocation-dialog', standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `<h2 mat-dialog-title>End allocation</h2><mat-dialog-content><p class="intro">This records the allocation as completed and preserves its history.</p><form [formGroup]="form"><mat-form-field appearance="outline"><mat-label>Last allocation date</mat-label><input matInput type="date" formControlName="endDate" [min]="data.startDate" [max]="today"><mat-hint>Must be on or after {{ data.startDate }} and no later than today.</mat-hint>@if (form.controls.endDate.hasError('required') && form.controls.endDate.touched) { <mat-error>Select an end date.</mat-error> }@if (form.hasError('beforeStart')) { <mat-error>Date must be on or after the allocation start.</mat-error> }@if (form.hasError('futureDate')) { <mat-error>An allocation can only be ended on or before today.</mat-error> }</mat-form-field></form></mat-dialog-content><mat-dialog-actions align="end"><button mat-button mat-dialog-close>Keep active</button><button mat-flat-button color="primary" [disabled]="form.invalid" (click)="confirm()">End allocation</button></mat-dialog-actions>`,
  styles: [`.intro{margin:0 0 13px;color:#718096;font-size:12px}.mat-mdc-form-field{width:100%}mat-dialog-actions{padding-bottom:18px}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EndAllocationDialogComponent {
  readonly data = inject<EndAllocationDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<EndAllocationDialogComponent, AllocationEndRequest>);
  private readonly fb = inject(FormBuilder);
  private readonly now = new Date();
  readonly today = `${this.now.getFullYear()}-${String(this.now.getMonth() + 1).padStart(2, '0')}-${String(this.now.getDate()).padStart(2, '0')}`;
  readonly form = this.fb.nonNullable.group({ startDate: [this.data.startDate], endDate: [this.today, Validators.required] }, { validators: endDateRange });
  confirm(): void { if (this.form.invalid) { this.form.markAllAsTouched(); return; } this.dialogRef.close({ endDate: this.form.controls.endDate.value }); }
}
