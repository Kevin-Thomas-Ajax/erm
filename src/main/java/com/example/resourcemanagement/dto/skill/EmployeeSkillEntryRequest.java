package com.example.resourcemanagement.dto.skill;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record EmployeeSkillEntryRequest(
        @NotNull @Positive Long skillId,
        @NotNull @Min(1) @Max(5) Integer proficiencyLevel) {
}
