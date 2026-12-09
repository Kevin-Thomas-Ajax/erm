package com.example.resourcemanagement.dto.report;

import java.math.BigDecimal;

public record TaskHoursAggregate(Long taskId, BigDecimal totalHours) {
}
