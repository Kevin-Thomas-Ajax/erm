import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { AllocationFormComponent } from './allocation-form.component';

describe('AllocationFormComponent', () => {
  let http: HttpTestingController;
  const routeSnapshot = { data: { mode: 'create' }, paramMap: convertToParamMap({}) };
  beforeEach(() => {
    routeSnapshot.data.mode = 'create';
    routeSnapshot.paramMap = convertToParamMap({});
    TestBed.configureTestingModule({
      imports: [AllocationFormComponent, MatSnackBarModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { snapshot: routeSnapshot } }],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  function initialize(): AllocationFormComponent {
    const fixture = TestBed.createComponent(AllocationFormComponent);
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/employees?page=0&size=100').flush({ content: [{ id: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', jobTitle: null, department: null, hireDate: null, userId: 70, username: 'avery', email: 'avery@example.com' }], number: 0, size: 100, totalElements: 1, totalPages: 1, first: true, last: true });
    http.expectOne('http://localhost:8080/api/manager/projects?page=0&size=100').flush({ content: [
      { id: 4, code: 'P-4', name: 'Platform', startDate: '2026-01-01', endDate: null, status: 'ACTIVE' },
      { id: 5, code: 'P-5', name: 'Complete', startDate: '2025-01-01', endDate: null, status: 'COMPLETED' },
    ], number: 0, size: 100, totalElements: 2, totalPages: 1, first: true, last: true });
    return fixture.componentInstance;
  }

  it('validates positive percentages to two decimal places and inclusive date ordering', () => {
    const component = initialize();
    expect(component.projects().map(project => project.id)).toEqual([4]);
    component.form.patchValue({ employeeId: 7, projectId: 4, allocationPercentage: 0, startDate: '2026-05-10', endDate: '2026-05-09' });
    expect(component.form.invalid).toBe(true);
    component.form.patchValue({ allocationPercentage: 100.001, endDate: '2026-05-10' });
    expect(component.form.controls.allocationPercentage.invalid).toBe(true);
    component.form.controls.allocationPercentage.setValue(40.25);
    expect(component.form.valid).toBe(true);
  });

  it('submits the allocation DTO and surfaces backend capacity conflicts', () => {
    const component = initialize();
    component.form.patchValue({ employeeId: 7, projectId: 4, allocationPercentage: 40, startDate: '2026-05-10', endDate: '' });
    component.save();
    const request = http.expectOne('http://localhost:8080/api/manager/allocations');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ employeeId: 7, projectId: 4, allocationPercentage: 40, startDate: '2026-05-10', endDate: null });
    request.flush({ message: 'Employee would exceed 100% active allocation on 2026-05-10' }, { status: 409, statusText: 'Conflict' });
    expect(component.errorMessage()).toContain('Employee would exceed 100% active allocation on 2026-05-10');
  });

  it('keeps historical allocations read-only', () => {
    routeSnapshot.data.mode = 'edit';
    routeSnapshot.paramMap = convertToParamMap({ id: '2' });
    const fixture = TestBed.createComponent(AllocationFormComponent);
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/allocations/2').flush({ id: 2, employeeId: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', projectId: 4, projectCode: 'P-4', projectName: 'Platform', projectStatus: 'ACTIVE', allocationPercentage: 40, startDate: '2026-04-01', endDate: '2026-05-01', status: 'COMPLETED' });
    http.expectOne('http://localhost:8080/api/manager/employees?page=0&size=100').flush({ content: [], number: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true });
    http.expectOne('http://localhost:8080/api/manager/projects?page=0&size=100').flush({ content: [], number: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true });
    expect(fixture.componentInstance.editable()).toBe(false);
    expect(fixture.componentInstance.errorMessage()).toContain('Only active allocations can be edited');
    expect(fixture.nativeElement.textContent).not.toContain('Save changes');
  });
});
