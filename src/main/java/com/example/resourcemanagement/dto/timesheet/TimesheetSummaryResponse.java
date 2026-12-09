package com.example.resourcemanagement.dto.timesheet;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record TimesheetSummaryResponse(LocalDate fromDate, LocalDate toDate, BigDecimal totalHours,
                                       List<DailyHoursResponse> dailyTotals,
                                       List<WeeklyHoursResponse> weeklyTotals) {
}
