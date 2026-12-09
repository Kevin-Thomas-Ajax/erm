import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { AuthService } from '../core/auth/auth.service';

interface NavigationItem { label: string; icon: string; path: string; }

@Component({
  selector: 'erm-app-shell', standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule, MatIconModule, MatSidenavModule, MatToolbarModule],
  template: `
    <mat-sidenav-container class="shell-container">
      <mat-sidenav #drawer class="side-nav" [mode]="mobile() ? 'over' : 'side'" [opened]="!mobile()">
        <a class="brand" [routerLink]="homePath"><span class="brand-icon"><mat-icon>account_tree</mat-icon></span><span><b>ERM</b><small>Workspace</small></span></a>
        <div class="nav-caption">WORKSPACE</div>
        <nav aria-label="Main navigation">
          @for (item of navigation(); track item.path) {
            <a class="nav-link" [routerLink]="item.path" routerLinkActive="active" (click)="closeOnMobile(drawer)"><mat-icon>{{ item.icon }}</mat-icon><span>{{ item.label }}</span></a>
          }
        </nav>
        <div class="side-footer"><div class="side-status"><span></span>System connected</div><div>Employee &amp; Project<br>Resource Management</div></div>
      </mat-sidenav>
      <mat-sidenav-content>
        <mat-toolbar class="topbar">
          @if (mobile()) { <button mat-icon-button aria-label="Open navigation" (click)="drawer.toggle()"><mat-icon>menu</mat-icon></button> }
          <div class="crumb"><span>Workspace</span><mat-icon>chevron_right</mat-icon><b>{{ pageTitle() }}</b></div>
          <span class="spacer"></span>
          <div class="user-chip"><span class="avatar">{{ initials() }}</span><span class="user-details"><b>{{ displayName() }}</b><small>{{ auth.currentUser()?.role }}</small></span></div>
          <button mat-icon-button class="logout" aria-label="Sign out" title="Sign out" (click)="logout()"><mat-icon>logout</mat-icon></button>
        </mat-toolbar>
        <main class="main-area"><router-outlet /></main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    :host{display:block;min-height:100vh}.shell-container{min-height:100vh;background:#f4f7fb}.side-nav{width:254px;background:#122238;color:#d6e0eb;border:0;padding:22px 14px;display:flex;flex-direction:column}.brand{height:52px;display:flex;align-items:center;gap:12px;padding:0 10px;text-decoration:none;color:white}.brand-icon{display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:#29496d;color:#b9d4f1}.brand b{display:block;font:800 16px Manrope,sans-serif;letter-spacing:.08em}.brand small{display:block;margin-top:2px;color:#95a6bb;font-size:11px}.nav-caption{margin:39px 12px 12px;color:#71849b;font-size:10px;font-weight:800;letter-spacing:.16em}.nav-link{height:46px;margin:4px 0;padding:0 12px;display:flex;align-items:center;gap:13px;color:#aebdce;text-decoration:none;border-radius:9px;font-size:13px;font-weight:600}.nav-link mat-icon{width:20px;height:20px;font-size:20px;color:#8ea3bc}.nav-link:hover{background:#1a304a;color:#fff}.nav-link.active{color:#fff;background:#244366;box-shadow:inset 3px 0 #78a9dc}.nav-link.active mat-icon{color:#a8cefa}.side-footer{margin-top:auto;padding:15px 11px;color:#71849b;font-size:10px;line-height:1.6}.side-status{display:flex;align-items:center;gap:7px;margin-bottom:16px;color:#a8bbcf;font-size:11px}.side-status span{height:7px;width:7px;border-radius:50%;background:#50c59a}.topbar{height:72px;padding:0 28px;background:#fff;border-bottom:1px solid #e8edf3;color:#24344c}.crumb{display:flex;align-items:center;gap:7px;font-size:12px;color:#8390a2}.crumb mat-icon{font-size:17px;width:17px;height:17px}.crumb b{color:#263851;font-weight:700}.spacer{flex:1}.user-chip{display:flex;align-items:center;gap:9px;margin-right:13px}.avatar{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#e7eff8;color:#315a83;font-size:12px;font-weight:800}.user-details b,.user-details small{display:block}.user-details b{font-size:12px;color:#273951}.user-details small{margin-top:2px;font-size:10px;color:#7e8ba0}.logout{color:#74839a}.main-area{min-height:calc(100vh - 72px)}@media(max-width:760px){.side-nav{width:270px}.topbar{height:62px;padding:0 10px}.user-details{display:none}.user-chip{margin-right:4px}.main-area{min-height:calc(100vh - 62px)}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShellComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly mobile = signal(typeof window !== 'undefined' && window.innerWidth <= 760);
  readonly navigation = computed<NavigationItem[]>(() => this.auth.currentUser()?.role === 'MANAGER'
    ? [
      { label: 'Overview', icon: 'space_dashboard', path: '/manager/dashboard' },
      { label: 'Employees', icon: 'groups', path: '/manager/employees' },
      { label: 'Skills Catalogue', icon: 'psychology', path: '/manager/skills' },
      { label: 'Projects', icon: 'work_outline', path: '/manager/projects' },
      { label: 'Allocations', icon: 'pie_chart_outline', path: '/manager/allocations' },
      { label: 'Tasks', icon: 'task_alt', path: '/manager/tasks' },
      { label: 'Timesheets', icon: 'schedule', path: '/manager/timesheets' },
    ]
    : [
      { label: 'My Overview', icon: 'space_dashboard', path: '/employee/dashboard' },
      { label: 'My Profile', icon: 'person_outline', path: '/employee/profile' },
      { label: 'My Skills', icon: 'psychology', path: '/employee/skills' },
      { label: 'My Allocations', icon: 'pie_chart_outline', path: '/employee/allocations' },
      { label: 'My Tasks', icon: 'task_alt', path: '/employee/tasks' },
      { label: 'My Timesheets', icon: 'schedule', path: '/employee/timesheets' },
    ]);
  readonly homePath = this.auth.currentUser()?.role === 'MANAGER' ? '/manager/dashboard' : '/employee/dashboard';
  readonly displayName = computed(() => {
    const user = this.auth.currentUser();
    return user?.username || user?.email || 'Account';
  });
  readonly initials = computed(() => this.displayName().split(/[.@_+-]/).filter(Boolean).slice(0, 2).map(v => v[0]?.toUpperCase()).join('') || 'U');
  readonly pageTitle = computed(() => this.router.url.split('?')[0].split('/').filter(Boolean).at(-1)?.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'Overview');

  @HostListener('window:resize') onResize(): void { this.mobile.set(window.innerWidth <= 760); }
  closeOnMobile(drawer: { close(): void }): void { if (this.mobile()) drawer.close(); }
  logout(): void { this.auth.logout(); void this.router.navigate(['/login']); }
}
