import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DashboardService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('requests the real manager dashboard with its required ISO date parameters', () => {
    service.getManagerDashboard('2026-12-01', '2026-12-07', '2026-12-07').subscribe();
    const request = http.expectOne(value => value.url === 'http://localhost:8080/api/manager/reports/dashboard');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('fromDate')).toBe('2026-12-01');
    expect(request.request.params.get('toDate')).toBe('2026-12-07');
    expect(request.request.params.get('date')).toBe('2026-12-07');
    request.flush({ totalEmployees: 0, activeEmployees: 0, totalProjects: 0, activeProjects: 0, plannedProjects: 0, completedProjects: 0, cancelledProjects: 0, totalTasks: 0, tasksByStatus: [], fromDate: '2026-12-01', toDate: '2026-12-07', approvedLoggedHours: 0, employeesWithActiveAllocations: 0, activeAllocationCapacityUtilizationPercentage: 0 });
  });
});
