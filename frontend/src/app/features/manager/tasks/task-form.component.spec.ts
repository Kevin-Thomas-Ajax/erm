import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { TaskFormComponent } from './task-form.component';

describe('TaskFormComponent', () => {
  let http: HttpTestingController;
  const routeSnapshot = { data: { mode: 'create' }, paramMap: convertToParamMap({}) };
  beforeEach(() => {
    routeSnapshot.data.mode = 'create'; routeSnapshot.paramMap = convertToParamMap({});
    TestBed.configureTestingModule({ imports: [TaskFormComponent, MatSnackBarModule], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { snapshot: routeSnapshot } }] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  const projectPage = { content: [{ id: 4, code: 'P-4', name: 'Platform', startDate: '2026-05-01', endDate: '2026-06-30', status: 'ACTIVE' }], number: 0, size: 100, totalElements: 1, totalPages: 1, first: true, last: true };

  it('validates the title and due date against the selected project, then creates an optional-unassigned task', () => {
    const fixture = TestBed.createComponent(TaskFormComponent); fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/projects?page=0&size=100').flush(projectPage);
    const component = fixture.componentInstance;
    expect(component.form.invalid).toBe(true);
    component.form.patchValue({ projectId: 4, title: 'Release service', dueDate: '2026-07-01' }, { emitEvent: false });
    expect(component.form.hasError('dueOutsideProject')).toBe(true);
    component.form.patchValue({ dueDate: '2026-06-30' }, { emitEvent: false });
    expect(component.form.valid).toBe(true);
    component.save();
    const create = http.expectOne('http://localhost:8080/api/manager/tasks');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({ projectId: 4, assigneeId: null, title: 'Release service', description: null, dueDate: '2026-06-30' });
    create.flush({ id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: null, assigneeEmployeeCode: null, assigneeName: null, title: 'Release service', description: null, dueDate: '2026-06-30', status: 'TODO', progressPercent: 0 });
  });

  it('shows an allocation eligibility conflict returned while creating an assigned task', () => {
    const fixture = TestBed.createComponent(TaskFormComponent); fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/projects?page=0&size=100').flush(projectPage);
    const component = fixture.componentInstance;
    component.form.patchValue({ projectId: 4, title: 'Assigned work', dueDate: '2026-06-10', assigneeId: 7 }, { emitEvent: false });
    component.save();
    http.expectOne('http://localhost:8080/api/manager/tasks').flush({ message: 'Employee must have an active allocation to this project covering 2026-06-10' }, { status: 409, statusText: 'Conflict' });
    expect(component.errorMessage()).toContain('active allocation');
  });

  it('edits only the supported detail fields and leaves status/progress to the backend', () => {
    routeSnapshot.data.mode = 'edit'; routeSnapshot.paramMap = convertToParamMap({ id: '3' });
    const fixture = TestBed.createComponent(TaskFormComponent); fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/projects?page=0&size=100').flush(projectPage);
    http.expectOne('http://localhost:8080/api/manager/tasks/3').flush({ id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: 7, assigneeEmployeeCode: 'E-7', assigneeName: 'Avery Lee', title: 'Release service', description: 'Old details', dueDate: null, status: 'IN_PROGRESS', progressPercent: 35 });
    const component = fixture.componentInstance;
    component.form.patchValue({ title: 'Release service v2', description: 'Updated details', dueDate: '2026-06-20' });
    component.save();
    const update = http.expectOne('http://localhost:8080/api/manager/tasks/3');
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual({ projectId: 4, title: 'Release service v2', description: 'Updated details', dueDate: '2026-06-20' });
    expect(update.request.body.status).toBeUndefined();
    expect(update.request.body.progressPercent).toBeUndefined();
    update.flush({ id: 3, ...update.request.body, projectCode: 'P-4', projectName: 'Platform', assigneeId: 7, assigneeEmployeeCode: 'E-7', assigneeName: 'Avery Lee', status: 'IN_PROGRESS', progressPercent: 35 });
  });
});
