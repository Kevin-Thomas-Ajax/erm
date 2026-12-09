package com.example.resourcemanagement.service.task;

import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.dto.task.TaskAssignmentRequest;
import com.example.resourcemanagement.dto.task.TaskCreateRequest;
import com.example.resourcemanagement.dto.task.TaskProgressRequest;
import com.example.resourcemanagement.dto.task.TaskResponse;
import com.example.resourcemanagement.dto.task.TaskUpdateRequest;
import com.example.resourcemanagement.entity.AllocationStatus;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.Project;
import com.example.resourcemanagement.entity.Task;
import com.example.resourcemanagement.entity.TaskStatus;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.exception.ResourceNotFoundException;
import com.example.resourcemanagement.mapper.TaskMapper;
import com.example.resourcemanagement.repository.AllocationRepository;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.ProjectRepository;
import com.example.resourcemanagement.repository.TaskRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Objects;

@Service
public class TaskManagementService {
    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final EmployeeRepository employeeRepository;
    private final AllocationRepository allocationRepository;
    private final TaskMapper taskMapper;
    private final Clock clock;

    public TaskManagementService(TaskRepository taskRepository, ProjectRepository projectRepository,
                                 EmployeeRepository employeeRepository, AllocationRepository allocationRepository,
                                 TaskMapper taskMapper, Clock clock) {
        this.taskRepository = taskRepository;
        this.projectRepository = projectRepository;
        this.employeeRepository = employeeRepository;
        this.allocationRepository = allocationRepository;
        this.taskMapper = taskMapper;
        this.clock = clock;
    }

    @Transactional
    public TaskResponse create(TaskCreateRequest request) {
        Project project = findProject(request.projectId());
        validateDueDate(project, request.dueDate());
        Task task = new Task();
        task.setProject(project);
        task.setTitle(request.title().trim());
        task.setDescription(request.description());
        task.setDueDate(request.dueDate());
        task.setStatus(TaskStatus.TODO);
        task.setProgressPercent(0);
        if (request.assigneeId() != null) {
            Employee assignee = findEmployee(request.assigneeId());
            validateAllocationCoverage(assignee.getId(), project.getId(), request.dueDate());
            task.setAssignee(assignee);
        }
        return taskMapper.toResponse(taskRepository.save(task));
    }

    @Transactional(readOnly = true)
    public PageResponse<TaskResponse> list(Long projectId, Long assigneeId, TaskStatus status, String title,
                                           LocalDate dueFrom, LocalDate dueTo, Pageable pageable) {
        validateDueRange(dueFrom, dueTo);
        String search = title == null || title.isBlank() ? null : title.trim();
        Page<Task> page = taskRepository.findFiltered(projectId, assigneeId, status, search,
                dueFrom, dueTo, pageable);
        return PageResponse.from(page.map(taskMapper::toResponse));
    }

    @Transactional(readOnly = true)
    public TaskResponse getById(Long id) {
        return taskMapper.toResponse(findTask(id));
    }

    @Transactional
    public TaskResponse update(Long id, TaskUpdateRequest request) {
        Task task = lockTask(id);
        ensureOpen(task);
        Project project = findProject(request.projectId());
        validateDueDate(project, request.dueDate());
        boolean assignmentWindowChanged = !Objects.equals(task.getProject().getId(), project.getId())
                || !Objects.equals(task.getDueDate(), request.dueDate());
        if (task.getAssignee() != null && assignmentWindowChanged) {
            validateAllocationCoverage(task.getAssignee().getId(), project.getId(), request.dueDate());
        }
        task.setProject(project);
        task.setTitle(request.title().trim());
        task.setDescription(request.description());
        task.setDueDate(request.dueDate());
        return taskMapper.toResponse(taskRepository.save(task));
    }

    @Transactional
    public TaskResponse assign(Long id, TaskAssignmentRequest request) {
        Task task = lockTask(id);
        ensureOpen(task);
        Employee employee = findEmployee(request.assigneeId());
        validateAllocationCoverage(employee.getId(), task.getProject().getId(), task.getDueDate());
        task.setAssignee(employee);
        return taskMapper.toResponse(taskRepository.save(task));
    }

