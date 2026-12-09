import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TimesheetOptionsService } from './timesheet-options.service';

describe('TimesheetOptionsService', () => {
  let service: TimesheetOptionsService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TimesheetOptionsService); http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('loads employee task options from the identity-scoped API and excludes cancelled tasks while retaining completed tasks', () => {
    let taskIds: number[] = [];
    service.ownTasks().subscribe(tasks => taskIds = tasks.map(task => task.id));
    const request = http.expectOne('http://localhost:8080/api/employee/tasks?page=0&size=100');
    expect(request.request.params.has('assigneeId')).toBe(false);
    request.flush({ content: [
      { id: 1, projectId: 3, projectCode: 'P-3', projectName: 'Alpha', assigneeId: 8, assigneeEmployeeCode: 'E-8', assigneeName: 'Sam', title: 'Open task', description: null, dueDate: null, status: 'IN_PROGRESS', progressPercent: 20 },
      { id: 2, projectId: 3, projectCode: 'P-3', projectName: 'Alpha', assigneeId: 8, assigneeEmployeeCode: 'E-8', assigneeName: 'Sam', title: 'Historical task', description: null, dueDate: null, status: 'COMPLETED', progressPercent: 100 },
      { id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Beta', assigneeId: 8, assigneeEmployeeCode: 'E-8', assigneeName: 'Sam', title: 'Cancelled task', description: null, dueDate: null, status: 'CANCELLED', progressPercent: 0 },
    ], number: 0, size: 100, totalElements: 3, totalPages: 1, first: true, last: true });
    expect(taskIds).toEqual([1, 2]);
  });

  it('loads manager task choices only through the manager task directory', () => {
    service.managerTasks().subscribe();
    const request = http.expectOne('http://localhost:8080/api/manager/tasks?page=0&size=100');
    expect(request.request.method).toBe('GET');
    request.flush({ content: [], number: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true });
  });
});
