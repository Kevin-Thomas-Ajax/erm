package com.example.resourcemanagement.service.timesheet;

import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.dto.timesheet.*;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.Task;
import com.example.resourcemanagement.entity.TaskStatus;
import com.example.resourcemanagement.entity.Timesheet;
import com.example.resourcemanagement.entity.TimesheetStatus;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.exception.ResourceNotFoundException;
import com.example.resourcemanagement.mapper.TimesheetMapper;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.ProjectRepository;
import com.example.resourcemanagement.repository.TaskRepository;
import com.example.resourcemanagement.repository.TimesheetRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
public class TimesheetManagementService {
    private static final BigDecimal DAILY_LIMIT = new BigDecimal("24.00");
    private final TimesheetRepository timesheetRepository;
    private final EmployeeRepository employeeRepository;
    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final TimesheetMapper mapper;
    private final Clock clock;

    public TimesheetManagementService(TimesheetRepository timesheetRepository,
                                      EmployeeRepository employeeRepository,
                                      TaskRepository taskRepository,
                                      ProjectRepository projectRepository,
                                      TimesheetMapper mapper, Clock clock) {
        this.timesheetRepository = timesheetRepository;
        this.employeeRepository = employeeRepository;
        this.taskRepository = taskRepository;
        this.projectRepository = projectRepository;
        this.mapper = mapper;
        this.clock = clock;
    }

    @Transactional
    public TimesheetWriteResult submit(Long userId, TimesheetCreateRequest request) {
        // This is deliberately the first database read. The employee lock serializes all
        // same-employee writes before the daily aggregate query runs.
        Employee employee = lockEmployeeForUser(userId);
        validateWorkDate(request.workDate());
        Task task = lockTask(request.taskId());
        validateAssignedTask(task, employee);
        Timesheet existing = timesheetRepository.findByEmployeeIdAndTaskIdAndWorkDate(
                employee.getId(), task.getId(), request.workDate()).orElse(null);
        validateDailyTotal(employee.getId(), request.workDate(), existing, request.workingHours());

        Timesheet entry = existing == null ? new Timesheet() : existing;
        entry.setEmployee(employee);
        entry.setTask(task);
        entry.setWorkDate(request.workDate());
        entry.setWorkingHours(request.workingHours());
        entry.setNotes(request.notes());
        entry.setStatus(TimesheetStatus.APPROVED);
        Timesheet saved = timesheetRepository.save(entry);
        return new TimesheetWriteResult(mapper.toResponse(saved), existing == null);
    }

