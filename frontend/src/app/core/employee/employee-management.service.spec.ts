import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EmployeeManagementService } from './employee-management.service';
import { EmployeeCreateRequest, EmployeeRecord } from './employee-management.models';

describe('EmployeeManagementService', () => {
  let service: EmployeeManagementService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(EmployeeManagementService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('requests the paginated manager directory', () => {
    service.list(2, 10).subscribe();
    const request = http.expectOne(item => item.url === 'http://localhost:8080/api/manager/employees');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('size')).toBe('10');
    request.flush({ content: [], number: 2, size: 10, totalElements: 0, totalPages: 0, first: false, last: true });
  });

  it('searches through the existing q parameter and creates through manager employee registration', () => {
    service.list(0, 20, '  Avery  ').subscribe();
    const search = http.expectOne(item => item.url === 'http://localhost:8080/api/manager/employees/search');
    expect(search.request.params.get('q')).toBe('Avery');
    search.flush({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true });

    const payload: EmployeeCreateRequest = { username: 'avery.lee', email: 'avery@example.com', password: 'long-test-password', employeeCode: 'E-9', firstName: 'Avery', lastName: 'Lee', jobTitle: null, department: null, hireDate: null };
    const created: EmployeeRecord = { id: 9, employeeCode: payload.employeeCode, firstName: payload.firstName,
      lastName: payload.lastName, jobTitle: payload.jobTitle, department: payload.department, hireDate: payload.hireDate,
      userId: 90, username: payload.username, email: payload.email };
    service.create(payload).subscribe();
    const create = http.expectOne('http://localhost:8080/api/manager/employees');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(payload);
    create.flush(created);
  });

  it('retrieves and updates only employee fields supported by the profile API', () => {
    service.getById(9).subscribe();
    const get = http.expectOne('http://localhost:8080/api/manager/employees/9');
    expect(get.request.method).toBe('GET');
    get.flush({ id: 9, employeeCode: 'E-9', firstName: 'Avery', lastName: 'Lee', jobTitle: null, department: null, hireDate: null, userId: 90, username: 'avery.lee', email: 'avery@example.com' });
    service.update(9, { employeeCode: 'E-9', firstName: 'Avery', lastName: 'Lee', jobTitle: 'Lead', department: 'Platform', hireDate: null }).subscribe();
    const update = http.expectOne('http://localhost:8080/api/manager/employees/9');
    expect(update.request.method).toBe('PUT');
    expect(update.request.body.email).toBeUndefined();
    expect(update.request.body.password).toBeUndefined();
    update.flush({ id: 9, employeeCode: 'E-9', firstName: 'Avery', lastName: 'Lee', jobTitle: 'Lead', department: 'Platform', hireDate: null, userId: 90, username: 'avery.lee', email: 'avery@example.com' });
  });
});
