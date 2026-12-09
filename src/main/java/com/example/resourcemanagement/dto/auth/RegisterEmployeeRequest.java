package com.example.resourcemanagement.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record RegisterEmployeeRequest(
        @NotBlank @Size(min = 3, max = 254)
        @Pattern(regexp = "^[A-Za-z0-9._@+-]+$") String username,
        @NotBlank @Size(max = 254)
        @Pattern(regexp = "^[A-Za-z0-9]+([._+-][A-Za-z0-9]+)*@[A-Za-z0-9]+(-[A-Za-z0-9]+)*([.][A-Za-z0-9]+(-[A-Za-z0-9]+)*)+$") String email,
        @NotBlank @Size(min = 12, max = 72) String password,
        @NotBlank @Size(max = 40) String employeeCode,
        @NotBlank @Size(max = 100) String firstName,
        @NotBlank @Size(max = 100) String lastName,
        @Size(max = 120) String jobTitle,
        @Size(max = 120) String department,
        LocalDate hireDate) {
}
