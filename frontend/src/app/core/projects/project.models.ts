export type ProjectStatus = 'PLANNED' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';

export interface ProjectSummary {
  id: number;
  code: string;
  name: string;
  startDate: string;
  endDate: string | null;
  status: ProjectStatus;
}

export interface ProjectRequirement {
  id: number;
  skillId: number;
  skillName: string;
  category: string | null;
  minimumProficiency: number;
  requiredCount: number;
}

export interface ProjectDetails extends ProjectSummary {
  description: string | null;
  requirements: ProjectRequirement[];
}

export interface ProjectPage<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface ProjectCreateRequest {
  code: string;
  name: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
}

export interface ProjectUpdateRequest extends ProjectCreateRequest {
  status: ProjectStatus;
}

export interface ProjectRequirementRequest {
  skillId: number;
  minimumProficiency: number;
  requiredCount: number;
}
