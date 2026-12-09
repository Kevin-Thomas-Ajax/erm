import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DashboardResponse } from './dashboard.models';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  constructor(private readonly http: HttpClient) {}

  getManagerDashboard(fromDate: string, toDate: string, date: string): Observable<DashboardResponse> {
    const params = new HttpParams().set('fromDate', fromDate).set('toDate', toDate).set('date', date);
    return this.http.get<DashboardResponse>(`${environment.apiBaseUrl}/api/manager/reports/dashboard`, { params });
  }
}
