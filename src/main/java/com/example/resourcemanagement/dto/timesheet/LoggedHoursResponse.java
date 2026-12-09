package com.example.resourcemanagement.dto.timesheet;

import java.math.BigDecimal;

public record LoggedHoursResponse(String scope, Long scopeId, BigDecimal totalHours, long entryCount) {
}
