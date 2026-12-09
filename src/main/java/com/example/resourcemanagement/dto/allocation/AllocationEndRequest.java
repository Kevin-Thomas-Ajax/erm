package com.example.resourcemanagement.dto.allocation;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record AllocationEndRequest(@NotNull LocalDate endDate) {
}
