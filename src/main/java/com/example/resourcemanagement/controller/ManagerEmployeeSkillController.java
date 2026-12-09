package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.skill.EmployeeSkillResponse;
import com.example.resourcemanagement.dto.skill.UpdateEmployeeSkillsRequest;
import com.example.resourcemanagement.service.skill.SkillManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/manager/employees/{employeeId}/skills")
@Tag(name = "Manager employee skill management")
public class ManagerEmployeeSkillController {
    private final SkillManagementService skillManagementService;

    public ManagerEmployeeSkillController(SkillManagementService skillManagementService) {
        this.skillManagementService = skillManagementService;
    }

    @GetMapping
    @Operation(summary = "Get skills assigned to an employee")
    public List<EmployeeSkillResponse> getEmployeeSkills(@PathVariable Long employeeId) {
        return skillManagementService.skillsForEmployee(employeeId);
    }

    @PutMapping
    @Operation(summary = "Add employee skills or update their proficiency levels")
    public List<EmployeeSkillResponse> updateEmployeeSkills(@PathVariable Long employeeId,
                                                             @Valid @RequestBody UpdateEmployeeSkillsRequest request) {
        return skillManagementService.updateEmployeeSkills(employeeId, request);
    }
}
