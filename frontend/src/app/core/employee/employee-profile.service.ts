import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { EmployeeProfile } from './employee-profile.models';

@Injectable({ providedIn: 'root' })
export class EmployeeProfileService {
  constructor(private readonly http: HttpClient) {}

  getOwnProfile(): Observable<EmployeeProfile> {
    return this.http.get<EmployeeProfile>(`${environment.apiBaseUrl}/api/employee/profile`);
  }
}