    @Transactional
    public TaskResponse complete(Long id) {
        Task task = lockTask(id);
        ensureOpen(task);
        task.setStatus(TaskStatus.COMPLETED);
        task.setProgressPercent(100);
        return taskMapper.toResponse(taskRepository.save(task));
    }

    @Transactional
    public TaskResponse cancel(Long id) {
        Task task = lockTask(id);
        ensureOpen(task);
        task.setStatus(TaskStatus.CANCELLED);
        return taskMapper.toResponse(taskRepository.save(task));
    }

    @Transactional
    public TaskResponse updateOwnProgress(Long userId, Long taskId, TaskProgressRequest request) {
        Employee employee = employeeRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile was not found"));
        Task task = taskRepository.findByIdAndAssigneeIdForUpdate(taskId, employee.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Assigned task " + taskId + " was not found"));
        validateEmployeeTransition(task.getStatus(), request.status());
        if (request.status() == TaskStatus.COMPLETED && request.progressPercent() != 100) {
            throw new IllegalArgumentException("progressPercent must be 100 when completing a task");
        }
        task.setProgressPercent(request.progressPercent());
        task.setStatus(request.status());
        return taskMapper.toResponse(taskRepository.save(task));
    }

    @Transactional(readOnly = true)
    public PageResponse<TaskResponse> ownTasks(Long userId, Long projectId, TaskStatus status, Pageable pageable) {
        Employee employee = employeeRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile was not found"));
        Page<Task> page = taskRepository.findFiltered(projectId, employee.getId(), status,
                null, null, null, pageable);
        return PageResponse.from(page.map(taskMapper::toResponse));
    }

    @Transactional(readOnly = true)
    public TaskResponse ownTask(Long userId, Long taskId) {
        Employee employee = employeeRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile was not found"));
        Task task = taskRepository.findByIdAndAssigneeId(taskId, employee.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Assigned task " + taskId + " was not found"));
        return taskMapper.toResponse(task);
    }

    private void validateAllocationCoverage(Long employeeId, Long projectId, LocalDate dueDate) {
        LocalDate relevantDate = dueDate == null ? LocalDate.now(clock) : dueDate;
        if (allocationRepository.findCovering(employeeId, projectId, AllocationStatus.ACTIVE, relevantDate).isEmpty()) {
            throw new ResourceConflictException("Employee must have an active allocation to this project covering " + relevantDate);
        }
    }

    private void validateDueDate(Project project, LocalDate dueDate) {
        if (dueDate == null) return;
        if (dueDate.isBefore(project.getStartDate())) {
            throw new IllegalArgumentException("dueDate cannot be before the project's startDate");
        }
        if (project.getEndDate() != null && dueDate.isAfter(project.getEndDate())) {
            throw new IllegalArgumentException("dueDate cannot be after the project's endDate");
        }
    }

    private void validateDueRange(LocalDate dueFrom, LocalDate dueTo) {
        if (dueFrom != null && dueTo != null && dueTo.isBefore(dueFrom)) {
            throw new IllegalArgumentException("dueTo must be on or after dueFrom");
        }
    }

    private void validateEmployeeTransition(TaskStatus current, TaskStatus next) {
        boolean allowed = switch (current) {
            case TODO -> next == TaskStatus.IN_PROGRESS;
            case IN_PROGRESS -> next == TaskStatus.IN_PROGRESS || next == TaskStatus.BLOCKED || next == TaskStatus.COMPLETED;
            case BLOCKED -> next == TaskStatus.BLOCKED || next == TaskStatus.IN_PROGRESS || next == TaskStatus.COMPLETED;
            case COMPLETED, CANCELLED -> false;
        };
        if (!allowed) throw new ResourceConflictException("Employee cannot transition task from " + current + " to " + next);
    }

    private void ensureOpen(Task task) {
        if (task.getStatus() == TaskStatus.COMPLETED || task.getStatus() == TaskStatus.CANCELLED) {
            throw new ResourceConflictException("Completed or cancelled tasks cannot be changed");
        }
    }

    private Task findTask(Long id) {
        return taskRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Task " + id + " was not found"));
    }

    private Task lockTask(Long id) {
        return taskRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Task " + id + " was not found"));
    }

    private Project findProject(Long id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project " + id + " was not found"));
    }

    private Employee findEmployee(Long id) {
        return employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee " + id + " was not found"));
    }
}
