export interface EmployeeProfile {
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
