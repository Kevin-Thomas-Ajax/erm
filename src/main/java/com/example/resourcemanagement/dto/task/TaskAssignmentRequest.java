package com.example.resourcemanagement.dto.task;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record TaskAssignmentRequest(@NotNull @Positive Long assigneeId) {
}
