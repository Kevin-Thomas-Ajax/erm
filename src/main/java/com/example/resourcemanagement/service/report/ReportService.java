package com.example.resourcemanagement.service.report;

import com.example.resourcemanagement.dto.report.*;
import com.example.resourcemanagement.dto.timesheet.DailyHoursResponse;
import com.example.resourcemanagement.dto.timesheet.WeeklyHoursResponse;
import com.example.resourcemanagement.entity.*;
import com.example.resourcemanagement.exception.ResourceNotFoundException;
import com.example.resourcemanagement.repository.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ReportService {
    private static final BigDecimal ZERO_PERCENT = new BigDecimal("0.00");
    private static final BigDecimal FULL_PERCENT = new BigDecimal("100.00");
    private final EmployeeRepository employeeRepository;
    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;
    private final AllocationRepository allocationRepository;
    private final TimesheetRepository timesheetRepository;

    public ReportService(EmployeeRepository employeeRepository, ProjectRepository projectRepository,
                         TaskRepository taskRepository, AllocationRepository allocationRepository,
                         TimesheetRepository timesheetRepository) {
        this.employeeRepository = employeeRepository;
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.allocationRepository = allocationRepository;
        this.timesheetRepository = timesheetRepository;
    }

    @Transactional(readOnly = true)
    public DashboardResponse dashboard(LocalDate fromDate, LocalDate toDate, LocalDate reportDate) {
        requireRange(fromDate, toDate);
        Objects.requireNonNull(reportDate, "reportDate is required");
        long employees = employeeRepository.count();
        BigDecimal activeCapacity = allocationRepository.sumActiveOnDate(reportDate);
        BigDecimal utilization = employees == 0 ? ZERO_PERCENT
                : activeCapacity.divide(BigDecimal.valueOf(employees), 2, RoundingMode.HALF_UP);
        List<StatusCountResponse> taskCounts = taskStatusCounts(taskRepository.countByStatusForProject(null));
        return new DashboardResponse(employees, employeeRepository.countByUser_EnabledTrue(),
                projectRepository.count(), projectRepository.countByStatus(ProjectStatus.ACTIVE),
                projectRepository.countByStatus(ProjectStatus.PLANNED), projectRepository.countByStatus(ProjectStatus.COMPLETED),
                projectRepository.countByStatus(ProjectStatus.CANCELLED), taskRepository.count(), taskCounts,
                fromDate, toDate, zeroIfNull(timesheetRepository.sumApprovedHoursBetween(fromDate, toDate)),
                allocationRepository.countDistinctActiveEmployeesOnDate(reportDate), utilization);
    }

    @Transactional(readOnly = true)
    public List<ResourceUtilizationResponse> utilization(LocalDate reportDate, Long projectId, String category) {
        Objects.requireNonNull(reportDate, "date is required");
        validateCategory(category);
        List<Allocation> active = allocationRepository.findActiveOnDate(reportDate, projectId);
        Map<Long, List<Allocation>> byEmployee = active.stream()
                .collect(Collectors.groupingBy(a -> a.getEmployee().getId(), LinkedHashMap::new, Collectors.toList()));
        Map<Long, BigDecimal> totals = allocationRepository.sumActiveByEmployeeOnDate(reportDate, projectId).stream()
                .collect(Collectors.toMap(EmployeeAllocationTotal::employeeId, EmployeeAllocationTotal::totalPercentage));
        List<ResourceUtilizationResponse> result = new ArrayList<>();
        for (Employee employee : employeeRepository.findAll()) {
            List<Allocation> allocations = byEmployee.getOrDefault(employee.getId(), List.of());
            BigDecimal total = totals.getOrDefault(employee.getId(), BigDecimal.ZERO)
                    .setScale(2, RoundingMode.HALF_UP);
            String band = category(total);
            if (category == null || category.equals(band)) {
                List<AllocationDetailResponse> details = allocations.stream().map(this::allocationDetail).toList();
                result.add(new ResourceUtilizationResponse(employee.getId(), employee.getEmployeeCode(),
                        employee.getFirstName(), employee.getLastName(), reportDate, total, band, details));
            }
        }
        result.sort(Comparator.comparing(ResourceUtilizationResponse::employeeCode,
                Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)));
        return result;
    }

    @Transactional(readOnly = true)
    public List<ProjectAllocationDistributionResponse> projectUtilization(LocalDate reportDate) {
        Objects.requireNonNull(reportDate, "date is required");
        Map<Long, ProjectAllocationDistributionResponse> active = allocationRepository.projectDistributionOnDate(reportDate)
                .stream().collect(Collectors.toMap(ProjectAllocationDistributionResponse::projectId, Function.identity()));
        List<ProjectAllocationDistributionResponse> result = new ArrayList<>();
        for (Project project : projectRepository.findAll()) {
            result.add(active.getOrDefault(project.getId(),
                    new ProjectAllocationDistributionResponse(project.getId(), project.getCode(), project.getName(),
                            reportDate, 0, ZERO_PERCENT)));
        }
        result.sort(Comparator.comparing(ProjectAllocationDistributionResponse::projectCode,
                Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)));
        return result;
    }

    @Transactional(readOnly = true)
    public ResourceUtilizationResponse employeeUtilization(Long employeeId, LocalDate reportDate, Long projectId) {
        Objects.requireNonNull(reportDate, "date is required");
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee " + employeeId + " was not found"));
        BigDecimal total = zeroIfNull(allocationRepository.sumActiveForEmployeeOnDate(employeeId, reportDate, projectId))
                .setScale(2, RoundingMode.HALF_UP);
        List<AllocationDetailResponse> details = allocationRepository
                .findActiveForEmployeeOnDate(employeeId, reportDate, projectId).stream()
                .map(this::allocationDetail).toList();
        return new ResourceUtilizationResponse(employee.getId(), employee.getEmployeeCode(), employee.getFirstName(),
                employee.getLastName(), reportDate, total, category(total), details);
    }

    @Transactional(readOnly = true)
    public ProjectReportResponse projectReport(Long projectId, LocalDate reportDate,
                                               LocalDate fromDate, LocalDate toDate) {
        requireRange(fromDate, toDate);
        Objects.requireNonNull(reportDate, "reportDate is required");
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project " + projectId + " was not found"));
        List<EmployeeAllocationTotal> activeEmployees = allocationRepository.sumActiveByEmployeeOnDate(reportDate, projectId);
        BigDecimal allocated = activeEmployees.stream().map(EmployeeAllocationTotal::totalPercentage)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new ProjectReportResponse(project.getId(), project.getCode(), project.getName(), project.getStatus().name(),
                taskRepository.countByProjectId(projectId), taskStatusCounts(taskRepository.countByStatusForProject(projectId)),
                taskRepository.countDistinctAssigneesByProject(projectId),
                activeEmployees.size(),
                allocated.setScale(2, RoundingMode.HALF_UP),
                zeroIfNull(timesheetRepository.sumHoursForProject(projectId, fromDate, toDate)), reportDate, fromDate, toDate);
    }

    @Transactional(readOnly = true)
    public List<ProjectHoursResponse> projectHours(LocalDate fromDate, LocalDate toDate) {
        requireRange(fromDate, toDate);
        return timesheetRepository.approvedProjectHours(fromDate, toDate);
    }

    @Transactional(readOnly = true)
    public ProjectActivityResponse projectActivity(Long projectId, LocalDate fromDate, LocalDate toDate) {
        requireRange(fromDate, toDate);
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project " + projectId + " was not found"));
        return new ProjectActivityResponse(project.getId(), project.getCode(), project.getName(), fromDate, toDate,
                timesheetRepository.countApprovedForProject(projectId, fromDate, toDate),
                timesheetRepository.countApprovedContributorsForProject(projectId, fromDate, toDate),
                timesheetRepository.countTasksWithApprovedActivityForProject(projectId, fromDate, toDate),
                zeroIfNull(timesheetRepository.sumHoursForProject(projectId, fromDate, toDate)));
    }

    @Transactional(readOnly = true)
    public EmployeeReportResponse employeeReport(Long employeeId, LocalDate fromDate,
                                                 LocalDate toDate, LocalDate reportDate) {
        requireRange(fromDate, toDate);
        Objects.requireNonNull(reportDate, "date is required");
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee " + employeeId + " was not found"));
        List<DailyHoursResponse> daily = timesheetRepository.approvedDailyHoursForEmployee(employeeId, fromDate, toDate);
        Map<LocalDate, BigDecimal> weeks = new TreeMap<>();
        daily.forEach(d -> weeks.merge(d.workDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)),
                d.totalHours(), BigDecimal::add));
        List<WeeklyHoursResponse> weekly = weeks.entrySet().stream()
                .map(e -> new WeeklyHoursResponse(e.getKey(), e.getKey().plusDays(6), e.getValue())).toList();
        List<AllocationDetailResponse> currentAllocations = allocationRepository.findActiveForEmployeeOnDate(employeeId, reportDate, null)
                .stream().map(this::allocationDetail).toList();
        return new EmployeeReportResponse(employee.getId(), employee.getEmployeeCode(), employee.getFirstName(),
                employee.getLastName(), fromDate, toDate, reportDate,
                zeroIfNull(timesheetRepository.sumApprovedHoursForEmployee(employeeId, fromDate, toDate)),
                daily, weekly, timesheetRepository.approvedMonthlyHoursForEmployee(employeeId, fromDate, toDate),
                timesheetRepository.approvedProjectHoursForEmployee(employeeId, fromDate, toDate),
                taskRepository.countByAssigneeId(employeeId),
                taskRepository.countByAssigneeIdAndStatus(employeeId, TaskStatus.COMPLETED), currentAllocations);
    }

    @Transactional(readOnly = true)
    public TaskStatusOverviewResponse taskStatusOverview(Long projectId) {
        List<StatusCountResponse> counts = taskStatusCounts(taskRepository.countByStatusForProject(projectId));
        long total = counts.stream().mapToLong(StatusCountResponse::count).sum();
        long completed = counts.stream().filter(c -> c.status().equals(TaskStatus.COMPLETED.name()))
                .mapToLong(StatusCountResponse::count).sum();
        long cancelled = counts.stream().filter(c -> c.status().equals(TaskStatus.CANCELLED.name()))
                .mapToLong(StatusCountResponse::count).sum();
        return new TaskStatusOverviewResponse(total, completed, total - completed - cancelled, counts);
    }

    @Transactional(readOnly = true)
    public List<ProjectTaskGroupResponse> taskGroupsByProject() {
        Map<Long, List<ProjectTaskStatusAggregate>> grouped = taskRepository.countByStatusGroupedByProject().stream()
                .collect(Collectors.groupingBy(ProjectTaskStatusAggregate::projectId, LinkedHashMap::new, Collectors.toList()));
        return grouped.values().stream().map(rows -> {
            ProjectTaskStatusAggregate first = rows.getFirst();
            List<StatusCountResponse> counts = rows.stream()
                    .map(r -> new StatusCountResponse(r.status().name(), r.count())).toList();
            return new ProjectTaskGroupResponse(first.projectId(), first.projectCode(), first.projectName(),
                    counts.stream().mapToLong(StatusCountResponse::count).sum(), counts);
        }).toList();
    }

    @Transactional(readOnly = true)
    public com.example.resourcemanagement.dto.common.PageResponse<TaskReportResponse> taskReport(
            Long projectId, TaskStatus status, LocalDate fromDate, LocalDate toDate,
            Boolean hasActivity, Pageable pageable) {
        requireRange(fromDate, toDate);
        Page<Task> page = taskRepository.findReportTasks(projectId, status, fromDate, toDate, hasActivity, pageable);
        List<Long> ids = page.getContent().stream().map(Task::getId).toList();
        Map<Long, BigDecimal> hours = ids.isEmpty() ? Map.of() : timesheetRepository.approvedHoursByTask(ids, fromDate, toDate)
                .stream().collect(Collectors.toMap(TaskHoursAggregate::taskId, TaskHoursAggregate::totalHours));
        return com.example.resourcemanagement.dto.common.PageResponse.from(page.map(task -> {
            Employee assignee = task.getAssignee();
            BigDecimal logged = hours.get(task.getId());
            return new TaskReportResponse(task.getId(), task.getProject().getId(), task.getProject().getCode(),
                    task.getProject().getName(), task.getTitle(), task.getStatus(),
                    assignee == null ? null : assignee.getId(), assignee == null ? null : assignee.getEmployeeCode(),
                    assignee == null ? null : assignee.getFirstName(), assignee == null ? null : assignee.getLastName(),
                    logged == null ? ZERO_PERCENT : logged, logged != null);
        }));
    }

    private AllocationDetailResponse allocationDetail(Allocation allocation) {
        Project project = allocation.getProject();
        return new AllocationDetailResponse(allocation.getId(), project.getId(), project.getCode(), project.getName(),
                allocation.getAllocationPercentage(), allocation.getStartDate(), allocation.getEndDate());
    }

    private String category(BigDecimal total) {
        if (total.compareTo(ZERO_PERCENT) == 0) return "NO_ACTIVE_ALLOCATIONS";
        int compared = total.compareTo(FULL_PERCENT);
        if (compared < 0) return "UNDERALLOCATED";
        if (compared == 0) return "FULLY_ALLOCATED";
        return "OVERALLOCATED";
    }

    private void validateCategory(String category) {
        if (category != null && !Set.of("UNDERALLOCATED", "FULLY_ALLOCATED", "NO_ACTIVE_ALLOCATIONS", "OVERALLOCATED")
                .contains(category)) {
            throw new IllegalArgumentException("category must be UNDERALLOCATED, FULLY_ALLOCATED, NO_ACTIVE_ALLOCATIONS, or OVERALLOCATED");
        }
    }

    private List<StatusCountResponse> taskStatusCounts(List<TaskStatusAggregate> aggregates) {
        Map<TaskStatus, Long> counts = new EnumMap<>(TaskStatus.class);
        for (TaskStatus status : TaskStatus.values()) counts.put(status, 0L);
        aggregates.forEach(a -> counts.put(a.status(), a.count()));
        return Arrays.stream(TaskStatus.values()).map(s -> new StatusCountResponse(s.name(), counts.get(s))).toList();
    }

    private BigDecimal zeroIfNull(BigDecimal value) {
        return value == null ? BigDecimal.ZERO.setScale(2) : value;
    }

    private void requireRange(LocalDate fromDate, LocalDate toDate) {
        if (fromDate == null || toDate == null) {
            throw new IllegalArgumentException("fromDate and toDate are required");
        }
        if (toDate.isBefore(fromDate)) {
            throw new IllegalArgumentException("toDate must be on or after fromDate");
        }
    }
}
