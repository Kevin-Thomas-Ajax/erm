package com.example.resourcemanagement.dto.skill;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SkillCreateRequest(
        @NotBlank @Size(max = 120) String name,
        @Size(max = 100) String category) {
}
