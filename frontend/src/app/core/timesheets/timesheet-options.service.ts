import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import { AllocationOptionsService } from '../allocations/allocation-options.service';
import { EmployeeRecord } from '../employee/employee-management.models';
import { ProjectSummary } from '../projects/project.models';
import { TaskManagementService } from '../tasks/task-management.service';
import { TaskPage, TaskRecord } from '../tasks/task.models';

@Injectable({ providedIn: 'root' })
export class TimesheetOptionsService {
  private readonly taskService = inject(TaskManagementService);
  private readonly allocationOptions = inject(AllocationOptionsService);
  private readonly pageSize = 100;

  employees(): Observable<EmployeeRecord[]> { return this.allocationOptions.employees(); }
  projects(): Observable<ProjectSummary[]> { return this.allocationOptions.projects(); }

  ownTasks(): Observable<TaskRecord[]> {
    return this.collectTasks(page => this.taskService.listOwn(page, this.pageSize, null, '')).pipe(
      map(tasks => tasks.filter(task => task.status !== 'CANCELLED')),
    );
  }
  managerTasks(): Observable<TaskRecord[]> {
    return this.collectTasks(page => this.taskService.list(page, this.pageSize, { projectId: null, assigneeId: null, status: '', title: '', dueFrom: '', dueTo: '' }));
  }

  private collectTasks(fetch: (page: number) => Observable<TaskPage>): Observable<TaskRecord[]> {
    return fetch(0).pipe(
      expand(page => page.number + 1 < page.totalPages ? fetch(page.number + 1) : EMPTY),
      reduce((tasks, page) => tasks.concat(page.content), [] as TaskRecord[]),
    );
  }
}
