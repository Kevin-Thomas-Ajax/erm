package com.example.resourcemanagement.dto.project;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record ProjectRequirementRequest(
        @NotNull @Positive Long skillId,
        @NotNull @Min(1) @Max(5) Integer minimumProficiency,
        @NotNull @Min(1) Integer requiredCount) {
}
