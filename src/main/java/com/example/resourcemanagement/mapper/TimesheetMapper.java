package com.example.resourcemanagement.mapper;

import com.example.resourcemanagement.dto.timesheet.TimesheetResponse;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.Project;
import com.example.resourcemanagement.entity.Task;
import com.example.resourcemanagement.entity.Timesheet;
import org.springframework.stereotype.Component;

@Component
public class TimesheetMapper {
    public TimesheetResponse toResponse(Timesheet timesheet) {
        Employee employee = timesheet.getEmployee();
        Task task = timesheet.getTask();
        Project project = task.getProject();
        return new TimesheetResponse(timesheet.getId(), employee.getId(), employee.getEmployeeCode(),
                employee.getFirstName() + " " + employee.getLastName(), task.getId(), task.getTitle(),
                project.getId(), project.getCode(), project.getName(), timesheet.getWorkDate(),
                timesheet.getWorkingHours(), timesheet.getNotes(), timesheet.getStatus(), timesheet.getSubmittedAt());
    }
}
