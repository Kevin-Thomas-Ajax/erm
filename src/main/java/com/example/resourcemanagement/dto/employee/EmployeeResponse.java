package com.example.resourcemanagement.dto.employee;

import java.time.LocalDate;

public record EmployeeResponse(
        Long id,
        String employeeCode,
        String firstName,
        String lastName,
        String jobTitle,
        String department,
        LocalDate hireDate,
        Long userId,
        String username,
        String email) {
}
