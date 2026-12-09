import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { TimesheetFormComponent } from './timesheet-form.component';

describe('TimesheetFormComponent', () => {
  let http: HttpTestingController;
  const routeSnapshot = { data: { mode: 'create' }, paramMap: convertToParamMap({}) };
  beforeEach(() => {
    routeSnapshot.data.mode = 'create'; routeSnapshot.paramMap = convertToParamMap({});
    TestBed.configureTestingModule({ imports: [TimesheetFormComponent, MatSnackBarModule], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { snapshot: routeSnapshot } }] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  function initialize(): TimesheetFormComponent {
    const fixture = TestBed.createComponent(TimesheetFormComponent);
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/employee/tasks?page=0&size=100').flush({ content: [
      { id: 9, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: 2, assigneeEmployeeCode: 'E-2', assigneeName: 'Rae Lin', title: 'Implement API', description: null, dueDate: null, status: 'IN_PROGRESS', progressPercent: 40 },
    ], number: 0, size: 100, totalElements: 1, totalPages: 1, first: true, last: true });
    return fixture.componentInstance;
  }

  it('validates positive hours, two decimal places, future dates, and the 24-hour daily limit', () => {
    const component = initialize();
    component.form.patchValue({ taskId: 9, workDate: component.today, workingHours: 0 });
    expect(component.form.controls.workingHours.invalid).toBe(true);
    component.form.controls.workingHours.setValue(1.234);
    expect(component.form.controls.workingHours.invalid).toBe(true);
    component.form.controls.workingHours.setValue(1.25);
    expect(component.form.controls.workingHours.valid).toBe(true);
    component.form.controls.workDate.setValue('9999-12-31');
    expect(component.form.hasError('futureDate')).toBe(true);
    component.form.controls.workDate.setValue(component.today);
    component.dailyHours.set(23.5);
    component.form.controls.workingHours.setValue(0.51);
    expect(component.form.hasError('dailyLimit')).toBe(true);
  });
});
