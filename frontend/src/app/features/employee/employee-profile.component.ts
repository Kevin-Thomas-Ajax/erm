import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { EmployeeProfile } from '../../core/employee/employee-profile.models';
import { EmployeeProfileService } from '../../core/employee/employee-profile.service';
import { apiErrorMessage } from '../../core/api/api-error';

@Component({
  selector: 'erm-employee-profile', standalone: true,
  imports: [DatePipe, MatCardModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="page-content"><header><p class="eyebrow">EMPLOYEE SELF-SERVICE</p><h1 class="page-heading">My Profile</h1><p class="page-subtitle">Your current employee information.</p></header>
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading your profile…</span></div> }
      @if (errorMessage()) { <div class="error" role="alert"><mat-icon>error_outline</mat-icon>{{ errorMessage() }}</div> }
      @if (profile(); as data) { <mat-card class="profile-card"><mat-card-content>
        <div class="identity"><div class="avatar">{{ initials(data) }}</div><div><h2>{{ data.firstName }} {{ data.lastName }}</h2><p>{{ data.jobTitle || 'Employee' }}@if (data.department) { · {{ data.department }} }</p></div></div>
        <div class="details"><div><span>Employee code</span><b>{{ data.employeeCode }}</b></div><div><span>Username</span><b>{{ data.username || 'Not available' }}</b></div><div><span>Email</span><b>{{ data.email || 'Not available' }}</b></div><div><span>Department</span><b>{{ data.department || 'Not specified' }}</b></div><div><span>Job title</span><b>{{ data.jobTitle || 'Not specified' }}</b></div><div><span>Hire date</span><b>{{ data.hireDate ? (data.hireDate | date:'longDate') : 'Not available' }}</b></div></div>
        <p class="privacy"><mat-icon>lock</mat-icon>This information belongs to your authenticated employee account.</p>
      </mat-card-content></mat-card> }
    </div>
  `,
  styles: [`.eyebrow{margin:0 0 9px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}header{margin-bottom:23px}.profile-card{max-width:880px;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08!important}.identity{display:flex;align-items:center;gap:15px;padding:9px 2px 22px;border-bottom:1px solid #edf0f4}.avatar{display:grid;place-items:center;width:54px;height:54px;border-radius:15px;background:#e5eff9;color:#355f8a;font:800 17px Manrope,sans-serif}.identity h2{margin:0 0 5px;color:#263951;font:800 18px Manrope,sans-serif}.identity p{margin:0;color:#7d899a;font-size:12px}.details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 28px;padding:25px 2px}.details span,.details b{display:block}.details span{margin-bottom:7px;color:#8793a3;font-size:10px}.details b{color:#34465e;font-size:12px}.privacy{display:flex;align-items:center;gap:7px;margin:0;padding-top:15px;border-top:1px solid #edf0f4;color:#8995a5;font-size:10px}.privacy mat-icon{width:15px;height:15px;font-size:15px;color:#5d8b76}.loading{min-height:200px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a}.error{display:flex;gap:9px;padding:14px;border-radius:9px;background:#fff0ef;color:#a43329;font-size:13px}@media(max-width:600px){.details{grid-template-columns:1fr;gap:17px}}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeProfileComponent implements OnInit {
  private readonly profileService = inject(EmployeeProfileService);
  private readonly destroyRef = inject(DestroyRef);
  readonly profile = signal<EmployeeProfile | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  ngOnInit(): void {
    this.profileService.getOwnProfile().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: profile => { this.profile.set(profile); this.loading.set(false); },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'Your profile could not be loaded.')); this.loading.set(false); },
    });
  }
  initials(profile: EmployeeProfile): string { return `${profile.firstName[0] ?? ''}${profile.lastName[0] ?? ''}`.toUpperCase(); }
}
