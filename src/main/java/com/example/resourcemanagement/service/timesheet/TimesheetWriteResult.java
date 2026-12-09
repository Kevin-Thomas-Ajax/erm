package com.example.resourcemanagement.service.timesheet;

import com.example.resourcemanagement.dto.timesheet.TimesheetResponse;

public record TimesheetWriteResult(TimesheetResponse response, boolean created) {
}
