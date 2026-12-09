import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AllocationDetailsComponent } from './allocation-details.component';
import { EndAllocationDialogComponent } from './end-allocation-dialog.component';
import { AllocationRecord } from '../../../core/allocations/allocation.models';

describe('AllocationDetailsComponent', () => {
  let http: HttpTestingController;
  const dialog = { open: vi.fn((component: unknown) => ({ afterClosed: () => of(component === EndAllocationDialogComponent ? { endDate: '2026-05-01' } : true) })) };
  beforeEach(() => {
    dialog.open.mockClear();
    TestBed.configureTestingModule({
      imports: [AllocationDetailsComponent, MatSnackBarModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '2' }) } } }],
    });
    TestBed.overrideProvider(MatDialog, { useValue: dialog });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('retrieves allocation details and exposes active allocation actions', () => {
    const fixture = TestBed.createComponent(AllocationDetailsComponent);
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/allocations/2').flush({ id: 2, employeeId: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', projectId: 4, projectCode: 'P-4', projectName: 'Platform', projectStatus: 'ACTIVE', allocationPercentage: 40, startDate: '2026-04-01', endDate: null, status: 'ACTIVE' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Avery Lee');
    expect(fixture.nativeElement.textContent).toContain('Platform');
    expect(fixture.nativeElement.textContent).toContain('40%');
    expect(fixture.nativeElement.textContent).toContain('End');
    expect(fixture.nativeElement.textContent).toContain('Cancel');
  });

  it('confirms the end action and refreshes the allocation after the update', () => {
    const fixture = TestBed.createComponent(AllocationDetailsComponent);
    fixture.detectChanges();
    const active: AllocationRecord = { id: 2, employeeId: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', projectId: 4, projectCode: 'P-4', projectName: 'Platform', projectStatus: 'ACTIVE', allocationPercentage: 40, startDate: '2026-04-01', endDate: null, status: 'ACTIVE' };
    http.expectOne('http://localhost:8080/api/manager/allocations/2').flush(active);
    fixture.componentInstance.end(active);
    const end = http.expectOne('http://localhost:8080/api/manager/allocations/2/end');
    expect(end.request.body).toEqual({ endDate: '2026-05-01' });
    end.flush({ ...active, endDate: '2026-05-01', status: 'COMPLETED' });
    http.expectOne('http://localhost:8080/api/manager/allocations/2').flush({ ...active, endDate: '2026-05-01', status: 'COMPLETED' });
    expect(dialog.open).toHaveBeenCalledTimes(1);
  });

  it('confirms cancellation and refreshes the allocation after the update', () => {
    const fixture = TestBed.createComponent(AllocationDetailsComponent);
    fixture.detectChanges();
    const active: AllocationRecord = { id: 2, employeeId: 7, employeeCode: 'E-7', firstName: 'Avery', lastName: 'Lee', projectId: 4, projectCode: 'P-4', projectName: 'Platform', projectStatus: 'ACTIVE', allocationPercentage: 40, startDate: '2026-04-01', endDate: null, status: 'ACTIVE' };
    http.expectOne('http://localhost:8080/api/manager/allocations/2').flush(active);
    fixture.componentInstance.cancel(active);
    const cancel = http.expectOne('http://localhost:8080/api/manager/allocations/2/cancel');
    expect(cancel.request.method).toBe('POST');
    cancel.flush({ ...active, status: 'CANCELLED' });
    http.expectOne('http://localhost:8080/api/manager/allocations/2').flush({ ...active, status: 'CANCELLED' });
    expect(dialog.open).toHaveBeenCalledTimes(1);
  });
});
