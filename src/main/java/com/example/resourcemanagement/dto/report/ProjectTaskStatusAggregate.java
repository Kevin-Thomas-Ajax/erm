package com.example.resourcemanagement.dto.report;

import com.example.resourcemanagement.entity.TaskStatus;

public record ProjectTaskStatusAggregate(Long projectId, String projectCode, String projectName,
                                         TaskStatus status, long count) {
}
