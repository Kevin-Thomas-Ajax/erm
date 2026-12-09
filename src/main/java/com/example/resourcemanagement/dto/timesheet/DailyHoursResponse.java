package com.example.resourcemanagement.dto.timesheet;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DailyHoursResponse(LocalDate workDate, BigDecimal totalHours) {
}
