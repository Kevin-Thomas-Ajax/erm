package com.example.resourcemanagement.dto.skill;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public record UpdateEmployeeSkillsRequest(@NotEmpty List<@Valid EmployeeSkillEntryRequest> skills) {
}
