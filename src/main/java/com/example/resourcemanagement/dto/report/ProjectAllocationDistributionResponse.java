package com.example.resourcemanagement.dto.report;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ProjectAllocationDistributionResponse(Long projectId, String projectCode, String projectName,
                                                    LocalDate reportDate, long allocatedEmployeeCount,
                                                    BigDecimal totalAllocationPercentage) {
}
