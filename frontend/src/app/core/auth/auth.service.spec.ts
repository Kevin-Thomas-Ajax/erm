import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { LoginResponse, UserSummary } from './auth.models';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  const manager: UserSummary = { id: 7, username: 'team.manager', email: 'manager@example.com', role: 'MANAGER' };

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('posts login credentials and stores the access token and returned user', () => {
    const response: LoginResponse = { accessToken: 'test-access-token', tokenType: 'Bearer', expiresInSeconds: 900, user: manager };
    service.login({ username: manager.username, password: 'example-password' }).subscribe();
    const request = http.expectOne('http://localhost:8080/api/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ username: manager.username, password: 'example-password' });
    request.flush(response);
    expect(service.accessToken).toBe(response.accessToken);
    expect(service.currentUser()).toEqual(manager);
  });

  it('retrieves /me when restoring a token and clears session on logout', () => {
    sessionStorage.setItem('erm.accessToken', 'restored-token');
    let result: UserSummary | null = null;
    service.ensureCurrentUser().subscribe(user => result = user);
    const request = http.expectOne('http://localhost:8080/api/auth/me');
    expect(request.request.method).toBe('GET');
    request.flush(manager);
    expect(result).toEqual(manager);
    expect(service.currentUser()).toEqual(manager);
    service.logout();
    expect(service.accessToken).toBeNull();
    expect(service.currentUser()).toBeNull();
  });
});
