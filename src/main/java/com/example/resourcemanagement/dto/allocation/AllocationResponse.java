package com.example.resourcemanagement.dto.allocation;

import com.example.resourcemanagement.entity.AllocationStatus;
import com.example.resourcemanagement.entity.ProjectStatus;
import java.math.BigDecimal;
import java.time.LocalDate;

public record AllocationResponse(Long id, Long employeeId, String employeeCode, String firstName,
                                 String lastName, Long projectId, String projectCode, String projectName,
                                 ProjectStatus projectStatus, BigDecimal allocationPercentage,
                                 LocalDate startDate, LocalDate endDate, AllocationStatus status) {
}
