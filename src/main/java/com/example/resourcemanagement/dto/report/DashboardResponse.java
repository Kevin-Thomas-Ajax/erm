package com.example.resourcemanagement.dto.report;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record DashboardResponse(long totalEmployees, long activeEmployees,
                                long totalProjects, long activeProjects, long plannedProjects,
                                long completedProjects, long cancelledProjects,
                                long totalTasks, List<StatusCountResponse> tasksByStatus,
                                LocalDate fromDate, LocalDate toDate, BigDecimal approvedLoggedHours,
                                long employeesWithActiveAllocations,
                                BigDecimal activeAllocationCapacityUtilizationPercentage) {
}
