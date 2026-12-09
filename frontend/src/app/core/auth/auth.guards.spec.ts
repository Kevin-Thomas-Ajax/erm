import { EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { runInInjectionContext } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { authenticatedGuard, roleGuard } from './auth.guards';

describe('roleGuard', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] }));

  it('redirects an unauthenticated visitor to login and preserves the requested page', async () => {
    const injector = TestBed.inject(EnvironmentInjector);
    const state = { url: '/manager/dashboard' } as RouterStateSnapshot;
    const result = runInInjectionContext(injector, () => authenticatedGuard({} as ActivatedRouteSnapshot, state));
    await expect(firstValueFrom(result as Observable<boolean | ReturnType<Router['createUrlTree']>>))
      .resolves.toEqual(TestBed.inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: '/manager/dashboard' } }));
  });

  it('allows the backend-confirmed role and redirects a different role to its own dashboard', async () => {
    const auth = TestBed.inject(AuthService);
    auth.currentUser.set({ id: 1, username: 'worker', email: 'worker@example.com', role: 'EMPLOYEE' });
    const managerRoute = { data: { role: 'MANAGER' } } as unknown as ActivatedRouteSnapshot;
    const state = { url: '/manager/dashboard' } as RouterStateSnapshot;
    const injector = TestBed.inject(EnvironmentInjector);
    const result = runInInjectionContext(injector, () => roleGuard(managerRoute, state));
    await expect(firstValueFrom(result as Observable<boolean | ReturnType<Router['createUrlTree']>>))
      .resolves.toEqual(TestBed.inject(Router).createUrlTree(['/employee/dashboard']));
    const employeeRoute = { data: { role: 'EMPLOYEE' } } as unknown as ActivatedRouteSnapshot;
    const allowed = runInInjectionContext(injector, () => roleGuard(employeeRoute, state));
    await expect(firstValueFrom(allowed as Observable<boolean | ReturnType<Router['createUrlTree']>>)).resolves.toBe(true);
  });
});
