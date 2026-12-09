export interface StatusCount {
  status: string;
  count: number;
}

export interface DashboardResponse {
  totalEmployees: number;
  activeEmployees: number;
  totalProjects: number;
  activeProjects: number;
  plannedProjects: number;
  completedProjects: number;
  cancelledProjects: number;
  totalTasks: number;
  tasksByStatus: StatusCount[];
  fromDate: string;
  toDate: string;
  approvedLoggedHours: number;
  employeesWithActiveAllocations: number;
  activeAllocationCapacityUtilizationPercentage: number;
}
