package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.dto.project.ProjectCreateRequest;
import com.example.resourcemanagement.dto.project.ProjectResponse;
import com.example.resourcemanagement.dto.project.ProjectSummaryResponse;
import com.example.resourcemanagement.dto.project.ProjectUpdateRequest;
import com.example.resourcemanagement.entity.ProjectStatus;
import com.example.resourcemanagement.service.project.ProjectManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/manager/projects")
@Tag(name = "Manager project management")
public class ManagerProjectController {
    private final ProjectManagementService projectManagementService;

    public ManagerProjectController(ProjectManagementService projectManagementService) {
        this.projectManagementService = projectManagementService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a planned project")
    public ProjectResponse create(@Valid @RequestBody ProjectCreateRequest request) {
        return projectManagementService.create(request);
    }

    @GetMapping
    @Operation(summary = "List projects with optional name and status filters")
    public PageResponse<ProjectSummaryResponse> list(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) ProjectStatus status,
            @PageableDefault(size = 20, sort = "name") Pageable pageable) {
        return projectManagementService.list(name, status, pageable);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve project details and skill requirements")
    public ProjectResponse getById(@PathVariable Long id) {
        return projectManagementService.getById(id);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a project and its lifecycle status")
    public ProjectResponse update(@PathVariable Long id, @Valid @RequestBody ProjectUpdateRequest request) {
        return projectManagementService.update(id, request);
    }
}
