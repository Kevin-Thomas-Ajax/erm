import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorResponse } from '../auth/auth.models';

export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as ApiErrorResponse | null;
    if (body?.message) return body.message;
    if (error.status === 0) return 'The server could not be reached. Check that the backend is running.';
    if (error.status === 403) return 'You do not have permission to access this page.';
    return fallback;
  }
  return fallback;
}
