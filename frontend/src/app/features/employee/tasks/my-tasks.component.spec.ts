import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MyTasksComponent } from './my-tasks.component';

describe('MyTasksComponent', () => {
  let http: HttpTestingController;
  beforeEach(() => { TestBed.configureTestingModule({ imports: [MyTasksComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] }); http = TestBed.inject(HttpTestingController); });
  afterEach(() => http.verify());

  it('loads identity-derived tasks and filters only by supported project and status parameters', () => {
    const fixture = TestBed.createComponent(MyTasksComponent); fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/projects?page=0&size=100').flush({ content: [{ id: 4, code: 'P-4', name: 'Platform', startDate: '2026-01-01', endDate: null, status: 'ACTIVE' }], number: 0, size: 100, totalElements: 1, totalPages: 1, first: true, last: true });
    http.expectOne('http://localhost:8080/api/employee/tasks?page=0&size=20').flush({ content: [{ id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: 7, assigneeEmployeeCode: 'E-7', assigneeName: 'Avery Lee', title: 'Implement API', description: null, dueDate: '2026-06-20', status: 'IN_PROGRESS', progressPercent: 45 }], number: 0, size: 20, totalElements: 1, totalPages: 1, first: true, last: true });
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Implement API');
    fixture.componentInstance.form.patchValue({ projectId: 4, status: 'BLOCKED' }); fixture.componentInstance.applyFilters();
    const request = http.expectOne(item => item.url === 'http://localhost:8080/api/employee/tasks' && item.params.get('projectId') === '4' && item.params.get('status') === 'BLOCKED');
    expect(request.request.params.has('assigneeId')).toBe(false);
    request.flush({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true });
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('No tasks found');
  });

  it('shows API failures in its own-task list', () => {
    const fixture = TestBed.createComponent(MyTasksComponent); fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/projects?page=0&size=100').flush({ content: [], number: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true });
    http.expectOne('http://localhost:8080/api/employee/tasks?page=0&size=20').flush({ message: 'Tasks unavailable' }, { status: 500, statusText: 'Server Error' });
    expect(fixture.componentInstance.errorMessage()).toContain('Tasks unavailable');
  });
});
