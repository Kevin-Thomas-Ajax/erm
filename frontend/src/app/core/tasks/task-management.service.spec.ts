import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TaskManagementService } from './task-management.service';

describe('TaskManagementService', () => {
  let service: TaskManagementService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TaskManagementService); http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends manager pagination, project, assignee, status, title and due-date filters', () => {
    service.list(2, 10, { projectId: 4, assigneeId: 7, status: 'IN_PROGRESS', title: '  design  ', dueFrom: '2026-05-01', dueTo: '2026-05-31' }).subscribe();
    const request = http.expectOne(item => item.url === 'http://localhost:8080/api/manager/tasks'
      && item.params.get('page') === '2' && item.params.get('size') === '10'
      && item.params.get('projectId') === '4' && item.params.get('assigneeId') === '7'
      && item.params.get('status') === 'IN_PROGRESS' && item.params.get('title') === 'design'
      && item.params.get('dueFrom') === '2026-05-01' && item.params.get('dueTo') === '2026-05-31');
    expect(request.request.method).toBe('GET');
    request.flush({ content: [], number: 2, size: 10, totalElements: 0, totalPages: 0, first: false, last: true });
  });

  it('maps manager task create, detail, edit, assignment, completion and cancellation APIs', () => {
    const task = { id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: null, assigneeEmployeeCode: null, assigneeName: null, title: 'Implement API', description: null, dueDate: null, status: 'TODO', progressPercent: 0 };
    const createPayload = { projectId: 4, assigneeId: null, title: 'Implement API', description: null, dueDate: null };
    service.create(createPayload).subscribe();
    const create = http.expectOne('http://localhost:8080/api/manager/tasks');
    expect(create.request.method).toBe('POST'); expect(create.request.body).toEqual(createPayload); create.flush(task);
    service.getManagerTask(3).subscribe(); http.expectOne('http://localhost:8080/api/manager/tasks/3').flush(task);
    const updatePayload = { projectId: 4, title: 'Implement API v2', description: 'Details', dueDate: '2026-06-01' };
    service.update(3, updatePayload).subscribe();
    const update = http.expectOne('http://localhost:8080/api/manager/tasks/3');
    expect(update.request.method).toBe('PUT'); expect(update.request.body).toEqual(updatePayload); update.flush({ ...task, ...updatePayload });
    service.assign(3, { assigneeId: 7 }).subscribe();
    const assign = http.expectOne('http://localhost:8080/api/manager/tasks/3/assignment');
    expect(assign.request.method).toBe('POST'); expect(assign.request.body).toEqual({ assigneeId: 7 }); assign.flush({ ...task, assigneeId: 7 });
    service.complete(3).subscribe();
    const complete = http.expectOne('http://localhost:8080/api/manager/tasks/3/complete');
    expect(complete.request.method).toBe('POST'); expect(complete.request.body).toBeNull(); complete.flush({ ...task, status: 'COMPLETED', progressPercent: 100 });
    service.cancel(3).subscribe();
    const cancel = http.expectOne('http://localhost:8080/api/manager/tasks/3/cancel');
    expect(cancel.request.method).toBe('POST'); expect(cancel.request.body).toBeNull(); cancel.flush({ ...task, status: 'CANCELLED' });
  });

  it('uses only employee self-service task routes and supported filters', () => {
    service.listOwn(1, 10, 4, 'BLOCKED').subscribe();
    const list = http.expectOne(item => item.url === 'http://localhost:8080/api/employee/tasks'
      && item.params.get('page') === '1' && item.params.get('size') === '10'
      && item.params.get('projectId') === '4' && item.params.get('status') === 'BLOCKED');
    expect(list.request.params.has('assigneeId')).toBe(false);
    list.flush({ content: [], number: 1, size: 10, totalElements: 0, totalPages: 0, first: false, last: true });
    service.getOwnTask(9).subscribe(); http.expectOne('http://localhost:8080/api/employee/tasks/9').flush({ id: 9 });
    service.updateProgress(9, { progressPercent: 100, status: 'COMPLETED' }).subscribe();
    const progress = http.expectOne('http://localhost:8080/api/employee/tasks/9/progress');
    expect(progress.request.method).toBe('PUT'); expect(progress.request.body).toEqual({ progressPercent: 100, status: 'COMPLETED' }); progress.flush({ id: 9, status: 'COMPLETED', progressPercent: 100 });
  });
});
