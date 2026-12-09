import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TimesheetManagementService } from './timesheet-management.service';
import { TimesheetRecord } from './timesheet.models';

describe('TimesheetManagementService', () => {
  let service: TimesheetManagementService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TimesheetManagementService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('lists only the authenticated employee timesheets with supported filters and pagination', () => {
    service.listOwn(1, 10, 4, 9, '2026-12-01', '2026-12-07').subscribe();
    const req = http.expectOne(request => request.url === 'http://localhost:8080/api/employee/timesheets'
      && request.params.get('page') === '1' && request.params.get('size') === '10'
      && request.params.get('projectId') === '4' && request.params.get('taskId') === '9'
      && request.params.get('fromDate') === '2026-12-01' && request.params.get('toDate') === '2026-12-07');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.has('employeeId')).toBe(false);
    req.flush({ content: [], number: 1, size: 10, totalElements: 0, totalPages: 0, first: false, last: true });
  });

  it('requests daily and weekly summary totals for the selected range', () => {
    service.ownSummary('2026-12-07', '2026-12-13').subscribe();
    const req = http.expectOne('http://localhost:8080/api/employee/timesheets/summary?fromDate=2026-12-07&toDate=2026-12-13');
    expect(req.request.method).toBe('GET');
    req.flush({ fromDate: '2026-12-07', toDate: '2026-12-13', totalHours: 8, dailyTotals: [{ workDate: '2026-12-08', totalHours: 8 }], weeklyTotals: [{ weekStart: '2026-12-07', weekEnd: '2026-12-13', totalHours: 8 }] });
  });

  it('creates or upserts an entry and preserves the backend 201 versus 200 response', () => {
    const entry: TimesheetRecord = { id: 5, employeeId: 2, employeeCode: 'E-2', employeeName: 'Rae Lin', taskId: 9, taskTitle: 'Design API', projectId: 4, projectCode: 'P-4', projectName: 'Platform', workDate: '2026-12-08', workingHours: 7.5, notes: null, status: 'APPROVED', submittedAt: '2026-12-08T08:00:00Z' };
    const body = { taskId: 9, workDate: '2026-12-08', workingHours: 7.5, notes: null };
    service.submit(body).subscribe(response => expect(response.status).toBe(201));
    const create = http.expectOne('http://localhost:8080/api/employee/timesheets');
    expect(create.request.method).toBe('POST'); expect(create.request.body).toEqual(body); create.flush(entry, { status: 201, statusText: 'Created' });
    service.submit(body).subscribe(response => expect(response.status).toBe(200));
    http.expectOne('http://localhost:8080/api/employee/timesheets').flush(entry, { status: 200, statusText: 'OK' });
  });

  it('limits update payload to hours and notes and scopes detail to employee self-service', () => {
    service.getOwn(5).subscribe();
    const detail = http.expectOne('http://localhost:8080/api/employee/timesheets/5');
    expect(detail.request.method).toBe('GET'); detail.flush({ id: 5 });
    const body = { workingHours: 6.5, notes: 'Updated' };
    service.updateOwn(5, body).subscribe();
    const update = http.expectOne('http://localhost:8080/api/employee/timesheets/5');
    expect(update.request.method).toBe('PUT'); expect(update.request.body).toEqual(body);
    expect(update.request.body.employeeId).toBeUndefined(); expect(update.request.body.status).toBeUndefined();
    update.flush({ id: 5 });
  });

  it('supports manager filtering, employee history and project/task actual hour totals', () => {
    service.listManager(0, 20, { employeeId: 2, projectId: 4, taskId: 9, fromDate: '2026-12-01', toDate: '2026-12-08' }).subscribe();
    const list = http.expectOne(request => request.url === 'http://localhost:8080/api/manager/timesheets'
      && request.params.get('employeeId') === '2' && request.params.get('projectId') === '4'
      && request.params.get('taskId') === '9' && request.params.get('fromDate') === '2026-12-01'
      && request.params.get('toDate') === '2026-12-08');
    expect(list.request.method).toBe('GET'); list.flush({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true });
    service.employeeHistory(2, 1, 10, '2026-12-01', '2026-12-08').subscribe();
    const history = http.expectOne('http://localhost:8080/api/manager/employees/2/timesheets?page=1&size=10&fromDate=2026-12-01&toDate=2026-12-08');
    expect(history.request.method).toBe('GET'); history.flush({ content: [], number: 1, size: 10, totalElements: 0, totalPages: 0, first: false, last: true });
    service.projectHours(4, '2026-12-01', '2026-12-08').subscribe();
    const project = http.expectOne('http://localhost:8080/api/manager/timesheets/projects/4/hours?fromDate=2026-12-01&toDate=2026-12-08');
    project.flush({ scope: 'PROJECT', scopeId: 4, totalHours: 12.5, entryCount: 2 });
    service.taskHours(9, '', '').subscribe();
    const task = http.expectOne('http://localhost:8080/api/manager/timesheets/tasks/9/hours');
    task.flush({ scope: 'TASK', scopeId: 9, totalHours: 8, entryCount: 1 });
  });
});
