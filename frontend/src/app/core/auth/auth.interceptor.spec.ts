import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    auth = TestBed.inject(AuthService);
    sessionStorage.setItem('erm.accessToken', 'session-token');
  });
  afterEach(() => http.verify());

  it('attaches the Bearer token to API requests', () => {
    client.get('http://localhost:8080/api/employee/profile').subscribe();
    const request = http.expectOne('http://localhost:8080/api/employee/profile');
    expect(request.request.headers.get('Authorization')).toBe('Bearer session-token');
    request.flush({});
  });

  it('clears an invalid session and navigates to login after a 401', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate');
    client.get('http://localhost:8080/api/employee/profile').subscribe({ error: () => undefined });
    http.expectOne('http://localhost:8080/api/employee/profile').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.accessToken).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { reason: 'session-expired' } });
  });
});
