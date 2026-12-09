import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProjectCreateRequest, ProjectDetails, ProjectPage, ProjectRequirement, ProjectRequirementRequest, ProjectStatus, ProjectSummary, ProjectUpdateRequest } from './project.models';

@Injectable({ providedIn: 'root' })
export class ProjectManagementService {
  private readonly http = inject(HttpClient);
  private readonly projectsUrl = `${environment.apiBaseUrl}/api/manager/projects`;

  list(page: number, size: number, name: string, status: ProjectStatus | ''): Observable<ProjectPage<ProjectSummary>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (name.trim()) params = params.set('name', name.trim());
    if (status) params = params.set('status', status);
    return this.http.get<ProjectPage<ProjectSummary>>(this.projectsUrl, { params });
  }

  getById(id: number): Observable<ProjectDetails> {
    return this.http.get<ProjectDetails>(`${this.projectsUrl}/${id}`);
  }

  create(request: ProjectCreateRequest): Observable<ProjectDetails> {
    return this.http.post<ProjectDetails>(this.projectsUrl, request);
  }

  update(id: number, request: ProjectUpdateRequest): Observable<ProjectDetails> {
    return this.http.put<ProjectDetails>(`${this.projectsUrl}/${id}`, request);
  }

  requirements(projectId: number): Observable<ProjectRequirement[]> {
    return this.http.get<ProjectRequirement[]>(`${this.projectsUrl}/${projectId}/requirements`);
  }

  addRequirement(projectId: number, request: ProjectRequirementRequest): Observable<ProjectRequirement> {
    return this.http.post<ProjectRequirement>(`${this.projectsUrl}/${projectId}/requirements`, request);
  }

  updateRequirement(projectId: number, requirementId: number, request: ProjectRequirementRequest): Observable<ProjectRequirement> {
    return this.http.put<ProjectRequirement>(`${this.projectsUrl}/${projectId}/requirements/${requirementId}`, request);
  }

  removeRequirement(projectId: number, requirementId: number): Observable<void> {
    return this.http.delete<void>(`${this.projectsUrl}/${projectId}/requirements/${requirementId}`);
  }
}
