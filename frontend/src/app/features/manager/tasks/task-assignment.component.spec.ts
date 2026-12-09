import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { TaskAssignmentComponent } from './task-assignment.component';

describe('TaskAssignmentComponent', () => {
  let http: HttpTestingController;
  beforeEach(() => { TestBed.configureTestingModule({ imports: [TaskAssignmentComponent, MatSnackBarModule], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '3' }) } } }] }); http = TestBed.inject(HttpTestingController); });
  afterEach(() => http.verify());

  it('loads employees eligible by allocation on the due date and displays assignment conflicts', () => {
    const fixture = TestBed.createComponent(TaskAssignmentComponent); fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/tasks/3').flush({ id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: null, assigneeEmployeeCode: null, assigneeName: null, title: 'Implement API', description: null, dueDate: '2026-06-20', status: 'TODO', progressPercent: 0 });
    const allocationQuery = http.expectOne(item => item.url === 'http://localhost:8080/api/manager/allocations'
      && item.params.get('projectId') === '4' && item.params.get('status') === 'ACTIVE'
      && item.params.get('fromDate') === '2026-06-20' && item.params.get('toDate') === '2026-06-20');
    allocationQuery.flush({ content: [{ id: 1, employeeId: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', projectId: 4, projectCode: 'P-4', projectName: 'Platform', projectStatus: 'ACTIVE', allocationPercentage: 40, startDate: '2026-06-01', endDate: null, status: 'ACTIVE' }], number: 0, size: 100, totalElements: 1, totalPages: 1, first: true, last: true });
    expect(fixture.componentInstance.employees().map(employee => employee.id)).toEqual([7]);
    fixture.componentInstance.form.controls.assigneeId.setValue(7);
    fixture.componentInstance.save();
    http.expectOne('http://localhost:8080/api/manager/tasks/3/assignment').flush({ message: 'Employee must have an active allocation to this project covering 2026-06-20' }, { status: 409, statusText: 'Conflict' });
    expect(fixture.componentInstance.saveError()).toContain('active allocation');
    expect(fixture.componentInstance.task()?.title).toBe('Implement API');
  });
});
