import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { ProjectFormComponent } from './project-form.component';

describe('ProjectFormComponent', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProjectFormComponent, MatSnackBarModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { snapshot: { data: { mode: 'create' }, paramMap: convertToParamMap({}) } } }],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('validates required fields and date ordering using the project DTO rules', () => {
    const component = TestBed.createComponent(ProjectFormComponent).componentInstance;
    expect(component.form.invalid).toBe(true);
    component.form.patchValue({ code: 'P-1', name: 'Platform', startDate: '2026-05-10', endDate: '2026-05-09' });
    expect(component.form.hasError('dateRange')).toBe(true);
    component.form.controls.endDate.setValue('2026-05-10');
    expect(component.form.valid).toBe(true);
  });

  it('creates using the create DTO and leaves PLANNED status to the server', () => {
    const component = TestBed.createComponent(ProjectFormComponent).componentInstance;
    component.form.patchValue({ code: ' P-1 ', name: ' Platform ', description: ' Overview ', startDate: '2026-05-10', endDate: '' });
    component.save();
    const request = http.expectOne('http://localhost:8080/api/manager/projects');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ code: 'P-1', name: 'Platform', description: 'Overview', startDate: '2026-05-10', endDate: null });
    expect(request.request.body.status).toBeUndefined();
    request.flush({ id: 12, code: 'P-1', name: 'Platform', description: 'Overview', startDate: '2026-05-10', endDate: null, status: 'PLANNED', requirements: [] });
  });
});
