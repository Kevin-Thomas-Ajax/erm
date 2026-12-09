import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AllocationEndRequest, AllocationFilters, AllocationPage, AllocationRecord, AllocationRequest } from './allocation.models';

@Injectable({ providedIn: 'root' })
export class AllocationManagementService {
  private readonly http = inject(HttpClient);
  private readonly managerUrl = `${environment.apiBaseUrl}/api/manager/allocations`;
  private readonly employeeUrl = `${environment.apiBaseUrl}/api/employee/allocations`;

  list(page: number, size: number, filters: AllocationFilters): Observable<AllocationPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (filters.employeeId !== null) params = params.set('employeeId', filters.employeeId);
    if (filters.projectId !== null) params = params.set('projectId', filters.projectId);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.fromDate) params = params.set('fromDate', filters.fromDate);
    if (filters.toDate) params = params.set('toDate', filters.toDate);
    return this.http.get<AllocationPage>(this.managerUrl, { params });
  }

  getById(id: number): Observable<AllocationRecord> { return this.http.get<AllocationRecord>(`${this.managerUrl}/${id}`); }
  create(request: AllocationRequest): Observable<AllocationRecord> { return this.http.post<AllocationRecord>(this.managerUrl, request); }
  update(id: number, request: AllocationRequest): Observable<AllocationRecord> { return this.http.put<AllocationRecord>(`${this.managerUrl}/${id}`, request); }
  end(id: number, request: AllocationEndRequest): Observable<AllocationRecord> { return this.http.post<AllocationRecord>(`${this.managerUrl}/${id}/end`, request); }
  cancel(id: number): Observable<AllocationRecord> { return this.http.post<AllocationRecord>(`${this.managerUrl}/${id}/cancel`, null); }

  own(page: number, size: number): Observable<AllocationPage> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<AllocationPage>(this.employeeUrl, { params });
  }
}
