package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.dto.task.TaskAssignmentRequest;
import com.example.resourcemanagement.dto.task.TaskCreateRequest;
import com.example.resourcemanagement.dto.task.TaskResponse;
import com.example.resourcemanagement.dto.task.TaskUpdateRequest;
import com.example.resourcemanagement.entity.TaskStatus;
import com.example.resourcemanagement.service.task.TaskManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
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
import java.time.LocalDate;

@RestController
@RequestMapping("/api/manager/tasks")
@Tag(name = "Manager task management")
public class ManagerTaskController {
    private final TaskManagementService taskManagementService;

    public ManagerTaskController(TaskManagementService taskManagementService) {
        this.taskManagementService = taskManagementService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a task under a project with optional validated assignment")
    public TaskResponse create(@Valid @RequestBody TaskCreateRequest request) {
        return taskManagementService.create(request);
    }

    @GetMapping
    @Operation(summary = "List and filter project tasks")
    public PageResponse<TaskResponse> list(
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) Long assigneeId,
            @RequestParam(required = false) TaskStatus status,
            @RequestParam(required = false) String title,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dueFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dueTo,
            @PageableDefault(size = 20, sort = "id") Pageable pageable) {
        return taskManagementService.list(projectId, assigneeId, status, title, dueFrom, dueTo, pageable);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve task details")
    public TaskResponse getById(@PathVariable Long id) {
        return taskManagementService.getById(id);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update task details while preserving its status and progress")
    public TaskResponse update(@PathVariable Long id, @Valid @RequestBody TaskUpdateRequest request) {
        return taskManagementService.update(id, request);
    }

    @PostMapping("/{id}/assignment")
    @Operation(summary = "Assign or reassign a task to an employee")
    public TaskResponse assign(@PathVariable Long id, @Valid @RequestBody TaskAssignmentRequest request) {
        return taskManagementService.assign(id, request);
    }

    @PostMapping("/{id}/complete")
    @Operation(summary = "Complete a task as Manager")
    public TaskResponse complete(@PathVariable Long id) {
        return taskManagementService.complete(id);
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Cancel a task as Manager")
    public TaskResponse cancel(@PathVariable Long id) {
        return taskManagementService.cancel(id);
    }
}
