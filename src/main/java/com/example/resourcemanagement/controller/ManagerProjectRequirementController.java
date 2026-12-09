package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.project.ProjectRequirementRequest;
import com.example.resourcemanagement.dto.project.ProjectRequirementResponse;
import com.example.resourcemanagement.service.project.ProjectManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;

@RestController
@RequestMapping("/api/manager/projects/{projectId}/requirements")
@Tag(name = "Manager project skill requirements")
public class ManagerProjectRequirementController {
    private final ProjectManagementService projectManagementService;

    public ManagerProjectRequirementController(ProjectManagementService projectManagementService) {
        this.projectManagementService = projectManagementService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Add a required skill to a project")
    public ProjectRequirementResponse add(@PathVariable Long projectId,
                                          @Valid @RequestBody ProjectRequirementRequest request) {
        return projectManagementService.addRequirement(projectId, request);
    }

    @GetMapping
    @Operation(summary = "List a project's skill requirements")
    public List<ProjectRequirementResponse> list(@PathVariable Long projectId) {
        return projectManagementService.getRequirements(projectId);
    }

    @PutMapping("/{requirementId}")
    @Operation(summary = "Update a project's required skill, proficiency, or headcount")
    public ProjectRequirementResponse update(@PathVariable Long projectId, @PathVariable Long requirementId,
                                             @Valid @RequestBody ProjectRequirementRequest request) {
        return projectManagementService.updateRequirement(projectId, requirementId, request);
    }

    @DeleteMapping("/{requirementId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Remove a project skill requirement")
    public void remove(@PathVariable Long projectId, @PathVariable Long requirementId) {
        projectManagementService.removeRequirement(projectId, requirementId);
    }
}
