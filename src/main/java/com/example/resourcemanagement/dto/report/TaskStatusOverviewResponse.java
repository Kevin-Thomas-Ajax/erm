package com.example.resourcemanagement.dto.report;

import java.util.List;

public record TaskStatusOverviewResponse(long totalTasks, long completedTasks,
                                        long outstandingTasks, List<StatusCountResponse> byStatus) {
}
