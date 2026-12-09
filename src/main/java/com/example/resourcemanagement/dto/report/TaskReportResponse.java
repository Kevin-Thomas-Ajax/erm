package com.example.resourcemanagement.dto.report;

import com.example.resourcemanagement.entity.TaskStatus;
import java.math.BigDecimal;

public record TaskReportResponse(Long taskId, Long projectId, String projectCode, String projectName,
                                 String title, TaskStatus status, Long employeeId,
                                 String employeeCode, String employeeFirstName, String employeeLastName,
                                 BigDecimal approvedLoggedHours, boolean hasApprovedActivity) {
}
