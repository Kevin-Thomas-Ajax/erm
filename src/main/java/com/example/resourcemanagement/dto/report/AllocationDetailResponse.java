package com.example.resourcemanagement.dto.report;

import java.math.BigDecimal;
import java.time.LocalDate;

public record AllocationDetailResponse(Long allocationId, Long projectId, String projectCode,
                                       String projectName, BigDecimal allocationPercentage,
                                       LocalDate startDate, LocalDate endDate) {
}
