package com.example.resourcemanagement.dto.employee;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record EmployeeUpdateRequest(
        @NotBlank @Size(max = 40) String employeeCode,
        @NotBlank @Size(max = 100) String firstName,
        @NotBlank @Size(max = 100) String lastName,
        @Size(max = 120) String jobTitle,
        @Size(max = 120) String department,
        LocalDate hireDate) {
}
