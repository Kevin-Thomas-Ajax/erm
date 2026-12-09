import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { EmployeeFormComponent } from './employee-form.component';

describe('EmployeeFormComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [EmployeeFormComponent, MatSnackBarModule],
    providers: [provideRouter([]), provideHttpClient(), { provide: ActivatedRoute, useValue: { snapshot: { data: { mode: 'create' }, paramMap: convertToParamMap({}) } } }],
  }));

  it('validates the account credentials and required employee fields against the create DTO', () => {
    const component = TestBed.createComponent(EmployeeFormComponent).componentInstance;
    expect(component.isCreate).toBe(true);
    expect(component.form.invalid).toBe(true);
    component.form.setValue({ username: 'alex.lee', email: 'alex@example.com', password: 'long-password-123', employeeCode: 'E-18', firstName: 'Alex', lastName: 'Lee', jobTitle: '', department: '', hireDate: '' });
    expect(component.form.valid).toBe(true);
    component.form.controls.email.setValue('alex+tag@example.com');
    expect(component.form.controls.email.valid).toBe(true);
    component.form.controls.email.setValue('alex name@example.com');
    expect(component.form.controls.email.invalid).toBe(true);
    component.form.controls.username.setValue('alex lee');
    expect(component.form.controls.username.invalid).toBe(true);
    component.form.controls.password.setValue('short');
    expect(component.form.controls.password.invalid).toBe(true);
  });
});
