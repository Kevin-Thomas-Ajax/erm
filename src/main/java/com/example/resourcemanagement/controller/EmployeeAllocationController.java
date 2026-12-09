package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.allocation.AllocationResponse;
import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.security.UserPrincipal;
import com.example.resourcemanagement.service.allocation.AllocationManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/employee/allocations")
@Tag(name = "Employee allocations")
public class EmployeeAllocationController {
    private final AllocationManagementService allocationManagementService;

    public EmployeeAllocationController(AllocationManagementService allocationManagementService) {
        this.allocationManagementService = allocationManagementService;
    }

    @GetMapping
    @Operation(summary = "List the authenticated employee's allocations and project details")
    public PageResponse<AllocationResponse> ownAllocations(@AuthenticationPrincipal UserPrincipal principal,
            @PageableDefault(size = 20, sort = "id") Pageable pageable) {
        return allocationManagementService.ownAllocations(principal.id(), pageable);
    }
}
