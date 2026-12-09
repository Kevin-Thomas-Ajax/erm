import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MyTaskDetailsComponent } from './my-task-details.component';

describe('MyTaskDetailsComponent', () => {
  let http: HttpTestingController;
  beforeEach(() => { TestBed.configureTestingModule({ imports: [MyTaskDetailsComponent, MatSnackBarModule], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '3' }) } } }] }); http = TestBed.inject(HttpTestingController); });
  afterEach(() => http.verify());

  it('allows a TODO task to move only to IN_PROGRESS', () => {
    const fixture = TestBed.createComponent(MyTaskDetailsComponent); fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/employee/tasks/3').flush({ id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: 7, assigneeEmployeeCode: 'E-7', assigneeName: 'Avery Lee', title: 'Implement API', description: 'Task details', dueDate: null, status: 'TODO', progressPercent: 0 });
    const component = fixture.componentInstance;
    expect(component.allowedStatuses()).toEqual(['IN_PROGRESS']);
    component.form.patchValue({ status: 'CANCELLED', progressPercent: 20 });
    expect(component.form.hasError('invalidTransition')).toBe(true);
    component.form.patchValue({ status: 'COMPLETED', progressPercent: 99 });
    expect(component.form.hasError('invalidTransition')).toBe(true); // TODO cannot skip directly to completion.
    component.form.patchValue({ status: 'IN_PROGRESS', progressPercent: 60 });
    expect(component.form.valid).toBe(true);
    component.save();
    const request = http.expectOne('http://localhost:8080/api/employee/tasks/3/progress');
    expect(request.request.body).toEqual({ progressPercent: 60, status: 'IN_PROGRESS' });
    request.flush({ id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: 7, assigneeEmployeeCode: 'E-7', assigneeName: 'Avery Lee', title: 'Implement API', description: 'Task details', dueDate: null, status: 'IN_PROGRESS', progressPercent: 60 });
    http.expectOne('http://localhost:8080/api/employee/tasks/3').flush({ id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: 7, assigneeEmployeeCode: 'E-7', assigneeName: 'Avery Lee', title: 'Implement API', description: 'Task details', dueDate: null, status: 'IN_PROGRESS', progressPercent: 60 });
  });

  it('requires 100 percent to complete an IN_PROGRESS task', () => {
    const fixture = TestBed.createComponent(MyTaskDetailsComponent); fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/employee/tasks/3').flush({ id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: 7, assigneeEmployeeCode: 'E-7', assigneeName: 'Avery Lee', title: 'Implement API', description: 'Task details', dueDate: null, status: 'IN_PROGRESS', progressPercent: 60 });
    const component = fixture.componentInstance;
    component.form.patchValue({ status: 'COMPLETED', progressPercent: 99 });
    expect(component.form.hasError('completionProgress')).toBe(true);
    component.form.controls.progressPercent.setValue(100);
    expect(component.form.valid).toBe(true);
    component.save();
    const request = http.expectOne('http://localhost:8080/api/employee/tasks/3/progress');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ progressPercent: 100, status: 'COMPLETED' });
    request.flush({ id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: 7, assigneeEmployeeCode: 'E-7', assigneeName: 'Avery Lee', title: 'Implement API', description: 'Task details', dueDate: null, status: 'COMPLETED', progressPercent: 100 });
    http.expectOne('http://localhost:8080/api/employee/tasks/3').flush({ id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: 7, assigneeEmployeeCode: 'E-7', assigneeName: 'Avery Lee', title: 'Implement API', description: 'Task details', dueDate: null, status: 'COMPLETED', progressPercent: 100 });
  });

  it('shows a 404 style error when a task is not assigned to the authenticated employee', () => {
    const fixture = TestBed.createComponent(MyTaskDetailsComponent); fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/employee/tasks/3').flush({ message: 'Assigned task 3 was not found' }, { status: 404, statusText: 'Not Found' });
    expect(fixture.componentInstance.errorMessage()).toContain('Assigned task 3 was not found');
    expect(fixture.componentInstance.task()).toBeNull();
  });
});
