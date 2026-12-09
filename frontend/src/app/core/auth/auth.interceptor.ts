import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

function isApiRequest(url: string): boolean {
  if (!environment.apiBaseUrl) return url.startsWith('/api/');
  try {
    const requestUrl = new URL(url, environment.apiBaseUrl);
    const apiOrigin = new URL(environment.apiBaseUrl).origin;
    return requestUrl.origin === apiOrigin && requestUrl.pathname.startsWith('/api/');
  } catch {
    return false;
  }
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.accessToken;
  const isLogin = request.url.endsWith('/api/auth/login');
  const outgoing = token && isApiRequest(request.url) && !isLogin
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(outgoing).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && !isLogin) {
        auth.clearSession();
        void router.navigate(['/login'], { queryParams: { reason: 'session-expired' } });
      }
      return throwError(() => error);
    }),
  );
};
