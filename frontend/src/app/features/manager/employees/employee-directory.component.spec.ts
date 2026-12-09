import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { EmployeeDirectoryComponent } from './employee-directory.component';

describe('EmployeeDirectoryComponent', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [EmployeeDirectoryComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('loads a paginated directory, searches by q, and shows a useful empty state', () => {
    const fixture = TestBed.createComponent(EmployeeDirectoryComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.loading()).toBe(true);
    http.expectOne(request => request.url === 'http://localhost:8080/api/manager/employees' && request.params.get('page') === '0')
      .flush({ content: [{ id: 3, employeeCode: 'E-3', firstName: 'Avery', lastName: 'Lee', jobTitle: 'Engineer', department: 'Platform', hireDate: null, userId: 8, username: 'avery.lee', email: 'avery@example.com' }], number: 0, size: 20, totalElements: 1, totalPages: 1, first: true, last: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Avery Lee');
    fixture.componentInstance.searchControl.setValue('avery@example.com');
    fixture.componentInstance.search();
    http.expectOne(request => request.url === 'http://localhost:8080/api/manager/employees/search' && request.params.get('q') === 'avery@example.com')
      .flush({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No matching employees');
  });

  it('shows an API error state and allows retry', () => {
    const fixture = TestBed.createComponent(EmployeeDirectoryComponent);
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/employees?page=0&size=20')
      .flush({ message: 'Directory unavailable' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.componentInstance.errorMessage()).toContain('Directory unavailable');
    expect(fixture.nativeElement.textContent).toContain('Retry');
  });
});
