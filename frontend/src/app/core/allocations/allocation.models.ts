export type AllocationStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
import { ProjectStatus } from '../projects/project.models';

export interface AllocationRecord {
  id: number;
  employeeId: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
  projectId: number;
  projectCode: string;
  projectName: string;
  projectStatus: ProjectStatus;
  allocationPercentage: number;
  startDate: string;
  endDate: string | null;
  status: AllocationStatus;
}

export interface AllocationPage {
  content: AllocationRecord[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface AllocationFilters {
  employeeId: number | null;
  projectId: number | null;
  status: AllocationStatus | '';
  fromDate: string;
  toDate: string;
}

export interface AllocationRequest {
  employeeId: number;
  projectId: number;
  allocationPercentage: number;
  startDate: string;
  endDate: string | null;
}

export interface AllocationEndRequest { endDate: string; }
