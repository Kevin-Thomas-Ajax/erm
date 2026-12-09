package com.example.resourcemanagement.dto.timesheet;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PastOrPresent;

import java.math.BigDecimal;
import java.time.LocalDate;

public record TimesheetCreateRequest(
        @NotNull @Positive Long taskId,
        @NotNull @PastOrPresent LocalDate workDate,
        @NotNull @DecimalMin(value = "0.00", inclusive = false) @DecimalMax("24.00") @Digits(integer = 2, fraction = 2)
        BigDecimal workingHours,
        String notes) {
}
