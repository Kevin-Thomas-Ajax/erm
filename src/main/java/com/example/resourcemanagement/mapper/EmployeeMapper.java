package com.example.resourcemanagement.mapper;

import com.example.resourcemanagement.dto.employee.EmployeeResponse;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.User;
import org.springframework.stereotype.Component;

@Component
public class EmployeeMapper {
    public EmployeeResponse toResponse(Employee employee) {
        User user = employee.getUser();
        return new EmployeeResponse(
                employee.getId(),
                employee.getEmployeeCode(),
                employee.getFirstName(),
                employee.getLastName(),
                employee.getJobTitle(),
                employee.getDepartment(),
                employee.getHireDate(),
                user == null ? null : user.getId(),
                user == null ? null : user.getUsername(),
                user == null ? null : user.getEmail());
    }
}
