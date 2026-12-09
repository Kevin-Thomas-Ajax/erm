package com.example.resourcemanagement.dto.task;

import com.example.resourcemanagement.entity.TaskStatus;
import java.time.LocalDate;

public record TaskResponse(Long id, Long projectId, String projectCode, String projectName,
                           Long assigneeId, String assigneeEmployeeCode, String assigneeName,
                           String title, String description, LocalDate dueDate,
                           TaskStatus status, Integer progressPercent) {
}
