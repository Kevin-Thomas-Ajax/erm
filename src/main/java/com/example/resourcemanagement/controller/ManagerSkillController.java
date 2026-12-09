package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.skill.SkillCreateRequest;
import com.example.resourcemanagement.dto.skill.SkillResponse;
import com.example.resourcemanagement.dto.skill.SkillUpdateRequest;
import com.example.resourcemanagement.service.skill.SkillManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/manager/skills")
@Tag(name = "Manager skill catalogue")
public class ManagerSkillController {
    private final SkillManagementService skillManagementService;

    public ManagerSkillController(SkillManagementService skillManagementService) {
        this.skillManagementService = skillManagementService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Add a skill to the catalogue")
    public SkillResponse create(@Valid @RequestBody SkillCreateRequest request) {
        return skillManagementService.create(request);
    }

    @GetMapping
    @Operation(summary = "List catalogue skills, including inactive entries")
    public List<SkillResponse> list() {
        return skillManagementService.listAll();
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a catalogue skill or its active state")
    public SkillResponse update(@PathVariable Long id, @Valid @RequestBody SkillUpdateRequest request) {
        return skillManagementService.update(id, request);
    }
}
