package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.auth.RegisterEmployeeRequest;
import com.example.resourcemanagement.dto.employee.EmployeeResponse;
import com.example.resourcemanagement.dto.employee.EmployeeUpdateRequest;
import com.example.resourcemanagement.service.employee.EmployeeManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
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
@RequestMapping("/api/manager/employees")
@Tag(name = "Manager employee management")
public class ManagerEmployeeController {
    private final EmployeeManagementService employeeManagementService;

    public ManagerEmployeeController(EmployeeManagementService employeeManagementService) {
        this.employeeManagementService = employeeManagementService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create an employee and EMPLOYEE login account")
    public EmployeeResponse create(@Valid @RequestBody RegisterEmployeeRequest request) {
        return employeeManagementService.create(request);
    }

    @GetMapping
    @Operation(summary = "Get a paginated employee directory")
    public Page<EmployeeResponse> list(
            @PageableDefault(size = 20, sort = {"lastName", "firstName"}) Pageable pageable) {
        return employeeManagementService.list(pageable);
    }

    @GetMapping("/search")
    @Operation(summary = "Search employees by first name, last name, or account email")
    public Page<EmployeeResponse> search(
            @RequestParam(name = "q", required = false) String query,
            @PageableDefault(size = 20, sort = {"lastName", "firstName"}) Pageable pageable) {
        return employeeManagementService.search(query, pageable);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get an employee by ID")
    public EmployeeResponse getById(@PathVariable Long id) {
        return employeeManagementService.getById(id);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update employee profile and employment details")
    public EmployeeResponse update(@PathVariable Long id, @Valid @RequestBody EmployeeUpdateRequest request) {
        return employeeManagementService.update(id, request);
    }
}
