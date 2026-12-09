import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TaskOptionsService } from './task-options.service';

describe('TaskOptionsService', () => {
  let service: TaskOptionsService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TaskOptionsService); http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('derives eligible task assignees from active allocations covering the exact task date', () => {
    let eligible = [] as { id: number; employeeCode: string; firstName: string; lastName: string }[];
    service.eligibleAssignees(4, '2026-06-15').subscribe(items => eligible = items);
    const request = http.expectOne(item => item.url === 'http://localhost:8080/api/manager/allocations'
      && item.params.get('projectId') === '4' && item.params.get('status') === 'ACTIVE'
      && item.params.get('fromDate') === '2026-06-15' && item.params.get('toDate') === '2026-06-15'
      && item.params.get('page') === '0' && item.params.get('size') === '100');
    request.flush({ content: [
      { id: 10, employeeId: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', projectId: 4, projectCode: 'P-4', projectName: 'Platform', projectStatus: 'ACTIVE', allocationPercentage: 50, startDate: '2026-05-01', endDate: '2026-06-30', status: 'ACTIVE' },
      { id: 11, employeeId: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', projectId: 4, projectCode: 'P-4', projectName: 'Platform', projectStatus: 'ACTIVE', allocationPercentage: 20, startDate: '2026-06-01', endDate: null, status: 'ACTIVE' },
      { id: 12, employeeId: 9, employeeCode: 'E-9', firstName: 'Jordan', lastName: 'Kim', projectId: 4, projectCode: 'P-4', projectName: 'Platform', projectStatus: 'ACTIVE', allocationPercentage: 100, startDate: '2026-06-15', endDate: null, status: 'ACTIVE' },
    ], number: 0, size: 100, totalElements: 3, totalPages: 1, first: true, last: true });
    expect(eligible).toEqual([
      { id: 9, employeeCode: 'E-9', firstName: 'Jordan', lastName: 'Kim' },
      { id: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee' },
    ]);
  });
});
