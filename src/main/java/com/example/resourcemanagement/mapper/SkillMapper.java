package com.example.resourcemanagement.mapper;

import com.example.resourcemanagement.dto.skill.EmployeeSkillResponse;
import com.example.resourcemanagement.dto.skill.SkillResponse;
import com.example.resourcemanagement.entity.EmployeeSkill;
import com.example.resourcemanagement.entity.Skill;
import org.springframework.stereotype.Component;

@Component
public class SkillMapper {
    public SkillResponse toResponse(Skill skill) {
        return new SkillResponse(skill.getId(), skill.getName(), skill.getCategory(), skill.isActive());
    }

    public EmployeeSkillResponse toEmployeeSkillResponse(EmployeeSkill employeeSkill) {
        Skill skill = employeeSkill.getSkill();
        return new EmployeeSkillResponse(skill.getId(), skill.getName(), skill.getCategory(),
                employeeSkill.getProficiencyLevel());
    }
}
