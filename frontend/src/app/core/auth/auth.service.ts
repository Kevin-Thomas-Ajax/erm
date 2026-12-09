import { HttpClient } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { Observable, catchError, finalize, of, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginRequest, LoginResponse, UserSummary } from './auth.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly tokenStorageKey = 'erm.accessToken';
  readonly currentUser = signal<UserSummary | null>(null);
  private currentUserRequest: Observable<UserSummary | null> | null = null;

  constructor(private readonly http: HttpClient) {}

  get accessToken(): string | null {
    return sessionStorage.getItem(this.tokenStorageKey);
  }

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${environment.apiBaseUrl}/api/auth/login`, request).pipe(
      tap((response) => {
        sessionStorage.setItem(this.tokenStorageKey, response.accessToken);
        this.currentUser.set(response.user);
      }),
    );
  }

  ensureCurrentUser(): Observable<UserSummary | null> {
    const cached = this.currentUser();
    if (cached) return of(cached);
    if (!this.accessToken) return of(null);
    if (this.currentUserRequest) return this.currentUserRequest;

    this.currentUserRequest = this.http.get<UserSummary>(`${environment.apiBaseUrl}/api/auth/me`).pipe(
      tap((user) => this.currentUser.set(user)),
      catchError(() => {
        this.clearSession();
        return of(null);
      }),
      finalize(() => { this.currentUserRequest = null; }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.currentUserRequest;
  }

  clearSession(): void {
    sessionStorage.removeItem(this.tokenStorageKey);
    this.currentUser.set(null);
    this.currentUserRequest = null;
  }

  logout(): void {
    this.clearSession();
  }
}
