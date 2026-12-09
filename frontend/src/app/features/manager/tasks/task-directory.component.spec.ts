import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TaskDirectoryComponent } from './task-directory.component';

describe('TaskDirectoryComponent', () => {
  let http: HttpTestingController;
  beforeEach(() => { TestBed.configureTestingModule({ imports: [TaskDirectoryComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] }); http = TestBed.inject(HttpTestingController); });
  afterEach(() => http.verify());
  const options = (): void => {
    http.expectOne('http://localhost:8080/api/manager/employees?page=0&size=100').flush({ content: [], number: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true });
    http.expectOne('http://localhost:8080/api/manager/projects?page=0&size=100').flush({ content: [{ id: 4, code: 'P-4', name: 'Platform', startDate: '2026-01-01', endDate: null, status: 'ACTIVE' }], number: 0, size: 100, totalElements: 1, totalPages: 1, first: true, last: true });
  };

  it('loads tasks with backend pagination and applies title/project/assignee/status/due filters', () => {
    const fixture = TestBed.createComponent(TaskDirectoryComponent); fixture.detectChanges();
    options();
    http.expectOne('http://localhost:8080/api/manager/tasks?page=0&size=20').flush({ content: [{ id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: null, assigneeEmployeeCode: null, assigneeName: null, title: 'Implement API', description: null, dueDate: '2026-06-20', status: 'TODO', progressPercent: 0 }], number: 0, size: 20, totalElements: 1, totalPages: 1, first: true, last: true });
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Implement API');
    fixture.componentInstance.form.patchValue({ projectId: 4, assigneeId: 7, status: 'IN_PROGRESS', title: ' api ', dueFrom: '2026-06-01', dueTo: '2026-06-30' });
    fixture.componentInstance.applyFilters();
    http.expectOne(request => request.url === 'http://localhost:8080/api/manager/tasks'
      && request.params.get('projectId') === '4' && request.params.get('assigneeId') === '7'
      && request.params.get('status') === 'IN_PROGRESS' && request.params.get('title') === 'api'
      && request.params.get('dueFrom') === '2026-06-01' && request.params.get('dueTo') === '2026-06-30')
      .flush({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true });
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('No matching tasks');
  });

  it('validates due date filter range and displays task API errors', () => {
    const fixture = TestBed.createComponent(TaskDirectoryComponent); fixture.detectChanges(); options();
    http.expectOne('http://localhost:8080/api/manager/tasks?page=0&size=20').flush({ message: 'Task service unavailable' }, { status: 500, statusText: 'Server Error' });
    fixture.componentInstance.form.patchValue({ dueFrom: '2026-06-30', dueTo: '2026-06-01' });
    fixture.componentInstance.applyFilters();
    expect(fixture.componentInstance.form.hasError('dateRange')).toBe(true);
    expect(fixture.componentInstance.errorMessage()).toContain('Task service unavailable');
  });
});
