package com.example.resourcemanagement.dto.report;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ResourceUtilizationResponse(Long employeeId, String employeeCode, String firstName,
                                          String lastName, LocalDate reportDate,
                                          BigDecimal allocationPercentage, String category,
                                          List<AllocationDetailResponse> activeAllocations) {
}
