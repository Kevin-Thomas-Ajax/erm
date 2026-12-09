import { Routes } from '@angular/router';
import { authenticatedGuard, dashboardRedirectGuard, roleGuard } from './core/auth/auth.guards';
import { AppShellComponent } from './layout/app-shell.component';
import { LoginComponent } from './features/auth/login.component';
import { ManagerDashboardComponent } from './features/manager/manager-dashboard.component';
import { EmployeeDashboardComponent } from './features/employee/employee-dashboard.component';
import { EmployeeProfileComponent } from './features/employee/employee-profile.component';
import { ComingSoonComponent } from './shared/coming-soon.component';
import { EmployeeDirectoryComponent } from './features/manager/employees/employee-directory.component';
import { EmployeeFormComponent } from './features/manager/employees/employee-form.component';
import { EmployeeDetailsComponent } from './features/manager/employees/employee-details.component';
import { SkillsCatalogueComponent } from './features/manager/skills/skills-catalogue.component';
import { SkillFormComponent } from './features/manager/skills/skill-form.component';
import { ProjectDirectoryComponent } from './features/manager/projects/project-directory.component';
import { ProjectFormComponent } from './features/manager/projects/project-form.component';
import { ProjectDetailsComponent } from './features/manager/projects/project-details.component';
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

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: '', canActivate: [dashboardRedirectGuard], component: LoginComponent },
  {
    path: 'manager', component: AppShellComponent, canActivate: [authenticatedGuard, roleGuard],
    data: { role: 'MANAGER' }, children: [
      { path: 'dashboard', component: ManagerDashboardComponent, data: { title: 'Overview' } },
      { path: 'employees', component: EmployeeDirectoryComponent, data: { title: 'Employees' } },
      { path: 'employees/new', component: EmployeeFormComponent, data: { title: 'Create Employee', mode: 'create' } },
      { path: 'employees/:id/edit', component: EmployeeFormComponent, data: { title: 'Edit Employee', mode: 'edit' } },
      { path: 'employees/:employeeId/timesheets', component: EmployeeTimesheetHistoryComponent, data: { title: 'Employee Timesheets' } },
      { path: 'employees/:id', component: EmployeeDetailsComponent, data: { title: 'Employee Details' } },
      { path: 'skills', component: SkillsCatalogueComponent, data: { title: 'Skills Catalogue' } },
      { path: 'skills/new', component: SkillFormComponent, data: { title: 'Create Skill', mode: 'create' } },
      { path: 'skills/:id/edit', component: SkillFormComponent, data: { title: 'Edit Skill', mode: 'edit' } },
      { path: 'projects', component: ProjectDirectoryComponent, data: { title: 'Projects' } },
      { path: 'projects/new', component: ProjectFormComponent, data: { title: 'Create Project', mode: 'create' } },
      { path: 'projects/:id/edit', component: ProjectFormComponent, data: { title: 'Edit Project', mode: 'edit' } },
      { path: 'projects/:id', component: ProjectDetailsComponent, data: { title: 'Project Details' } },
      { path: 'allocations', component: AllocationDirectoryComponent, data: { title: 'Allocations' } },
      { path: 'allocations/new', component: AllocationFormComponent, data: { title: 'Create Allocation', mode: 'create' } },
      { path: 'allocations/:id/edit', component: AllocationFormComponent, data: { title: 'Edit Allocation', mode: 'edit' } },
      { path: 'allocations/:id', component: AllocationDetailsComponent, data: { title: 'Allocation Details' } },
      { path: 'tasks', component: TaskDirectoryComponent, data: { title: 'Tasks' } },
      { path: 'tasks/new', component: TaskFormComponent, data: { title: 'Create Task', mode: 'create' } },
      { path: 'tasks/:id/edit', component: TaskFormComponent, data: { title: 'Edit Task', mode: 'edit' } },
      { path: 'tasks/:id/assignment', component: TaskAssignmentComponent, data: { title: 'Task Assignment' } },
      { path: 'tasks/:id', component: TaskDetailsComponent, data: { title: 'Task Details' } },
      { path: 'timesheets', component: TimesheetDirectoryComponent, data: { title: 'Timesheets' } },
      { path: 'timesheets/project-hours', component: LoggedHoursSummaryComponent, data: { title: 'Project Hours', scope: 'PROJECT' } },
      { path: 'timesheets/task-hours', component: LoggedHoursSummaryComponent, data: { title: 'Task Hours', scope: 'TASK' } },
      { path: 'timesheets/:id', component: ManagerTimesheetDetailsComponent, data: { title: 'Timesheet Details' } },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  {
    path: 'employee', component: AppShellComponent, canActivate: [authenticatedGuard, roleGuard],
    data: { role: 'EMPLOYEE' }, children: [
      { path: 'dashboard', component: EmployeeDashboardComponent, data: { title: 'My overview' } },
      { path: 'profile', component: EmployeeProfileComponent, data: { title: 'My Profile' } },
      { path: 'skills', component: ComingSoonComponent, data: { title: 'My Skills', moduleName: 'Skills' } },
      { path: 'allocations', component: EmployeeAllocationsComponent, data: { title: 'My Allocations' } },
      { path: 'tasks', component: MyTasksComponent, data: { title: 'My Tasks' } },
      { path: 'tasks/:id', component: MyTaskDetailsComponent, data: { title: 'Task Details' } },
      { path: 'timesheets', component: MyTimesheetsComponent, data: { title: 'My Timesheets' } },
      { path: 'timesheets/new', component: TimesheetFormComponent, data: { title: 'Log Hours', mode: 'create' } },
      { path: 'timesheets/:id/edit', component: TimesheetFormComponent, data: { title: 'Edit Timesheet', mode: 'edit' } },
      { path: 'timesheets/:id', component: MyTimesheetDetailsComponent, data: { title: 'Timesheet Details' } },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '**', redirectTo: '' },
];
