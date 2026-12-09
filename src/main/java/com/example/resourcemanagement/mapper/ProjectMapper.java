package com.example.resourcemanagement.mapper;

import com.example.resourcemanagement.dto.project.ProjectRequirementResponse;
import com.example.resourcemanagement.dto.project.ProjectResponse;
import com.example.resourcemanagement.dto.project.ProjectSummaryResponse;
import com.example.resourcemanagement.entity.Project;
import com.example.resourcemanagement.entity.ProjectRequirement;
import org.springframework.stereotype.Component;
import java.util.List;

@Component
public class ProjectMapper {
    public ProjectSummaryResponse toSummary(Project project) {
        return new ProjectSummaryResponse(project.getId(), project.getCode(), project.getName(),
                project.getStartDate(), project.getEndDate(), project.getStatus());
    }

    public ProjectResponse toResponse(Project project, List<ProjectRequirement> requirements) {
        return new ProjectResponse(project.getId(), project.getCode(), project.getName(), project.getDescription(),
                project.getStartDate(), project.getEndDate(), project.getStatus(),
                requirements.stream().map(this::toRequirementResponse).toList());
    }

    public ProjectRequirementResponse toRequirementResponse(ProjectRequirement requirement) {
        return new ProjectRequirementResponse(requirement.getId(), requirement.getSkill().getId(),
                requirement.getSkill().getName(), requirement.getSkill().getCategory(),
                requirement.getMinimumProficiency(), requirement.getRequiredCount());
    }
}
