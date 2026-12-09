package com.example.resourcemanagement.dto.task;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record TaskCreateRequest(
        @NotNull @Positive Long projectId,
        @Positive Long assigneeId,
        @NotBlank @Size(max = 180) String title,
        String description,
        LocalDate dueDate) {
}
