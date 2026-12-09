package com.example.resourcemanagement.dto.project;

import com.example.resourcemanagement.entity.ProjectStatus;
import java.time.LocalDate;

public record ProjectSummaryResponse(Long id, String code, String name, LocalDate startDate,
                                     LocalDate endDate, ProjectStatus status) {
}
