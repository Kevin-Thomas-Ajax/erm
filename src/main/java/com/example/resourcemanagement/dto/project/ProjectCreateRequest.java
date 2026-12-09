package com.example.resourcemanagement.dto.project;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record ProjectCreateRequest(
        @NotBlank @Size(max = 40) String code,
        @NotBlank @Size(max = 180) String name,
        String description,
        @NotNull LocalDate startDate,
        LocalDate endDate) {
    @AssertTrue(message = "endDate must be on or after startDate")
    public boolean isDateRangeValid() {
        return startDate == null || endDate == null || !endDate.isBefore(startDate);
    }
}
