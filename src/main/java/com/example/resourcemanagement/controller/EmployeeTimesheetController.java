package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.dto.timesheet.TimesheetCreateRequest;
import com.example.resourcemanagement.dto.timesheet.TimesheetResponse;
import com.example.resourcemanagement.dto.timesheet.TimesheetSummaryResponse;
import com.example.resourcemanagement.dto.timesheet.TimesheetUpdateRequest;
import com.example.resourcemanagement.security.UserPrincipal;
import com.example.resourcemanagement.service.timesheet.TimesheetManagementService;
import com.example.resourcemanagement.service.timesheet.TimesheetWriteResult;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/employee/timesheets")
@Tag(name = "Employee timesheets")
public class EmployeeTimesheetController {
    private final TimesheetManagementService service;

    public EmployeeTimesheetController(TimesheetManagementService service) {
        this.service = service;
    }

    @PostMapping
    @Operation(summary = "Log hours or update the entry for the same task and work date")
    public ResponseEntity<TimesheetResponse> submit(@AuthenticationPrincipal UserPrincipal principal,
                                                     @Valid @RequestBody TimesheetCreateRequest request) {
        TimesheetWriteResult result = service.submit(principal.id(), request);
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK).body(result.response());
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update hours and notes on one of your own timesheet entries")
    public TimesheetResponse update(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id,
                                    @Valid @RequestBody TimesheetUpdateRequest request) {
        return service.updateOwn(principal.id(), id, request);
    }

    @GetMapping
    @Operation(summary = "List your timesheets with optional project, task, and date filters")
    public PageResponse<TimesheetResponse> list(@AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) Long taskId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @PageableDefault(size = 20, sort = "workDate") Pageable pageable) {
        return service.ownList(principal.id(), projectId, taskId, fromDate, toDate, pageable);
    }

    @GetMapping("/summary")
    @Operation(summary = "Summarize your timesheet hours by day and Monday-to-Sunday week")
    public TimesheetSummaryResponse summary(@AuthenticationPrincipal UserPrincipal principal,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return service.ownSummary(principal.id(), fromDate, toDate);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve one of your own timesheet entries")
    public TimesheetResponse get(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return service.ownGet(principal.id(), id);
    }
}
