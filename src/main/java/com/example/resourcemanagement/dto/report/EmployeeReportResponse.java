package com.example.resourcemanagement.dto.report;

import com.example.resourcemanagement.dto.timesheet.DailyHoursResponse;
import com.example.resourcemanagement.dto.timesheet.WeeklyHoursResponse;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record EmployeeReportResponse(Long employeeId, String employeeCode, String firstName, String lastName,
                                     LocalDate fromDate, LocalDate toDate, LocalDate reportDate,
                                     BigDecimal approvedLoggedHours,
                                     List<DailyHoursResponse> dailyHours,
                                     List<WeeklyHoursResponse> weeklyHours,
                                     List<MonthlyHoursResponse> monthlyHours,
                                     List<ProjectHoursResponse> projectHours,
                                     long assignedTaskCount, long completedTaskCount,
                                     List<AllocationDetailResponse> activeAllocations) {
}
