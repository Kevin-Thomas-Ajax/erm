import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import { AllocationFilters, AllocationRecord, AllocationPage } from '../allocations/allocation.models';
import { AllocationManagementService } from '../allocations/allocation-management.service';
import { AllocationOptionsService } from '../allocations/allocation-options.service';
import { EmployeeRecord } from '../employee/employee-management.models';
import { ProjectSummary } from '../projects/project.models';
import { EligibleAssignee } from './task.models';

@Injectable({ providedIn: 'root' })
export class TaskOptionsService {
  private readonly allocationService = inject(AllocationManagementService);
  private readonly allocationOptions = inject(AllocationOptionsService);

  employees(): Observable<EmployeeRecord[]> { return this.allocationOptions.employees(); }
  projects(): Observable<ProjectSummary[]> { return this.allocationOptions.projects(); }

  eligibleAssignees(projectId: number, taskDate: string): Observable<EligibleAssignee[]> {
    const filters: AllocationFilters = { employeeId: null, projectId, status: 'ACTIVE', fromDate: taskDate, toDate: taskDate };
    return this.allocationService.list(0, 100, filters).pipe(
      expand(page => page.number + 1 < page.totalPages ? this.allocationService.list(page.number + 1, 100, filters) : EMPTY),
      reduce((allocations, page) => allocations.concat(page.content), [] as AllocationRecord[]),
      map(allocations => {
        const eligible = new Map<number, EligibleAssignee>();
        for (const allocation of allocations) eligible.set(allocation.employeeId, {
          id: allocation.employeeId, employeeCode: allocation.employeeCode,
          firstName: allocation.firstName, lastName: allocation.lastName,
        });
        return [...eligible.values()].sort((left, right) => `${left.lastName} ${left.firstName}`.localeCompare(`${right.lastName} ${right.firstName}`));
      }),
    );
  }
}
