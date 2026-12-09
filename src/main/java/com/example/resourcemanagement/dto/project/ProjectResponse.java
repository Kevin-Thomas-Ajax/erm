package com.example.resourcemanagement.dto.project;

import com.example.resourcemanagement.entity.ProjectStatus;
import java.time.LocalDate;
import java.util.List;

public record ProjectResponse(Long id, String code, String name, String description,
                              LocalDate startDate, LocalDate endDate, ProjectStatus status,
                              List<ProjectRequirementResponse> requirements) {
}
