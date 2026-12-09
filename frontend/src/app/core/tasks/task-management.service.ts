import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TaskAssignmentRequest, TaskCreateRequest, TaskFilters, TaskPage, TaskProgressRequest, TaskRecord, TaskUpdateRequest } from './task.models';

@Injectable({ providedIn: 'root' })
export class TaskManagementService {
  private readonly http = inject(HttpClient);
  private readonly managerUrl = `${environment.apiBaseUrl}/api/manager/tasks`;
  private readonly employeeUrl = `${environment.apiBaseUrl}/api/employee/tasks`;

  list(page: number, size: number, filters: TaskFilters): Observable<TaskPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (filters.projectId !== null) params = params.set('projectId', filters.projectId);
    if (filters.assigneeId !== null) params = params.set('assigneeId', filters.assigneeId);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.title.trim()) params = params.set('title', filters.title.trim());
    if (filters.dueFrom) params = params.set('dueFrom', filters.dueFrom);
    if (filters.dueTo) params = params.set('dueTo', filters.dueTo);
    return this.http.get<TaskPage>(this.managerUrl, { params });
  }

  create(request: TaskCreateRequest): Observable<TaskRecord> { return this.http.post<TaskRecord>(this.managerUrl, request); }
  getManagerTask(id: number): Observable<TaskRecord> { return this.http.get<TaskRecord>(`${this.managerUrl}/${id}`); }
  update(id: number, request: TaskUpdateRequest): Observable<TaskRecord> { return this.http.put<TaskRecord>(`${this.managerUrl}/${id}`, request); }
  assign(id: number, request: TaskAssignmentRequest): Observable<TaskRecord> { return this.http.post<TaskRecord>(`${this.managerUrl}/${id}/assignment`, request); }
  complete(id: number): Observable<TaskRecord> { return this.http.post<TaskRecord>(`${this.managerUrl}/${id}/complete`, null); }
  cancel(id: number): Observable<TaskRecord> { return this.http.post<TaskRecord>(`${this.managerUrl}/${id}/cancel`, null); }

  listOwn(page: number, size: number, projectId: number | null, status: TaskFilters['status']): Observable<TaskPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (projectId !== null) params = params.set('projectId', projectId);
    if (status) params = params.set('status', status);
    return this.http.get<TaskPage>(this.employeeUrl, { params });
  }
  getOwnTask(id: number): Observable<TaskRecord> { return this.http.get<TaskRecord>(`${this.employeeUrl}/${id}`); }
  updateProgress(id: number, request: TaskProgressRequest): Observable<TaskRecord> { return this.http.put<TaskRecord>(`${this.employeeUrl}/${id}/progress`, request); }
}
