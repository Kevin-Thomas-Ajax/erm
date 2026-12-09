package com.example.resourcemanagement.dto.task;

import com.example.resourcemanagement.entity.TaskStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record TaskProgressRequest(
        @NotNull @Min(0) @Max(100) Integer progressPercent,
        @NotNull TaskStatus status) {
}
