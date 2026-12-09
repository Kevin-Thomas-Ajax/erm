import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import { EmployeeManagementService } from '../employee/employee-management.service';
import { EmployeeRecord, SpringPage } from '../employee/employee-management.models';
import { ProjectManagementService } from '../projects/project-management.service';
import { ProjectSummary, ProjectPage } from '../projects/project.models';

@Injectable({ providedIn: 'root' })
export class AllocationOptionsService {
  private readonly employeesService = inject(EmployeeManagementService);
  private readonly projectsService = inject(ProjectManagementService);
  private readonly pageSize = 100;

  employees(): Observable<EmployeeRecord[]> {
    return this.collectPages(page => this.employeesService.list(page, this.pageSize));
  }

  projects(eligibleOnly = false): Observable<ProjectSummary[]> {
    return this.collectPages(page => this.projectsService.list(page, this.pageSize, '', '')).pipe(
      map(projects => eligibleOnly ? projects.filter(project => project.status === 'PLANNED' || project.status === 'ACTIVE') : projects),
    );
  }

  private collectPages<T>(fetch: (page: number) => Observable<SpringPage<T> | ProjectPage<T>>): Observable<T[]> {
    return fetch(0).pipe(
      expand(page => page.number + 1 < page.totalPages ? fetch(page.number + 1) : EMPTY),
      reduce((items, page) => items.concat(page.content), [] as T[]),
    );
  }
}
