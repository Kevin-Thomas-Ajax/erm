import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { LoginComponent } from './login.component';

describe('LoginComponent form', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  it('requires a valid ASCII username and non-empty password', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;
    expect(component.form.invalid).toBe(true);
    component.form.setValue({ username: 'valid.user+1', password: 'secret' });
    expect(component.form.valid).toBe(true);
    component.form.controls.username.setValue('üser');
    expect(component.form.controls.username.invalid).toBe(true);
    component.form.controls.username.setValue('ab');
    expect(component.form.controls.username.invalid).toBe(true);
    component.form.setValue({ username: 'valid.user', password: '' });
    expect(component.form.invalid).toBe(true);
  });
});
