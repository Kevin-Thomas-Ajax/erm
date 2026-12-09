package com.example.resourcemanagement.dto.timesheet;

import java.math.BigDecimal;
import java.time.LocalDate;

public record WeeklyHoursResponse(LocalDate weekStart, LocalDate weekEnd, BigDecimal totalHours) {
}
