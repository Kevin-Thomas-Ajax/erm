import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { EmployeeSkillRecord, SkillCreateRequest, SkillRecord, SkillUpdateRequest, UpdateEmployeeSkillsRequest } from './skill.models';

@Injectable({ providedIn: 'root' })
export class SkillManagementService {
  private readonly http = inject(HttpClient);
  private readonly skillsUrl = `${environment.apiBaseUrl}/api/manager/skills`;

  list(): Observable<SkillRecord[]> {
    return this.http.get<SkillRecord[]>(this.skillsUrl);
  }

  create(request: SkillCreateRequest): Observable<SkillRecord> {
    return this.http.post<SkillRecord>(this.skillsUrl, request);
  }

  update(id: number, request: SkillUpdateRequest): Observable<SkillRecord> {
    return this.http.put<SkillRecord>(`${this.skillsUrl}/${id}`, request);
  }

  employeeSkills(employeeId: number): Observable<EmployeeSkillRecord[]> {
    return this.http.get<EmployeeSkillRecord[]>(`${environment.apiBaseUrl}/api/manager/employees/${employeeId}/skills`);
  }

  updateEmployeeSkills(employeeId: number, request: UpdateEmployeeSkillsRequest): Observable<EmployeeSkillRecord[]> {
    return this.http.put<EmployeeSkillRecord[]>(`${environment.apiBaseUrl}/api/manager/employees/${employeeId}/skills`, request);
  }
}
