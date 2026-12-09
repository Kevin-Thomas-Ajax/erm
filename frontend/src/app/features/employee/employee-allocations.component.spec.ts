import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EmployeeAllocationsComponent } from './employee-allocations.component';

describe('EmployeeAllocationsComponent', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [EmployeeAllocationsComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('loads the authenticated employee endpoint without accepting a user or employee ID', () => {
    const fixture = TestBed.createComponent(EmployeeAllocationsComponent);
    fixture.detectChanges();
    const request = http.expectOne(item => item.url === 'http://localhost:8080/api/employee/allocations'
      && item.params.get('page') === '0' && item.params.get('size') === '20');
    expect(request.request.params.has('employeeId')).toBe(false);
    request.flush({ content: [{ id: 8, employeeId: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', projectId: 4, projectCode: 'P-4', projectName: 'Platform', projectStatus: 'ACTIVE', allocationPercentage: 40, startDate: '2026-04-01', endDate: null, status: 'ACTIVE' }], number: 0, size: 20, totalElements: 1, totalPages: 1, first: true, last: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Platform');
    expect(fixture.nativeElement.textContent).toContain('40%');
    expect(fixture.nativeElement.textContent).toContain('Active');
  });

  it('shows a useful empty state', () => {
    const fixture = TestBed.createComponent(EmployeeAllocationsComponent);
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/employee/allocations?page=0&size=20').flush({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No allocations found');
  });
});
