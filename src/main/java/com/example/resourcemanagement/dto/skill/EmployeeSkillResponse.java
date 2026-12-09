package com.example.resourcemanagement.dto.skill;

public record EmployeeSkillResponse(
        Long skillId,
        String skillName,
        String category,
        int proficiencyLevel) {
}
