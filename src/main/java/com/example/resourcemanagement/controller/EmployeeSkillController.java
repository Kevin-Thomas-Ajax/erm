package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.skill.EmployeeSkillResponse;
import com.example.resourcemanagement.dto.skill.UpdateEmployeeSkillsRequest;
import com.example.resourcemanagement.security.UserPrincipal;
import com.example.resourcemanagement.service.skill.SkillManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/employee/skills")
@Tag(name = "Employee self-service")
public class EmployeeSkillController {
    private final SkillManagementService skillManagementService;

    public EmployeeSkillController(SkillManagementService skillManagementService) {
        this.skillManagementService = skillManagementService;
    }

    @GetMapping
    @Operation(summary = "Get skills for the authenticated employee")
    public List<EmployeeSkillResponse> ownSkills(@AuthenticationPrincipal UserPrincipal principal) {
        return skillManagementService.ownSkills(principal.id());
    }

    @PutMapping
    @Operation(summary = "Add skills or update proficiency for the authenticated employee")
    public List<EmployeeSkillResponse> updateOwnSkills(@AuthenticationPrincipal UserPrincipal principal,
                                                       @Valid @RequestBody UpdateEmployeeSkillsRequest request) {
        return skillManagementService.updateOwnSkills(principal.id(), request);
    }
}
