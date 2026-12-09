export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'COMPLETED' | 'CANCELLED';

export interface TaskRecord {
  id: number;
  projectId: number;
  projectCode: string;
  projectName: string;
  assigneeId: number | null;
  assigneeEmployeeCode: string | null;
  assigneeName: string | null;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: TaskStatus;
  progressPercent: number;
}

export interface TaskPage {
  content: TaskRecord[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface TaskFilters {
  projectId: number | null;
  assigneeId: number | null;
  status: TaskStatus | '';
  title: string;
  dueFrom: string;
  dueTo: string;
}

export interface TaskCreateRequest {
  projectId: number;
  assigneeId: number | null;
  title: string;
  description: string | null;
  dueDate: string | null;
}

export interface TaskUpdateRequest {
  projectId: number;
  title: string;
  description: string | null;
  dueDate: string | null;
}

export interface TaskAssignmentRequest { assigneeId: number; }
export interface TaskProgressRequest { progressPercent: number; status: TaskStatus; }

export interface EligibleAssignee { id: number; employeeCode: string; firstName: string; lastName: string; }

export const TASK_STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'BLOCKED', 'COMPLETED', 'CANCELLED'];
export const TASK_OPEN_STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'BLOCKED'];
