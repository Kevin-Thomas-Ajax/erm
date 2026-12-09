import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoggedHoursSummary, TimesheetCreateRequest, TimesheetFilters, TimesheetPage, TimesheetRecord, TimesheetSummary, TimesheetUpdateRequest } from './timesheet.models';

@Injectable({ providedIn: 'root' })
export class TimesheetManagementService {
  private readonly http = inject(HttpClient);
  private readonly employeeUrl = `${environment.apiBaseUrl}/api/employee/timesheets`;
  private readonly managerUrl = `${environment.apiBaseUrl}/api/manager/timesheets`;

  listOwn(page: number, size: number, projectId: number | null, taskId: number | null, fromDate: string, toDate: string): Observable<TimesheetPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (projectId !== null) params = params.set('projectId', projectId);
    if (taskId !== null) params = params.set('taskId', taskId);
    if (fromDate) params = params.set('fromDate', fromDate);
    if (toDate) params = params.set('toDate', toDate);
    return this.http.get<TimesheetPage>(this.employeeUrl, { params });
  }
  ownSummary(fromDate: string, toDate: string): Observable<TimesheetSummary> {
    return this.http.get<TimesheetSummary>(`${this.employeeUrl}/summary`, { params: new HttpParams().set('fromDate', fromDate).set('toDate', toDate) });
  }
  getOwn(id: number): Observable<TimesheetRecord> { return this.http.get<TimesheetRecord>(`${this.employeeUrl}/${id}`); }
  submit(request: TimesheetCreateRequest): Observable<HttpResponse<TimesheetRecord>> {
    return this.http.post<TimesheetRecord>(this.employeeUrl, request, { observe: 'response' });
  }
  updateOwn(id: number, request: TimesheetUpdateRequest): Observable<TimesheetRecord> { return this.http.put<TimesheetRecord>(`${this.employeeUrl}/${id}`, request); }

  listManager(page: number, size: number, filters: TimesheetFilters): Observable<TimesheetPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (filters.employeeId !== null) params = params.set('employeeId', filters.employeeId);
    if (filters.projectId !== null) params = params.set('projectId', filters.projectId);
    if (filters.taskId !== null) params = params.set('taskId', filters.taskId);
    if (filters.fromDate) params = params.set('fromDate', filters.fromDate);
    if (filters.toDate) params = params.set('toDate', filters.toDate);
    return this.http.get<TimesheetPage>(this.managerUrl, { params });
  }
  getManager(id: number): Observable<TimesheetRecord> { return this.http.get<TimesheetRecord>(`${this.managerUrl}/${id}`); }
  employeeHistory(employeeId: number, page: number, size: number, fromDate: string, toDate: string): Observable<TimesheetPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (fromDate) params = params.set('fromDate', fromDate);
    if (toDate) params = params.set('toDate', toDate);
    return this.http.get<TimesheetPage>(`${environment.apiBaseUrl}/api/manager/employees/${employeeId}/timesheets`, { params });
  }
  projectHours(projectId: number, fromDate: string, toDate: string): Observable<LoggedHoursSummary> {
    let params = new HttpParams();
    if (fromDate) params = params.set('fromDate', fromDate);
    if (toDate) params = params.set('toDate', toDate);
    return this.http.get<LoggedHoursSummary>(`${this.managerUrl}/projects/${projectId}/hours`, { params });
  }
  taskHours(taskId: number, fromDate: string, toDate: string): Observable<LoggedHoursSummary> {
    let params = new HttpParams();
    if (fromDate) params = params.set('fromDate', fromDate);
    if (toDate) params = params.set('toDate', toDate);
    return this.http.get<LoggedHoursSummary>(`${this.managerUrl}/tasks/${taskId}/hours`, { params });
  }
}
