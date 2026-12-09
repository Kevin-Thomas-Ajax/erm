import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { EmployeeCreateRequest, EmployeeRecord, EmployeeUpdateRequest, SpringPage } from './employee-management.models';

@Injectable({ providedIn: 'root' })
export class EmployeeManagementService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/manager/employees`;

  list(page: number, size: number, search = ''): Observable<SpringPage<EmployeeRecord>> {
    const params = new HttpParams().set('page', page).set('size', size);
    const query = search.trim();
    return query
      ? this.http.get<SpringPage<EmployeeRecord>>(`${this.baseUrl}/search`, { params: params.set('q', query) })
      : this.http.get<SpringPage<EmployeeRecord>>(this.baseUrl, { params });
  }

  getById(id: number): Observable<EmployeeRecord> {
    return this.http.get<EmployeeRecord>(`${this.baseUrl}/${id}`);
  }

  create(request: EmployeeCreateRequest): Observable<EmployeeRecord> {
    return this.http.post<EmployeeRecord>(this.baseUrl, request);
  }

  update(id: number, request: EmployeeUpdateRequest): Observable<EmployeeRecord> {
    return this.http.put<EmployeeRecord>(`${this.baseUrl}/${id}`, request);
  }
}
