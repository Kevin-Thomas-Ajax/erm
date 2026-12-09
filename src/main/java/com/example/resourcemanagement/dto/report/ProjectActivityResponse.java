package com.example.resourcemanagement.dto.report;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ProjectActivityResponse(Long projectId, String projectCode, String projectName,
                                      LocalDate fromDate, LocalDate toDate, long approvedEntryCount,
                                      long contributingEmployeeCount, long tasksWithApprovedActivity,
                                      BigDecimal approvedLoggedHours) {
}
