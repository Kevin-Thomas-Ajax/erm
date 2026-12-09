export type TimesheetStatus = 'APPROVED';

export interface TimesheetRecord {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  taskId: number;
  taskTitle: string;
  projectId: number;
  projectCode: string;
  projectName: string;
  workDate: string;
  workingHours: number;
  notes: string | null;
  status: TimesheetStatus;
  submittedAt: string;
}

export interface TimesheetPage {
  content: TimesheetRecord[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface DailyHours { workDate: string; totalHours: number; }
export interface WeeklyHours { weekStart: string; weekEnd: string; totalHours: number; }
export interface TimesheetSummary {
  fromDate: string;
  toDate: string;
  totalHours: number;
  dailyTotals: DailyHours[];
  weeklyTotals: WeeklyHours[];
}
export interface LoggedHoursSummary { scope: 'PROJECT' | 'TASK'; scopeId: number; totalHours: number; entryCount: number; }

export interface TimesheetFilters {
  employeeId: number | null;
  projectId: number | null;
  taskId: number | null;
  fromDate: string;
  toDate: string;
}
export interface TimesheetCreateRequest { taskId: number; workDate: string; workingHours: number; notes: string | null; }
export interface TimesheetUpdateRequest { workingHours: number; notes: string | null; }
