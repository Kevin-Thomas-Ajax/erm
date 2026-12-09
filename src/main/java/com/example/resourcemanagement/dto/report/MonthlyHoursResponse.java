package com.example.resourcemanagement.dto.report;

import java.math.BigDecimal;

public record MonthlyHoursResponse(int year, int month, BigDecimal totalHours) {
}
