package com.example.resourcemanagement.mapper;

import com.example.resourcemanagement.dto.allocation.AllocationResponse;
import com.example.resourcemanagement.entity.Allocation;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.Project;
import org.springframework.stereotype.Component;

@Component
public class AllocationMapper {
    public AllocationResponse toResponse(Allocation allocation) {
        Employee employee = allocation.getEmployee();
        Project project = allocation.getProject();
        return new AllocationResponse(allocation.getId(), employee.getId(), employee.getEmployeeCode(),
                employee.getFirstName(), employee.getLastName(), project.getId(), project.getCode(),
                project.getName(), project.getStatus(), allocation.getAllocationPercentage(),
                allocation.getStartDate(), allocation.getEndDate(), allocation.getStatus());
    }
}
