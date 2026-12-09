package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.allocation.AllocationEndRequest;
import com.example.resourcemanagement.dto.allocation.AllocationRequest;
import com.example.resourcemanagement.dto.allocation.AllocationResponse;
import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.entity.AllocationStatus;
import com.example.resourcemanagement.service.allocation.AllocationManagementService;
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
@RequestMapping("/api/manager")
@Tag(name = "Manager resource allocation")
public class ManagerAllocationController {
    private final AllocationManagementService allocationManagementService;

    public ManagerAllocationController(AllocationManagementService allocationManagementService) {
        this.allocationManagementService = allocationManagementService;
    }

    @PostMapping("/allocations")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Allocate an employee to a project")
    public AllocationResponse create(@Valid @RequestBody AllocationRequest request) {
        return allocationManagementService.create(request);
    }

    @GetMapping("/allocations")
    @Operation(summary = "List and filter allocations")
    public PageResponse<AllocationResponse> list(
            @RequestParam(required = false) Long employeeId,
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) AllocationStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @PageableDefault(size = 20, sort = "id") Pageable pageable) {
        return allocationManagementService.list(employeeId, projectId, status, fromDate, toDate, pageable);
    }

    @GetMapping("/allocations/{id}")
    @Operation(summary = "Retrieve one allocation")
    public AllocationResponse getById(@PathVariable Long id) {
        return allocationManagementService.getById(id);
    }

    @PutMapping("/allocations/{id}")
    @Operation(summary = "Update an active allocation")
    public AllocationResponse update(@PathVariable Long id, @Valid @RequestBody AllocationRequest request) {
        return allocationManagementService.update(id, request);
    }

    @PostMapping("/allocations/{id}/end")
    @Operation(summary = "End an active allocation and preserve its history")
    public AllocationResponse end(@PathVariable Long id, @Valid @RequestBody AllocationEndRequest request) {
        return allocationManagementService.end(id, request);
    }

    @PostMapping("/allocations/{id}/cancel")
    @Operation(summary = "Cancel an active allocation")
    public AllocationResponse cancel(@PathVariable Long id) {
        return allocationManagementService.cancel(id);
    }

    @GetMapping("/projects/{projectId}/allocations")
    @Operation(summary = "List allocations for a project")
    public PageResponse<AllocationResponse> forProject(@PathVariable Long projectId,
            @PageableDefault(size = 20, sort = "id") Pageable pageable) {
        return allocationManagementService.forProject(projectId, pageable);
    }

    @GetMapping("/employees/{employeeId}/allocations")
    @Operation(summary = "List allocations for an employee")
    public PageResponse<AllocationResponse> forEmployee(@PathVariable Long employeeId,
            @PageableDefault(size = 20, sort = "id") Pageable pageable) {
        return allocationManagementService.forEmployee(employeeId, pageable);
    }
}
