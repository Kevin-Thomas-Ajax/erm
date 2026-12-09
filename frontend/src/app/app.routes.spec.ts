import { routes } from './app.routes';
import { AllocationDirectoryComponent } from './features/manager/allocations/allocation-directory.component';
import { AllocationFormComponent } from './features/manager/allocations/allocation-form.component';
import { AllocationDetailsComponent } from './features/manager/allocations/allocation-details.component';
import { EmployeeAllocationsComponent } from './features/employee/employee-allocations.component';
import { TaskDirectoryComponent } from './features/manager/tasks/task-directory.component';
import { TaskFormComponent } from './features/manager/tasks/task-form.component';
import { TaskAssignmentComponent } from './features/manager/tasks/task-assignment.component';
import { TaskDetailsComponent } from './features/manager/tasks/task-details.component';
import { MyTasksComponent } from './features/employee/tasks/my-tasks.component';
import { MyTaskDetailsComponent } from './features/employee/tasks/my-task-details.component';
import { MyTimesheetsComponent } from './features/employee/timesheets/my-timesheets.component';
import { TimesheetFormComponent } from './features/employee/timesheets/timesheet-form.component';
import { MyTimesheetDetailsComponent } from './features/employee/timesheets/my-timesheet-details.component';
import { TimesheetDirectoryComponent } from './features/manager/timesheets/timesheet-directory.component';
import { ManagerTimesheetDetailsComponent } from './features/manager/timesheets/manager-timesheet-details.component';
import { EmployeeTimesheetHistoryComponent } from './features/manager/timesheets/employee-timesheet-history.component';
import { LoggedHoursSummaryComponent } from './features/manager/timesheets/logged-hours-summary.component';

describe('allocation routes', () => {
  it('places manager allocation routes under the manager-only guarded shell', () => {
    const manager = routes.find(route => route.path === 'manager');
    expect(manager?.canActivate).toBeDefined();
    expect(manager?.data?.['role']).toBe('MANAGER');
    expect(manager?.children?.find(route => route.path === 'allocations')?.component).toBe(AllocationDirectoryComponent);
    expect(manager?.children?.find(route => route.path === 'allocations/new')?.component).toBe(AllocationFormComponent);
    expect(manager?.children?.find(route => route.path === 'allocations/:id')?.component).toBe(AllocationDetailsComponent);
    expect(manager?.children?.find(route => route.path === 'allocations/:id/edit')?.component).toBe(AllocationFormComponent);
  });

  it('exposes only the identity-derived allocation view under the employee role', () => {
    const employee = routes.find(route => route.path === 'employee');
    expect(employee?.canActivate).toBeDefined();
    expect(employee?.data?.['role']).toBe('EMPLOYEE');
    expect(employee?.children?.find(route => route.path === 'allocations')?.component).toBe(EmployeeAllocationsComponent);
  });
});

describe('task routes', () => {
  it('places manager task routes under the manager-only guarded shell', () => {
    const manager = routes.find(route => route.path === 'manager');
    expect(manager?.canActivate).toBeDefined();
    expect(manager?.data?.['role']).toBe('MANAGER');
    expect(manager?.children?.find(route => route.path === 'tasks')?.component).toBe(TaskDirectoryComponent);
    expect(manager?.children?.find(route => route.path === 'tasks/new')?.component).toBe(TaskFormComponent);
    expect(manager?.children?.find(route => route.path === 'tasks/:id/edit')?.component).toBe(TaskFormComponent);
    expect(manager?.children?.find(route => route.path === 'tasks/:id/assignment')?.component).toBe(TaskAssignmentComponent);
    expect(manager?.children?.find(route => route.path === 'tasks/:id')?.component).toBe(TaskDetailsComponent);
  });

  it('places own task listing and details under the employee-only guarded shell', () => {
    const employee = routes.find(route => route.path === 'employee');
    expect(employee?.canActivate).toBeDefined();
    expect(employee?.data?.['role']).toBe('EMPLOYEE');
    expect(employee?.children?.find(route => route.path === 'tasks')?.component).toBe(MyTasksComponent);
    expect(employee?.children?.find(route => route.path === 'tasks/:id')?.component).toBe(MyTaskDetailsComponent);
  });
});

describe('timesheet routes', () => {
  it('places all manager timesheet views inside the manager-only guarded shell', () => {
    const manager = routes.find(route => route.path === 'manager');
    expect(manager?.canActivate).toBeDefined(); expect(manager?.data?.['role']).toBe('MANAGER');
    expect(manager?.children?.find(route => route.path === 'timesheets')?.component).toBe(TimesheetDirectoryComponent);
    expect(manager?.children?.find(route => route.path === 'timesheets/:id')?.component).toBe(ManagerTimesheetDetailsComponent);
    expect(manager?.children?.find(route => route.path === 'employees/:employeeId/timesheets')?.component).toBe(EmployeeTimesheetHistoryComponent);
    expect(manager?.children?.find(route => route.path === 'timesheets/project-hours')?.data?.['scope']).toBe('PROJECT');
    expect(manager?.children?.find(route => route.path === 'timesheets/task-hours')?.data?.['scope']).toBe('TASK');
  });
  it('places employee timesheets and edits inside the employee-only guarded shell', () => {
    const employee = routes.find(route => route.path === 'employee');
    expect(employee?.canActivate).toBeDefined(); expect(employee?.data?.['role']).toBe('EMPLOYEE');
    expect(employee?.children?.find(route => route.path === 'timesheets')?.component).toBe(MyTimesheetsComponent);
    expect(employee?.children?.find(route => route.path === 'timesheets/new')?.component).toBe(TimesheetFormComponent);
    expect(employee?.children?.find(route => route.path === 'timesheets/:id/edit')?.component).toBe(TimesheetFormComponent);
    expect(employee?.children?.find(route => route.path === 'timesheets/:id')?.component).toBe(MyTimesheetDetailsComponent);
  });
});
