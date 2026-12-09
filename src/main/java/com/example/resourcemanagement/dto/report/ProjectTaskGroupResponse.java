package com.example.resourcemanagement.dto.report;

import java.util.List;

public record ProjectTaskGroupResponse(Long projectId, String projectCode, String projectName,
                                       long totalTasks, List<StatusCountResponse> tasksByStatus) {
}
