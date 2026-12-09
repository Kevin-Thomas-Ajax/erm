package com.example.resourcemanagement.dto.project;

public record ProjectRequirementResponse(Long id, Long skillId, String skillName, String category,
                                         Integer minimumProficiency, Integer requiredCount) {
}
