package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.dto.task.TaskProgressRequest;
import com.example.resourcemanagement.dto.task.TaskResponse;
import com.example.resourcemanagement.entity.TaskStatus;
import com.example.resourcemanagement.security.UserPrincipal;
import com.example.resourcemanagement.service.task.TaskManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/employee/tasks")
@Tag(name = "Employee task self-service")
public class EmployeeTaskController {
    private final TaskManagementService taskManagementService;

    public EmployeeTaskController(TaskManagementService taskManagementService) {
        this.taskManagementService = taskManagementService;
    }

    @GetMapping
    @Operation(summary = "List the authenticated employee's assigned tasks")
    public PageResponse<TaskResponse> list(@AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) TaskStatus status,
            @PageableDefault(size = 20, sort = "id") Pageable pageable) {
        return taskManagementService.ownTasks(principal.id(), projectId, status, pageable);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve one of the authenticated employee's assigned tasks")
    public TaskResponse getById(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return taskManagementService.ownTask(principal.id(), id);
    }

    @PutMapping("/{id}/progress")
    @Operation(summary = "Update progress and permitted status for the authenticated employee's task")
    public TaskResponse updateProgress(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id,
                                       @Valid @RequestBody TaskProgressRequest request) {
        return taskManagementService.updateOwnProgress(principal.id(), id, request);
    }
}
