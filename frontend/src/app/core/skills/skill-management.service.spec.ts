import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SkillManagementService } from './skill-management.service';

describe('SkillManagementService', () => {
  let service: SkillManagementService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(SkillManagementService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('uses the manager catalogue endpoints for listing, creation and updates', () => {
    service.list().subscribe();
    http.expectOne('http://localhost:8080/api/manager/skills').flush([]);
    service.create({ name: 'Java', category: 'Platform' }).subscribe();
    const create = http.expectOne('http://localhost:8080/api/manager/skills');
    expect(create.request.method).toBe('POST');
    create.flush({ id: 1, name: 'Java', category: 'Platform', active: true });
    service.update(1, { name: 'Java', category: 'Platform', active: false }).subscribe();
    const update = http.expectOne('http://localhost:8080/api/manager/skills/1');
    expect(update.request.method).toBe('PUT');
    expect(update.request.body.active).toBe(false);
    update.flush({ id: 1, name: 'Java', category: 'Platform', active: false });
  });

  it('uses manager employee skill endpoints to fetch assignments and update one proficiency', () => {
    service.employeeSkills(12).subscribe();
    const list = http.expectOne('http://localhost:8080/api/manager/employees/12/skills');
    expect(list.request.method).toBe('GET');
    list.flush([{ skillId: 5, skillName: 'Java', category: 'Platform', proficiencyLevel: 3 }]);
    service.updateEmployeeSkills(12, { skills: [{ skillId: 5, proficiencyLevel: 5 }] }).subscribe();
    const update = http.expectOne('http://localhost:8080/api/manager/employees/12/skills');
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual({ skills: [{ skillId: 5, proficiencyLevel: 5 }] });
    update.flush([{ skillId: 5, skillName: 'Java', category: 'Platform', proficiencyLevel: 5 }]);
  });
});
