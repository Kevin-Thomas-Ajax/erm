package com.example.resourcemanagement.dto.timesheet;

import com.example.resourcemanagement.entity.TimesheetStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record TimesheetResponse(Long id, Long employeeId, String employeeCode, String employeeName,
                                Long taskId, String taskTitle, Long projectId, String projectCode,
                                String projectName, LocalDate workDate, BigDecimal workingHours,
                                String notes, TimesheetStatus status, Instant submittedAt) {
}
