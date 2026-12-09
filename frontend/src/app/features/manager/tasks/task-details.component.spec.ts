import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { TaskDetailsComponent } from './task-details.component';
import { TaskRecord } from '../../../core/tasks/task.models';

describe('TaskDetailsComponent', () => {
  let http: HttpTestingController;
  const dialog = { open: vi.fn(() => ({ afterClosed: () => of(true) })) };
  const openTask: TaskRecord = { id: 3, projectId: 4, projectCode: 'P-4', projectName: 'Platform', assigneeId: 7, assigneeEmployeeCode: 'E-7', assigneeName: 'Avery Lee', title: 'Implement API', description: 'Service endpoint work', dueDate: '2026-06-20', status: 'IN_PROGRESS', progressPercent: 60 };
  beforeEach(() => {
    dialog.open.mockClear();
    TestBed.configureTestingModule({ imports: [TaskDetailsComponent, MatSnackBarModule], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '3' }) } } }] });
    TestBed.overrideProvider(MatDialog, { useValue: dialog });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('shows task details and confirms manager completion, refreshing with terminal state', () => {
    const fixture = TestBed.createComponent(TaskDetailsComponent); fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/tasks/3').flush(openTask);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Avery Lee');
    expect(fixture.nativeElement.textContent).toContain('60%');
    expect(fixture.nativeElement.textContent).toContain('Approved timesheet hours are not included');
    fixture.componentInstance.complete(openTask);
    const complete = http.expectOne('http://localhost:8080/api/manager/tasks/3/complete');
    expect(complete.request.method).toBe('POST'); complete.flush({ ...openTask, status: 'COMPLETED', progressPercent: 100 });
    http.expectOne('http://localhost:8080/api/manager/tasks/3').flush({ ...openTask, status: 'COMPLETED', progressPercent: 100 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('cannot be changed');
    expect(dialog.open).toHaveBeenCalledTimes(1);
  });

  it('confirms task cancellation and invokes the existing cancel action', () => {
    const fixture = TestBed.createComponent(TaskDetailsComponent); fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/tasks/3').flush(openTask);
    fixture.componentInstance.cancel(openTask);
    const cancel = http.expectOne('http://localhost:8080/api/manager/tasks/3/cancel');
    expect(cancel.request.method).toBe('POST'); cancel.flush({ ...openTask, status: 'CANCELLED' });
    http.expectOne('http://localhost:8080/api/manager/tasks/3').flush({ ...openTask, status: 'CANCELLED' });
    expect(dialog.open).toHaveBeenCalledTimes(1);
  });
});
