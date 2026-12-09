import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AllocationDirectoryComponent } from './allocation-directory.component';

const emptyPage = { content: [], number: 0, size: 100, totalElements: 0, totalPages: 1, first: true, last: true };

describe('AllocationDirectoryComponent', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AllocationDirectoryComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('loads paginated allocations and employee/project filters, then applies the date/status filters', () => {
    const fixture = TestBed.createComponent(AllocationDirectoryComponent);
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/employees?page=0&size=100').flush({ ...emptyPage, content: [{ id: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', jobTitle: null, department: null, hireDate: null, userId: 70, username: 'avery', email: 'avery@example.com' }], totalElements: 1 });
    http.expectOne('http://localhost:8080/api/manager/projects?page=0&size=100').flush({ ...emptyPage, content: [{ id: 4, code: 'P-4', name: 'Platform', startDate: '2026-01-01', endDate: null, status: 'ACTIVE' }], totalElements: 1 });
    http.expectOne('http://localhost:8080/api/manager/allocations?page=0&size=20').flush({ content: [{ id: 2, employeeId: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', projectId: 4, projectCode: 'P-4', projectName: 'Platform', projectStatus: 'ACTIVE', allocationPercentage: 40, startDate: '2026-04-01', endDate: null, status: 'ACTIVE' }], number: 0, size: 20, totalElements: 1, totalPages: 1, first: true, last: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Avery Lee');
    expect(fixture.nativeElement.textContent).toContain('Platform');
    fixture.componentInstance.form.patchValue({ employeeId: 7, projectId: 4, status: 'ACTIVE', fromDate: '2026-04-01', toDate: '2026-06-30' });
    fixture.componentInstance.applyFilters();
    http.expectOne(request => request.url === 'http://localhost:8080/api/manager/allocations'
      && request.params.get('employeeId') === '7' && request.params.get('projectId') === '4'
      && request.params.get('status') === 'ACTIVE' && request.params.get('fromDate') === '2026-04-01'
      && request.params.get('toDate') === '2026-06-30').flush({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No matching allocations');
  });

  it('rejects reversed filter dates and shows an API error state', () => {
    const fixture = TestBed.createComponent(AllocationDirectoryComponent);
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/employees?page=0&size=100').flush(emptyPage);
    http.expectOne('http://localhost:8080/api/manager/projects?page=0&size=100').flush(emptyPage);
    http.expectOne('http://localhost:8080/api/manager/allocations?page=0&size=20').flush({ message: 'Allocation list unavailable' }, { status: 500, statusText: 'Server Error' });
    fixture.componentInstance.form.patchValue({ fromDate: '2026-06-10', toDate: '2026-06-01' });
    fixture.componentInstance.applyFilters();
    expect(fixture.componentInstance.form.hasError('dateRange')).toBe(true);
    expect(fixture.componentInstance.errorMessage()).toContain('Allocation list unavailable');
  });
});
