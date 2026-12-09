package com.example.resourcemanagement.dto.report;

import com.example.resourcemanagement.entity.TaskStatus;

public record TaskStatusAggregate(TaskStatus status, long count) {
}
