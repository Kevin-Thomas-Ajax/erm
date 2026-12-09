export interface SkillRecord {
  id: number;
  name: string;
  category: string | null;
  active: boolean;
}

export interface SkillCreateRequest {
  name: string;
  category: string | null;
}

export interface SkillUpdateRequest extends SkillCreateRequest {
  active: boolean;
}

export interface EmployeeSkillRecord {
  skillId: number;
  skillName: string;
  category: string | null;
  proficiencyLevel: number;
}

export interface UpdateEmployeeSkillsRequest {
  skills: { skillId: number; proficiencyLevel: number }[];
}
