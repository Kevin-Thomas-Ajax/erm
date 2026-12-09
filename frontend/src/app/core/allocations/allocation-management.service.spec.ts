import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AllocationManagementService } from './allocation-management.service';

describe('AllocationManagementService', () => {
  let service: AllocationManagementService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AllocationManagementService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends manager directory pagination and all supported filters', () => {
    service.list(3, 10, { employeeId: 7, projectId: 4, status: 'ACTIVE', fromDate: '2026-04-01', toDate: '2026-06-30' }).subscribe();
    const request = http.expectOne(item => item.url === 'http://localhost:8080/api/manager/allocations'
      && item.params.get('page') === '3' && item.params.get('size') === '10'
      && item.params.get('employeeId') === '7' && item.params.get('projectId') === '4'
      && item.params.get('status') === 'ACTIVE' && item.params.get('fromDate') === '2026-04-01'
      && item.params.get('toDate') === '2026-06-30');
    expect(request.request.method).toBe('GET');
    request.flush({ content: [], number: 3, size: 10, totalElements: 0, totalPages: 0, first: false, last: true });
  });

  it('maps details, create, update, end and cancel to the existing manager APIs', () => {
    const response = { id: 2, employeeId: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', projectId: 4, projectCode: 'P-4', projectName: 'Platform', projectStatus: 'ACTIVE', allocationPercentage: 40, startDate: '2026-04-01', endDate: null, status: 'ACTIVE' };
    service.getById(2).subscribe();
    http.expectOne('http://localhost:8080/api/manager/allocations/2').flush(response);
    const body = { employeeId: 7, projectId: 4, allocationPercentage: 40, startDate: '2026-04-01', endDate: null };
    service.create(body).subscribe();
    const create = http.expectOne('http://localhost:8080/api/manager/allocations');
    expect(create.request.method).toBe('POST'); expect(create.request.body).toEqual(body); create.flush(response);
    service.update(2, body).subscribe();
    const update = http.expectOne('http://localhost:8080/api/manager/allocations/2');
    expect(update.request.method).toBe('PUT'); expect(update.request.body).toEqual(body); update.flush(response);
    service.end(2, { endDate: '2026-05-01' }).subscribe();
    const end = http.expectOne('http://localhost:8080/api/manager/allocations/2/end');
    expect(end.request.method).toBe('POST'); expect(end.request.body).toEqual({ endDate: '2026-05-01' }); end.flush({ ...response, status: 'COMPLETED', endDate: '2026-05-01' });
    service.cancel(2).subscribe();
    const cancel = http.expectOne('http://localhost:8080/api/manager/allocations/2/cancel');
    expect(cancel.request.method).toBe('POST'); cancel.flush({ ...response, status: 'CANCELLED' });
  });

  it('retrieves own employee allocations without accepting an employee identifier', () => {
    service.own(1, 10).subscribe();
    const request = http.expectOne(item => item.url === 'http://localhost:8080/api/employee/allocations'
      && item.params.get('page') === '1' && item.params.get('size') === '10');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.has('employeeId')).toBe(false);
    request.flush({ content: [], number: 1, size: 10, totalElements: 0, totalPages: 0, first: false, last: true });
  });
});
