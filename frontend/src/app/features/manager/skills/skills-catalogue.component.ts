import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { SkillManagementService } from '../../../core/skills/skill-management.service';
import { SkillRecord } from '../../../core/skills/skill.models';
import { apiErrorMessage } from '../../../core/api/api-error';

@Component({
  selector: 'erm-skills-catalogue', standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatPaginatorModule, MatProgressSpinnerModule, MatTableModule],
  template: `
    <div class="page-content">
      <header class="page-head"><div><p class="eyebrow">CAPABILITY FRAMEWORK</p><h1 class="page-heading">Skills catalogue</h1><p class="page-subtitle">Maintain the technical skills available across the organization.</p></div><a mat-flat-button color="primary" routerLink="/manager/skills/new"><mat-icon>add</mat-icon>Create skill</a></header>
      <section class="catalogue-card">
        <div class="search-row"><mat-form-field appearance="outline" class="search-field"><mat-label>Search skill or category</mat-label><mat-icon matPrefix>search</mat-icon><input matInput [formControl]="searchControl" placeholder="For example, Java or Platform"><button mat-icon-button matSuffix type="button" aria-label="Clear search" (click)="searchControl.setValue('')" [disabled]="!searchControl.value"><mat-icon>close</mat-icon></button></mat-form-field><div class="catalogue-count">{{ filtered().length }} skills</div></div>
        @if (errorMessage()) { <div class="error-state" role="alert"><mat-icon>error_outline</mat-icon>{{ errorMessage() }}<button mat-button (click)="load()">Retry</button></div> }
        @if (loading()) { <div class="loading"><mat-spinner diameter="32"></mat-spinner><span>Loading skills catalogue…</span></div> }
        @if (!loading() && !errorMessage() && pageRows().length === 0) { <div class="empty-state"><span><mat-icon>psychology</mat-icon></span><b>{{ searchControl.value ? 'No matching skills' : 'The catalogue is empty' }}</b><p>{{ searchControl.value ? 'Try another skill or category.' : 'Create a skill to make it available for employee profiles.' }}</p>@if (!searchControl.value) { <a mat-stroked-button routerLink="/manager/skills/new">Create skill</a> }</div> }
        @if (!loading() && !errorMessage() && pageRows().length > 0) {
          <div class="table-wrap"><table mat-table [dataSource]="pageRows()" aria-label="Skills catalogue">
            <ng-container matColumnDef="skill"><th mat-header-cell *matHeaderCellDef>Skill</th><td mat-cell *matCellDef="let skill"><div class="skill-cell"><span class="skill-icon"><mat-icon>psychology</mat-icon></span><span><b>{{ skill.name }}</b><small>Skill #{{ skill.id }}</small></span></div></td></ng-container>
            <ng-container matColumnDef="category"><th mat-header-cell *matHeaderCellDef>Category</th><td mat-cell *matCellDef="let skill">{{ skill.category || 'Uncategorized' }}</td></ng-container>
            <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let skill"><span class="status" [class.active]="skill.active" [class.inactive]="!skill.active"><i></i>{{ skill.active ? 'Active' : 'Inactive' }}</span></td></ng-container>
            <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef><span class="visually-hidden">Actions</span></th><td mat-cell *matCellDef="let skill"><a mat-icon-button [routerLink]="['/manager/skills', skill.id, 'edit']" [attr.aria-label]="'Edit ' + skill.name"><mat-icon>edit</mat-icon></a></td></ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table></div>
          <mat-paginator [length]="filtered().length" [pageIndex]="pageIndex()" [pageSize]="pageSize()" [pageSizeOptions]="[10, 20, 50]" (page)="changePage($event)" showFirstLastButtons aria-label="Skills catalogue pagination"></mat-paginator>
        }
      </section>
    </div>
  `,
  styles: [`
    .page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:22px}.eyebrow{margin:0 0 8px;color:#557aa3;font-size:10px;font-weight:800;letter-spacing:.15em}.page-head>a{height:42px;border-radius:8px}.page-head>a mat-icon{margin-right:7px}.catalogue-card{overflow:hidden;background:#fff;border:1px solid #e6ebf2;border-radius:13px;box-shadow:0 4px 16px #19304d08}.search-row{display:flex;align-items:center;gap:18px;padding:20px 20px 4px}.search-field{width:min(470px,100%)}.search-field mat-icon{color:#7b899c}.catalogue-count{margin-top:-18px;color:#8793a4;font-size:11px}.table-wrap{overflow-x:auto}table{width:100%;min-width:560px}.mat-mdc-header-row{height:46px;background:#f7f9fc}.mat-mdc-header-cell{color:#78869a;font-size:10px;font-weight:800}.mat-mdc-cell{height:62px;color:#56657a;font-size:12px;border-bottom-color:#edf1f5}.mat-column-actions{width:70px}.skill-cell{display:flex;align-items:center;gap:10px}.skill-cell b,.skill-cell small{display:block}.skill-cell b{color:#30435c}.skill-cell small{margin-top:4px;color:#8b97a8;font-size:10px}.skill-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:#eef3fa;color:#52799f}.skill-icon mat-icon{font-size:18px}.status{display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border-radius:16px;font-size:10px;font-weight:700}.status i{width:6px;height:6px;border-radius:50%;background:currentColor}.status.active{color:#398268;background:#e9f5ef}.status.inactive{color:#987443;background:#f6f0e7}.loading{height:200px;display:flex;align-items:center;justify-content:center;gap:12px;color:#718097;font-size:12px}.empty-state{min-height:240px;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;color:#34465e}.empty-state>span{display:grid;place-items:center;width:48px;height:48px;margin-bottom:14px;border-radius:14px;background:#edf3fa;color:#5079a0}.empty-state p{margin:7px 0 16px;color:#8995a5;font-size:12px}.error-state{display:flex;align-items:center;gap:9px;padding:13px 18px;color:#a43329;background:#fff4f2;font-size:12px}.error-state button{margin-left:auto}.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}@media(max-width:620px){.page-head{align-items:flex-start;flex-direction:column}.page-head>a{align-self:stretch;justify-content:center}.search-row{padding:18px 13px 4px;gap:0;flex-direction:column}.search-field{width:100%}.catalogue-count{align-self:flex-end;margin:-10px 0 7px}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkillsCatalogueComponent implements OnInit {
  private readonly service = inject(SkillManagementService);
  private readonly destroyRef = inject(DestroyRef);
  readonly allSkills = signal<SkillRecord[]>([]);
  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly searchQuery = signal('');
  readonly filtered = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    return this.allSkills().filter(skill => !query || skill.name.toLowerCase().includes(query) || (skill.category ?? '').toLowerCase().includes(query));
  });
  readonly pageIndex = signal(0);
  readonly pageSize = signal(20);
  readonly pageRows = computed(() => this.filtered().slice(this.pageIndex() * this.pageSize(), (this.pageIndex() + 1) * this.pageSize()));
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly columns = ['skill', 'category', 'status', 'actions'];

  ngOnInit(): void {
    this.searchControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(value => { this.searchQuery.set(value); this.pageIndex.set(0); });
    this.load();
  }
  load(): void {
    this.loading.set(true); this.errorMessage.set('');
    this.service.list().subscribe({
      next: skills => { this.allSkills.set(skills); this.loading.set(false); },
      error: error => { this.allSkills.set([]); this.errorMessage.set(apiErrorMessage(error, 'The skills catalogue could not be loaded.')); this.loading.set(false); },
    });
  }
  changePage(event: PageEvent): void { this.pageIndex.set(event.pageIndex); this.pageSize.set(event.pageSize); }
}
