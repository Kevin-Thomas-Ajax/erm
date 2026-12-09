package com.example.resourcemanagement.dto.report;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ProjectReportResponse(Long projectId, String code, String name, String status,
                                    long totalTasks, List<StatusCountResponse> tasksByStatus,
                                    long assignedEmployeeCount, long activelyAllocatedEmployeeCount,
                                    BigDecimal activeAllocationPercentage, BigDecimal approvedLoggedHours,
                                    LocalDate reportDate, LocalDate fromDate, LocalDate toDate) {
}
