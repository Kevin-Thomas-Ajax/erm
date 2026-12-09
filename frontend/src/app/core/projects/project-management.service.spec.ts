import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProjectManagementService } from './project-management.service';

describe('ProjectManagementService', () => {
  let service: ProjectManagementService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ProjectManagementService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends page, name and status filters to the project directory', () => {
    service.list(2, 10, 'platform', 'ON_HOLD').subscribe();
    const request = http.expectOne(req => req.url === 'http://localhost:8080/api/manager/projects'
      && req.params.get('page') === '2' && req.params.get('size') === '10'
      && req.params.get('name') === 'platform' && req.params.get('status') === 'ON_HOLD');
    expect(request.request.method).toBe('GET');
    request.flush({ content: [], number: 2, size: 10, totalElements: 0, totalPages: 0, first: false, last: true });
  });

  it('uses the project and requirement endpoints with their DTO payloads', () => {
    const create = { code: 'PRJ-1', name: 'Platform', description: null, startDate: '2026-01-01', endDate: null };
    service.create(create).subscribe();
    const createRequest = http.expectOne('http://localhost:8080/api/manager/projects');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(create);
    createRequest.flush({ id: 4, ...create, status: 'PLANNED', requirements: [] });

    service.getById(4).subscribe();
    http.expectOne('http://localhost:8080/api/manager/projects/4').flush({ id: 4, ...create, status: 'PLANNED', requirements: [] });
    const update = { ...create, status: 'ACTIVE' as const };
    service.update(4, update).subscribe();
    const updateRequest = http.expectOne('http://localhost:8080/api/manager/projects/4');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(update);
    updateRequest.flush({ id: 4, ...update, requirements: [] });

    const requirement = { skillId: 6, minimumProficiency: 3, requiredCount: 2 };
    service.requirements(4).subscribe();
    http.expectOne('http://localhost:8080/api/manager/projects/4/requirements').flush([]);
    service.addRequirement(4, requirement).subscribe();
    const add = http.expectOne('http://localhost:8080/api/manager/projects/4/requirements');
    expect(add.request.method).toBe('POST');
    expect(add.request.body).toEqual(requirement);
    add.flush({ id: 8, ...requirement, skillName: 'Java', category: 'Platform' });
    service.updateRequirement(4, 8, requirement).subscribe();
    const edit = http.expectOne('http://localhost:8080/api/manager/projects/4/requirements/8');
    expect(edit.request.method).toBe('PUT');
    edit.flush({ id: 8, ...requirement, skillName: 'Java', category: 'Platform' });
    service.removeRequirement(4, 8).subscribe();
    const remove = http.expectOne('http://localhost:8080/api/manager/projects/4/requirements/8');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
  });
});
