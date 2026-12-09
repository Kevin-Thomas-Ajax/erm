import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { EmployeeProfile } from '../../core/employee/employee-profile.models';
import { EmployeeProfileService } from '../../core/employee/employee-profile.service';
import { apiErrorMessage } from '../../core/api/api-error';

@Component({
  selector: 'erm-employee-dashboard', standalone: true,
  imports: [DatePipe, RouterLink, MatCardModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="page-content">
      <header class="welcome"><div class="eyebrow">EMPLOYEE WORKSPACE</div><h1 class="page-heading">Welcome, {{ profile()?.firstName || profile()?.username || 'back' }}.</h1><p class="page-subtitle">Your personal workspace and employee information.</p></header>
      @if (errorMessage()) { <div class="state-card error" role="alert"><mat-icon>error_outline</mat-icon><div><b>We couldn’t load your profile.</b><p>{{ errorMessage() }}</p></div></div> }
      @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading your profile…</span></div> }
      @if (profile(); as data) {
        <section class="profile-card">
          <div class="profile-heading"><div class="profile-avatar">{{ initials(data) }}</div><div><span class="section-label">MY PROFILE</span><h2>{{ data.firstName }} {{ data.lastName }}</h2><p>{{ data.jobTitle || 'Employee' }}@if (data.department) { <span> · {{ data.department }}</span> }</p></div><a routerLink="/employee/profile" class="profile-link">Profile details <mat-icon>arrow_forward</mat-icon></a></div>
          <div class="profile-details"><div><span>Employee code</span><b>{{ data.employeeCode }}</b></div><div><span>Work email</span><b>{{ data.email || 'Not available' }}</b></div><div><span>Hire date</span><b>{{ data.hireDate ? (data.hireDate | date:'mediumDate') : 'Not available' }}</b></div></div>
        </section>
      }
      <div class="section-title"><div><h2>Your workspace</h2><p>Quick links to your employee tools.</p></div></div>
      <section class="module-grid">
        @for (module of modules; track module.path) {
          <a class="module-card" [routerLink]="module.path"><span class="module-icon"><mat-icon>{{ module.icon }}</mat-icon></span><span class="module-copy"><b>{{ module.name }}</b><small>Available in a later milestone</small></span><mat-icon class="module-arrow">arrow_forward</mat-icon></a>
        }
      </section>
    </div>
  `,
  styles: [`
    .welcome{margin-bottom:24px}.eyebrow,.section-label{color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.welcome .eyebrow{margin-bottom:9px}.page-subtitle{margin-top:8px}.profile-card{padding:21px 24px;background:#fff;border:1px solid #e6ebf2;border-radius:13px}.profile-heading{display:flex;align-items:center;gap:15px}.profile-avatar{display:grid;place-items:center;width:52px;height:52px;border-radius:15px;background:linear-gradient(140deg,#dceaf9,#edf3fa);color:#355f8a;font:800 16px Manrope,sans-serif}.profile-heading h2{margin:5px 0 3px;color:#263951;font:800 18px Manrope,sans-serif}.profile-heading p{margin:0;color:#78869a;font-size:12px}.profile-link{display:flex;align-items:center;gap:5px;margin-left:auto;color:#3f6f9c;font-size:11px;font-weight:700;text-decoration:none}.profile-link mat-icon{font-size:16px;width:16px;height:16px}.profile-details{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:22px;padding-top:18px;border-top:1px solid #eef1f5}.profile-details span,.profile-details b{display:block}.profile-details span{margin-bottom:6px;color:#8793a3;font-size:10px}.profile-details b{color:#34465e;font-size:12px}.section-title{display:flex;align-items:center;justify-content:space-between;margin:30px 0 13px}.section-title h2{margin:0;color:#2c3e57;font:800 17px Manrope,sans-serif}.section-title p{margin:5px 0 0;color:#8591a2;font-size:11px}.module-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}.module-card{min-height:78px;padding:14px;display:flex;align-items:center;gap:13px;background:#fff;border:1px solid #e7ecf2;border-radius:11px;text-decoration:none;transition:border-color .15s,transform .15s}.module-card:hover{border-color:#b8cce0;transform:translateY(-1px)}.module-icon{display:grid;place-items:center;width:40px;height:40px;border-radius:11px;background:#edf3fa;color:#4b739b}.module-icon mat-icon{font-size:20px}.module-copy b,.module-copy small{display:block}.module-copy b{color:#34465e;font-size:12px}.module-copy small{margin-top:5px;color:#939dad;font-size:10px}.module-arrow{margin-left:auto;color:#97a4b5;font-size:18px}.state-card{display:flex;align-items:flex-start;gap:12px;margin-bottom:16px}.state-card p{margin:6px 0 0}.error{color:#9d342b;background:#fff4f2}.loading{min-height:150px;display:flex;align-items:center;justify-content:center;gap:12px;color:#77859a}@media(max-width:620px){.profile-heading{align-items:flex-start;flex-wrap:wrap}.profile-link{width:100%;margin-left:67px}.profile-details{grid-template-columns:1fr 1fr}.module-grid{grid-template-columns:1fr}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeDashboardComponent implements OnInit {
  private readonly profileService = inject(EmployeeProfileService);
  private readonly destroyRef = inject(DestroyRef);
  readonly profile = signal<EmployeeProfile | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly modules = [
    { name: 'My Profile', icon: 'person_outline', path: '/employee/profile' },
    { name: 'My Skills', icon: 'psychology', path: '/employee/skills' },
    { name: 'My Allocations', icon: 'pie_chart_outline', path: '/employee/allocations' },
    { name: 'My Tasks', icon: 'task_alt', path: '/employee/tasks' },
    { name: 'My Timesheets', icon: 'schedule', path: '/employee/timesheets' },
  ];
  ngOnInit(): void {
    this.profileService.getOwnProfile().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: profile => { this.profile.set(profile); this.loading.set(false); },
      error: error => { this.errorMessage.set(apiErrorMessage(error, 'Your profile could not be loaded.')); this.loading.set(false); },
    });
  }
  initials(profile: EmployeeProfile): string { return `${profile.firstName[0] ?? ''}${profile.lastName[0] ?? ''}`.toUpperCase(); }
}
