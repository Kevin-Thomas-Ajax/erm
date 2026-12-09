import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmLabel: string;
}

@Component({
  selector: 'erm-confirm-dialog', standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  template: `<div class="dialog-icon"><mat-icon>help_outline</mat-icon></div><h2 mat-dialog-title>{{ data.title }}</h2><mat-dialog-content>{{ data.message }}</mat-dialog-content><mat-dialog-actions align="end"><button mat-button (click)="close(false)">Cancel</button><button mat-flat-button color="primary" (click)="close(true)">{{ data.confirmLabel }}</button></mat-dialog-actions>`,
  styles: [`.dialog-icon{display:grid;place-items:center;width:42px;height:42px;margin:20px 24px 0;border-radius:12px;background:#fff3e2;color:#aa7628}.dialog-icon mat-icon{font-size:22px;width:22px;height:22px}h2[mat-dialog-title]{padding-top:10px;margin-bottom:6px}mat-dialog-content{color:#68778d;font-size:13px;line-height:1.6}mat-dialog-actions{padding:8px 24px 20px}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialogComponent {
  readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<ConfirmDialogComponent, boolean>);
  close(confirmed: boolean): void { this.dialogRef.close(confirmed); }
}
