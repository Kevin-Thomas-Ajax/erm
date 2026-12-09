package com.example.resourcemanagement.dto.report;

import java.math.BigDecimal;

public record ProjectHoursResponse(Long projectId, String projectCode, String projectName, BigDecimal totalHours) {
}
