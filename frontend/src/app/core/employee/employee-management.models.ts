export interface EmployeeRecord {
  id: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
  jobTitle: string | null;
  department: string | null;
  hireDate: string | null;
  userId: number | null;
  username: string | null;
  email: string | null;
}

export interface SpringPage<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface EmployeeCreateRequest {
  username: string;
  email: string;
  password: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  jobTitle: string | null;
  department: string | null;
  hireDate: string | null;
}

export interface EmployeeUpdateRequest {
  employeeCode: string;
  firstName: string;
  lastName: string;
  jobTitle: string | null;
  department: string | null;
  hireDate: string | null;
}
