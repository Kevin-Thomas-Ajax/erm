import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { map } from 'rxjs';
import { AuthService } from './auth.service';
import { UserRole } from './auth.models';

export const authenticatedGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureCurrentUser().pipe(
    map((user) => user ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })),
  );
};

export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const requiredRole = route.data['role'] as UserRole;
  return auth.ensureCurrentUser().pipe(
    map((user) => {
      if (!user) return router.createUrlTree(['/login']);
      if (user.role === requiredRole) return true;
      return router.createUrlTree([user.role === 'MANAGER' ? '/manager/dashboard' : '/employee/dashboard']);
    }),
  );
};

export const dashboardRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureCurrentUser().pipe(
    map((user) => user
      ? router.createUrlTree([user.role === 'MANAGER' ? '/manager/dashboard' : '/employee/dashboard'])
      : router.createUrlTree(['/login'])),
  );
};