    @Transactional
    public TimesheetResponse updateOwn(Long userId, Long timesheetId, TimesheetUpdateRequest request) {
        Employee employee = lockEmployeeForUser(userId);
        Timesheet entry = timesheetRepository.findByIdAndEmployeeIdForUpdate(timesheetId, employee.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Timesheet " + timesheetId + " was not found"));
        validateWorkDate(entry.getWorkDate());
        Task task = lockTask(entry.getTask().getId());
        validateAssignedTask(task, employee);
        validateDailyTotal(employee.getId(), entry.getWorkDate(), entry, request.workingHours());
        entry.setWorkingHours(request.workingHours());
        entry.setNotes(request.notes());
        entry.setStatus(TimesheetStatus.APPROVED);
        return mapper.toResponse(timesheetRepository.save(entry));
    }

    @Transactional(readOnly = true)
    public PageResponse<TimesheetResponse> ownList(Long userId, Long projectId, Long taskId,
                                                    LocalDate fromDate, LocalDate toDate, Pageable pageable) {
        validateDateRange(fromDate, toDate);
        Employee employee = findEmployeeForUser(userId);
        Page<Timesheet> page = timesheetRepository.findFiltered(employee.getId(), projectId, taskId,
                fromDate, toDate, pageable);
        return PageResponse.from(page.map(mapper::toResponse));
    }

    @Transactional(readOnly = true)
    public TimesheetResponse ownGet(Long userId, Long id) {
        Employee employee = findEmployeeForUser(userId);
        Timesheet entry = timesheetRepository.findByIdAndEmployeeId(id, employee.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Timesheet " + id + " was not found"));
        return mapper.toResponse(entry);
    }

    @Transactional(readOnly = true)
    public TimesheetSummaryResponse ownSummary(Long userId, LocalDate fromDate, LocalDate toDate) {
        validateDateRange(fromDate, toDate);
        if (fromDate == null || toDate == null) {
            throw new IllegalArgumentException("fromDate and toDate are required for a timesheet summary");
        }
        Employee employee = findEmployeeForUser(userId);
        List<Timesheet> entries = timesheetRepository.findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAsc(
                employee.getId(), fromDate, toDate);
        Map<LocalDate, BigDecimal> daily = new TreeMap<>();
        Map<LocalDate, BigDecimal> weekly = new TreeMap<>();
        BigDecimal total = BigDecimal.ZERO.setScale(2);
        for (Timesheet entry : entries) {
            BigDecimal hours = entry.getWorkingHours();
            total = total.add(hours);
            daily.merge(entry.getWorkDate(), hours, BigDecimal::add);
            LocalDate weekStart = entry.getWorkDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            weekly.merge(weekStart, hours, BigDecimal::add);
        }
        List<DailyHoursResponse> dailyTotals = daily.entrySet().stream()
                .map(e -> new DailyHoursResponse(e.getKey(), e.getValue())).toList();
        List<WeeklyHoursResponse> weeklyTotals = weekly.entrySet().stream()
                .map(e -> new WeeklyHoursResponse(e.getKey(), e.getKey().plusDays(6), e.getValue())).toList();
        return new TimesheetSummaryResponse(fromDate, toDate, total, dailyTotals, weeklyTotals);
    }

    @Transactional(readOnly = true)
    public PageResponse<TimesheetResponse> managerList(Long employeeId, Long projectId, Long taskId,
                                                       LocalDate fromDate, LocalDate toDate, Pageable pageable) {
        validateDateRange(fromDate, toDate);
        return PageResponse.from(timesheetRepository.findFiltered(employeeId, projectId, taskId,
                fromDate, toDate, pageable).map(mapper::toResponse));
    }

    @Transactional(readOnly = true)
    public TimesheetResponse managerGet(Long id) {
        return mapper.toResponse(timesheetRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Timesheet " + id + " was not found")));
    }

    @Transactional(readOnly = true)
    public PageResponse<TimesheetResponse> employeeHistory(Long employeeId, LocalDate fromDate,
                                                            LocalDate toDate, Pageable pageable) {
        validateDateRange(fromDate, toDate);
        if (!employeeRepository.existsById(employeeId)) {
            throw new ResourceNotFoundException("Employee " + employeeId + " was not found");
        }
        return PageResponse.from(timesheetRepository.findFiltered(employeeId, null, null,
                fromDate, toDate, pageable).map(mapper::toResponse));
    }

    @Transactional(readOnly = true)
    public LoggedHoursResponse projectHours(Long projectId, LocalDate fromDate, LocalDate toDate) {
        validateDateRange(fromDate, toDate);
        if (!projectRepository.existsById(projectId)) {
            throw new ResourceNotFoundException("Project " + projectId + " was not found");
        }
        return new LoggedHoursResponse("PROJECT", projectId,
                timesheetRepository.sumHoursForProject(projectId, fromDate, toDate),
                timesheetRepository.countForProject(projectId, fromDate, toDate));
    }

    @Transactional(readOnly = true)
    public LoggedHoursResponse taskHours(Long taskId, LocalDate fromDate, LocalDate toDate) {
        validateDateRange(fromDate, toDate);
        if (!taskRepository.existsById(taskId)) {
            throw new ResourceNotFoundException("Task " + taskId + " was not found");
        }
        return new LoggedHoursResponse("TASK", taskId,
                timesheetRepository.sumHoursForTask(taskId, fromDate, toDate),
                timesheetRepository.countForTask(taskId, fromDate, toDate));
    }

    private Employee lockEmployeeForUser(Long userId) {
        return employeeRepository.findByUserIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile was not found"));
    }

    private Employee findEmployeeForUser(Long userId) {
        return employeeRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile was not found"));
    }

    private Task lockTask(Long id) {
        return taskRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Task " + id + " was not found"));
    }

    private void validateAssignedTask(Task task, Employee employee) {
        if (task.getAssignee() == null || !task.getAssignee().getId().equals(employee.getId())) {
            throw new ResourceConflictException("Timesheets can only be logged against tasks assigned to you");
        }
        if (task.getStatus() == TaskStatus.CANCELLED) {
            throw new ResourceConflictException("Timesheets cannot be logged against cancelled tasks");
        }
        // Completed tasks remain valid for historical work when they are still assigned to the employee.
    }

    private void validateDailyTotal(Long employeeId, LocalDate workDate, Timesheet oldEntry, BigDecimal newHours) {
        BigDecimal current = timesheetRepository.sumHoursForEmployeeOnDate(employeeId, workDate);
        if (oldEntry != null) current = current.subtract(oldEntry.getWorkingHours());
        if (current.add(newHours).compareTo(DAILY_LIMIT) > 0) {
            throw new ResourceConflictException("Total hours for a work date cannot exceed 24");
        }
    }

    private void validateWorkDate(LocalDate date) {
        if (date.isAfter(LocalDate.now(clock))) {
            throw new IllegalArgumentException("workDate cannot be in the future");
        }
    }

    private void validateDateRange(LocalDate fromDate, LocalDate toDate) {
        if (fromDate != null && toDate != null && toDate.isBefore(fromDate)) {
            throw new IllegalArgumentException("toDate must be on or after fromDate");
        }
    }
}
