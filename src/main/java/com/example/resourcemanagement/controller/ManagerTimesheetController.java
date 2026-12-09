package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.dto.timesheet.LoggedHoursResponse;
import com.example.resourcemanagement.dto.timesheet.TimesheetResponse;
import com.example.resourcemanagement.service.timesheet.TimesheetManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/manager")
@Tag(name = "Manager timesheets")
public class ManagerTimesheetController {
    private final TimesheetManagementService service;

    public ManagerTimesheetController(TimesheetManagementService service) {
        this.service = service;
    }

    @GetMapping("/timesheets")
    @Operation(summary = "List all timesheets with employee, project, task, and date filters")
    public PageResponse<TimesheetResponse> list(@RequestParam(required = false) Long employeeId,
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) Long taskId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @PageableDefault(size = 20, sort = "workDate") Pageable pageable) {
        return service.managerList(employeeId, projectId, taskId, fromDate, toDate, pageable);
    }

    @GetMapping("/timesheets/{id}")
    @Operation(summary = "Retrieve a timesheet entry")
    public TimesheetResponse get(@PathVariable Long id) {
        return service.managerGet(id);
    }

    @GetMapping("/employees/{employeeId}/timesheets")
    @Operation(summary = "View an employee's timesheet history")
    public PageResponse<TimesheetResponse> employeeHistory(@PathVariable Long employeeId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @PageableDefault(size = 20, sort = "workDate") Pageable pageable) {
        return service.employeeHistory(employeeId, fromDate, toDate, pageable);
    }

    @GetMapping("/timesheets/projects/{projectId}/hours")
    @Operation(summary = "View approved logged-hour totals for a project")
    public LoggedHoursResponse projectHours(@PathVariable Long projectId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return service.projectHours(projectId, fromDate, toDate);
    }

    @GetMapping("/timesheets/tasks/{taskId}/hours")
    @Operation(summary = "View approved logged-hour totals for a task")
    public LoggedHoursResponse taskHours(@PathVariable Long taskId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return service.taskHours(taskId, fromDate, toDate);
    }
}
