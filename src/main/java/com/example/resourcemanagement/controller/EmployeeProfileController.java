package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.employee.EmployeeProfileUpdateRequest;
import com.example.resourcemanagement.dto.employee.EmployeeResponse;
import com.example.resourcemanagement.security.UserPrincipal;
import com.example.resourcemanagement.service.employee.EmployeeManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/employee/profile")
@Tag(name = "Employee self-service")
public class EmployeeProfileController {
    private final EmployeeManagementService employeeManagementService;

    public EmployeeProfileController(EmployeeManagementService employeeManagementService) {
        this.employeeManagementService = employeeManagementService;
    }

    @GetMapping
    @Operation(summary = "Get the authenticated employee's profile")
    public EmployeeResponse ownProfile(@AuthenticationPrincipal UserPrincipal principal) {
        return employeeManagementService.ownProfile(principal.id());
    }

    @PutMapping
    @Operation(summary = "Update the authenticated employee's first and last name")
    public EmployeeResponse updateOwnProfile(@AuthenticationPrincipal UserPrincipal principal,
                                             @Valid @RequestBody EmployeeProfileUpdateRequest request) {
        return employeeManagementService.updateOwnProfile(principal.id(), request);
    }
}
