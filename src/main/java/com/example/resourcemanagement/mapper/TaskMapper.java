package com.example.resourcemanagement.mapper;

import com.example.resourcemanagement.dto.task.TaskResponse;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.Project;
import com.example.resourcemanagement.entity.Task;
import org.springframework.stereotype.Component;

@Component
public class TaskMapper {
    public TaskResponse toResponse(Task task) {
        Project project = task.getProject();
        Employee assignee = task.getAssignee();
        return new TaskResponse(task.getId(), project.getId(), project.getCode(), project.getName(),
                assignee == null ? null : assignee.getId(),
                assignee == null ? null : assignee.getEmployeeCode(),
                assignee == null ? null : assignee.getFirstName() + " " + assignee.getLastName(),
                task.getTitle(), task.getDescription(), task.getDueDate(), task.getStatus(), task.getProgressPercent());
    }
}
