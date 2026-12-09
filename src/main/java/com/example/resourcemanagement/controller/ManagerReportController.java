package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.dto.report.*;
import com.example.resourcemanagement.entity.TaskStatus;
import com.example.resourcemanagement.service.report.ReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/manager/reports")
@Tag(name = "Manager reports and analytics")
public class ManagerReportController {
    private final ReportService reportService;

    public ManagerReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/dashboard")
    @Operation(summary = "Get employee, project, task, logged-hour, and resource-capacity metrics")
    public DashboardResponse dashboard(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return reportService.dashboard(fromDate, toDate, date);
    }

    @GetMapping("/utilization")
    @Operation(summary = "List employee allocation utilization on a date, optionally scoped to one project")
    public List<ResourceUtilizationResponse> utilization(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) String category) {
        return reportService.utilization(date, projectId, category);
    }

    @GetMapping("/utilization/employees/{employeeId}")
    @Operation(summary = "Get one employee's allocation utilization on a date")
    public ResourceUtilizationResponse employeeUtilization(@PathVariable Long employeeId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) Long projectId) {
        return reportService.employeeUtilization(employeeId, date, projectId);
    }

    @GetMapping("/utilization/underallocated")
    @Operation(summary = "List employees with active allocation below 100 percent")
    public List<ResourceUtilizationResponse> underallocated(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) Long projectId) {
        return reportService.utilization(date, projectId, "UNDERALLOCATED");
    }

    @GetMapping("/utilization/fully-allocated")
    @Operation(summary = "List employees with exactly 100 percent active allocation")
    public List<ResourceUtilizationResponse> fullyAllocated(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) Long projectId) {
        return reportService.utilization(date, projectId, "FULLY_ALLOCATED");
    }

    @GetMapping("/utilization/unallocated")
    @Operation(summary = "List employees with no active allocation on the selected date")
    public List<ResourceUtilizationResponse> unallocated(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return reportService.utilization(date, null, "NO_ACTIVE_ALLOCATIONS");
    }

    @GetMapping("/utilization/projects")
    @Operation(summary = "Show project allocation distribution on the selected date")
    public List<ProjectAllocationDistributionResponse> projectUtilization(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return reportService.projectUtilization(date);
    }

    @GetMapping("/projects/hours")
    @Operation(summary = "List approved logged hours grouped by project for an inclusive date range")
    public List<ProjectHoursResponse> projectHours(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return reportService.projectHours(fromDate, toDate);
    }

    @GetMapping("/projects/{projectId}")
    @Operation(summary = "Summarize project tasks, assignees, active allocations, and approved hours")
    public ProjectReportResponse project(@PathVariable Long projectId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return reportService.projectReport(projectId, date, fromDate, toDate);
    }

    @GetMapping("/projects/{projectId}/activity")
    @Operation(summary = "Summarize approved timesheet activity within an inclusive date range")
    public ProjectActivityResponse projectActivity(@PathVariable Long projectId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return reportService.projectActivity(projectId, fromDate, toDate);
    }

    @GetMapping("/employees/{employeeId}")
    @Operation(summary = "Summarize employee hours, assigned tasks, and active allocations")
    public EmployeeReportResponse employee(@PathVariable Long employeeId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return reportService.employeeReport(employeeId, fromDate, toDate, date);
    }

    @GetMapping("/tasks/status-counts")
    @Operation(summary = "Count tasks by status, optionally for one project")
    public TaskStatusOverviewResponse taskStatusCounts(@RequestParam(required = false) Long projectId) {
        return reportService.taskStatusOverview(projectId);
    }

    @GetMapping("/tasks/by-project")
    @Operation(summary = "Group task counts by project and task status")
    public List<ProjectTaskGroupResponse> tasksByProject() {
        return reportService.taskGroupsByProject();
    }

    @GetMapping("/tasks")
    @Operation(summary = "List task reports with actual approved hours and date-range activity")
    public PageResponse<TaskReportResponse> tasks(@RequestParam(required = false) Long projectId,
            @RequestParam(required = false) TaskStatus status,
            @RequestParam(required = false) Boolean hasActivity,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @PageableDefault(size = 20, sort = "id") Pageable pageable) {
        return reportService.taskReport(projectId, status, fromDate, toDate, hasActivity, pageable);
    }
}
