package com.example.resourcemanagement.dto.allocation;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;
import java.time.LocalDate;

public record AllocationRequest(
        @NotNull @Positive Long employeeId,
        @NotNull @Positive Long projectId,
        @NotNull @DecimalMin(value = "0.00", inclusive = false) @DecimalMax("100.00")
        @Digits(integer = 3, fraction = 2) BigDecimal allocationPercentage,
        @NotNull LocalDate startDate,
        LocalDate endDate) {
    @AssertTrue(message = "endDate must be on or after startDate")
    public boolean isDateRangeValid() {
        return startDate == null || endDate == null || !endDate.isBefore(startDate);
    }
}
