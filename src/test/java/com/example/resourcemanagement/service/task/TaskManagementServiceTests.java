package com.example.resourcemanagement.service.task;

import com.example.resourcemanagement.dto.task.TaskAssignmentRequest;
import com.example.resourcemanagement.dto.task.TaskCreateRequest;
import com.example.resourcemanagement.dto.task.TaskProgressRequest;
import com.example.resourcemanagement.dto.task.TaskUpdateRequest;
import com.example.resourcemanagement.entity.AllocationStatus;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.Project;
import com.example.resourcemanagement.entity.ProjectStatus;
import com.example.resourcemanagement.entity.Task;
import com.example.resourcemanagement.entity.TaskStatus;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.exception.ResourceNotFoundException;
import com.example.resourcemanagement.mapper.TaskMapper;
import com.example.resourcemanagement.repository.AllocationRepository;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.ProjectRepository;
import com.example.resourcemanagement.repository.TaskRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TaskManagementServiceTests {
    private static final LocalDate TODAY = LocalDate.of(2027, 1, 15);
    @Mock TaskRepository taskRepository;
    @Mock ProjectRepository projectRepository;
    @Mock EmployeeRepository employeeRepository;
    @Mock AllocationRepository allocationRepository;
    private TaskManagementService service;

    @BeforeEach
    void setUp() {
        service = new TaskManagementService(taskRepository, projectRepository, employeeRepository,
                allocationRepository, new TaskMapper(), Clock.fixed(Instant.parse("2027-01-15T00:00:00Z"), ZoneOffset.UTC));
    }

    @Test
    void createsTaskUnderExistingProjectWithDefaultTodoStatus() {
        Project project = project(12L);
        when(projectRepository.findById(12L)).thenReturn(Optional.of(project));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> {
            Task task = invocation.getArgument(0);
            task.setId(30L);
            return task;
        });

        var response = service.create(new TaskCreateRequest(12L, null, "  Prepare release  ", "description", TODAY));

        assertEquals(30L, response.id());
        assertEquals("Prepare release", response.title());
        assertEquals(TaskStatus.TODO, response.status());
        assertEquals(0, response.progressPercent());
        assertNull(response.assigneeId());
    }

    @Test
    void assignedTaskRequiresAllocationCoveringItsDueDate() {
        Project project = project(12L);
        Employee employee = employee(42L);
        when(projectRepository.findById(12L)).thenReturn(Optional.of(project));
        when(employeeRepository.findById(42L)).thenReturn(Optional.of(employee));
        when(allocationRepository.findCovering(42L, 12L, AllocationStatus.ACTIVE, TODAY)).thenReturn(List.of(new com.example.resourcemanagement.entity.Allocation()));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.create(new TaskCreateRequest(12L, 42L, "Prepare release", null, TODAY));

        assertEquals(42L, response.assigneeId());
        verify(allocationRepository).findCovering(42L, 12L, AllocationStatus.ACTIVE, TODAY);
    }

    @Test
    void taskWithoutDueDateUsesTodayForAllocationCoverage() {
        when(projectRepository.findById(12L)).thenReturn(Optional.of(project(12L)));
        when(employeeRepository.findById(42L)).thenReturn(Optional.of(employee(42L)));
        when(allocationRepository.findCovering(42L, 12L, AllocationStatus.ACTIVE, TODAY)).thenReturn(List.of(new com.example.resourcemanagement.entity.Allocation()));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        service.create(new TaskCreateRequest(12L, 42L, "Prepare release", null, null));
        verify(allocationRepository).findCovering(42L, 12L, AllocationStatus.ACTIVE, TODAY);
    }

    @Test
    void rejectsMissingReferencesAndEmployeeWithoutCoveringAllocation() {
        when(projectRepository.findById(404L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class,
                () -> service.create(new TaskCreateRequest(404L, null, "Task", null, TODAY)));

        when(projectRepository.findById(12L)).thenReturn(Optional.of(project(12L)));
        when(employeeRepository.findById(404L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class,
                () -> service.create(new TaskCreateRequest(12L, 404L, "Task", null, TODAY)));

        when(employeeRepository.findById(42L)).thenReturn(Optional.of(employee(42L)));
        when(allocationRepository.findCovering(42L, 12L, AllocationStatus.ACTIVE, TODAY)).thenReturn(List.of());
        assertThrows(ResourceConflictException.class,
                () -> service.create(new TaskCreateRequest(12L, 42L, "Task", null, TODAY)));
        verify(taskRepository, never()).save(any());
    }

    @Test
    void rejectsDueDatesOutsideProjectDates() {
        Project project = project(12L);
        project.setEndDate(TODAY.plusDays(10));
        when(projectRepository.findById(12L)).thenReturn(Optional.of(project));
        assertThrows(IllegalArgumentException.class, () -> service.create(
                new TaskCreateRequest(12L, null, "Task", null, TODAY.minusDays(1))));
        assertThrows(IllegalArgumentException.class, () -> service.create(
                new TaskCreateRequest(12L, null, "Task", null, TODAY.plusDays(11))));
        verifyNoInteractions(taskRepository, employeeRepository, allocationRepository);
    }

    @Test
    void managerUpdateRevalidatesAssignmentWhenProjectOrDueDateChanges() {
        Task task = task(30L, project(12L), employee(42L), TaskStatus.TODO, 0, TODAY);
        Project changedProject = project(13L);
        when(taskRepository.findByIdForUpdate(30L)).thenReturn(Optional.of(task));
        when(projectRepository.findById(13L)).thenReturn(Optional.of(changedProject));
        when(allocationRepository.findCovering(42L, 13L, AllocationStatus.ACTIVE, TODAY.plusDays(1)))
                .thenReturn(List.of(new com.example.resourcemanagement.entity.Allocation()));
        when(taskRepository.save(task)).thenReturn(task);

        var response = service.update(30L, new TaskUpdateRequest(13L, "New title", "new description", TODAY.plusDays(1)));

        assertEquals(13L, response.projectId());
        verify(allocationRepository).findCovering(42L, 13L, AllocationStatus.ACTIVE, TODAY.plusDays(1));
    }

    @Test
    void managerAssignmentAndReassignmentRequireActiveAllocationCoverage() {
        Task task = task(30L, project(12L), employee(41L), TaskStatus.TODO, 0, TODAY);
        when(taskRepository.findByIdForUpdate(30L)).thenReturn(Optional.of(task));
        when(employeeRepository.findById(42L)).thenReturn(Optional.of(employee(42L)));
        when(allocationRepository.findCovering(42L, 12L, AllocationStatus.ACTIVE, TODAY)).thenReturn(List.of(new com.example.resourcemanagement.entity.Allocation()));
        when(taskRepository.save(task)).thenReturn(task);

        assertEquals(42L, service.assign(30L, new TaskAssignmentRequest(42L)).assigneeId());
        verify(allocationRepository).findCovering(42L, 12L, AllocationStatus.ACTIVE, TODAY);
    }

    @Test
    void managerListUsesFiltersAndStablePageResponse() {
        var pageable = PageRequest.of(0, 10);
        Task task = task(30L, project(12L), employee(42L), TaskStatus.IN_PROGRESS, 20, TODAY);
        when(taskRepository.findFiltered(12L, 42L, TaskStatus.IN_PROGRESS, "release", TODAY, TODAY, pageable))
                .thenReturn(new PageImpl<>(List.of(task), pageable, 1));
        var response = service.list(12L, 42L, TaskStatus.IN_PROGRESS, " release ", TODAY, TODAY, pageable);
        assertEquals(1, response.totalElements());
        assertEquals(20, response.content().getFirst().progressPercent());
        assertThrows(IllegalArgumentException.class,
                () -> service.list(null, null, null, null, TODAY, TODAY.minusDays(1), pageable));
    }

    @Test
    void employeeListAndDetailAreScopedToPrincipalEmployeeId() {
        Employee employee = employee(42L);
        Task task = task(30L, project(12L), employee, TaskStatus.IN_PROGRESS, 20, TODAY);
        var pageable = PageRequest.of(0, 5);
        when(employeeRepository.findByUserId(900L)).thenReturn(Optional.of(employee));
        when(taskRepository.findFiltered(null, 42L, TaskStatus.IN_PROGRESS, null, null, null, pageable))
                .thenReturn(new PageImpl<>(List.of(task), pageable, 1));
        when(taskRepository.findByIdAndAssigneeId(30L, 42L)).thenReturn(Optional.of(task));

        assertEquals(42L, service.ownTasks(900L, null, TaskStatus.IN_PROGRESS, pageable)
                .content().getFirst().assigneeId());
        assertEquals(30L, service.ownTask(900L, 30L).id());
        verify(taskRepository).findByIdAndAssigneeId(30L, 42L);
    }

    @Test
    void employeeCannotRetrieveAnotherEmployeesTaskOrUpdateCompletedTask() {
        when(employeeRepository.findByUserId(900L)).thenReturn(Optional.of(employee(42L)));
        when(taskRepository.findByIdAndAssigneeId(99L, 42L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> service.ownTask(900L, 99L));

        Task completed = task(30L, project(12L), employee(42L), TaskStatus.COMPLETED, 100, TODAY);
        when(taskRepository.findByIdAndAssigneeIdForUpdate(30L, 42L)).thenReturn(Optional.of(completed));
        assertThrows(ResourceConflictException.class, () -> service.updateOwnProgress(900L, 30L,
                new TaskProgressRequest(100, TaskStatus.IN_PROGRESS)));
    }

    @Test
    void employeeProgressAllowsNormalWorkAndRejectsCancelReopenAndIncompleteCompletion() {
        Employee employee = employee(42L);
        Task task = task(30L, project(12L), employee, TaskStatus.TODO, 0, TODAY);
        when(employeeRepository.findByUserId(900L)).thenReturn(Optional.of(employee));
        when(taskRepository.findByIdAndAssigneeIdForUpdate(30L, 42L)).thenReturn(Optional.of(task));
        when(taskRepository.save(task)).thenReturn(task);

        var started = service.updateOwnProgress(900L, 30L, new TaskProgressRequest(25, TaskStatus.IN_PROGRESS));
        assertEquals(25, started.progressPercent());
        assertEquals(TaskStatus.IN_PROGRESS, started.status());
        assertThrows(ResourceConflictException.class, () -> service.updateOwnProgress(900L, 30L,
                new TaskProgressRequest(50, TaskStatus.CANCELLED)));
        assertThrows(IllegalArgumentException.class, () -> service.updateOwnProgress(900L, 30L,
                new TaskProgressRequest(80, TaskStatus.COMPLETED)));
    }

    @Test
    void managerCanCompleteOrCancelButTerminalTasksCannotBeReopened() {
        Task task = task(30L, project(12L), null, TaskStatus.IN_PROGRESS, 40, TODAY);
        when(taskRepository.findByIdForUpdate(30L)).thenReturn(Optional.of(task));
        when(taskRepository.save(task)).thenReturn(task);
        var completed = service.complete(30L);
        assertEquals(TaskStatus.COMPLETED, completed.status());
        assertEquals(100, completed.progressPercent());
        assertThrows(ResourceConflictException.class, () -> service.cancel(30L));

        Task cancelable = task(31L, project(12L), null, TaskStatus.BLOCKED, 40, TODAY);
        when(taskRepository.findByIdForUpdate(31L)).thenReturn(Optional.of(cancelable));
        when(taskRepository.save(cancelable)).thenReturn(cancelable);
        assertEquals(TaskStatus.CANCELLED, service.cancel(31L).status());
    }

    private TaskCreateRequest createRequest(Long projectId, Long assigneeId, LocalDate dueDate) {
        return new TaskCreateRequest(projectId, assigneeId, "Task", null, dueDate);
    }

    private Project project(Long id) {
        Project project = new Project();
        project.setId(id);
        project.setCode("P-" + id);
        project.setName("Project " + id);
        project.setStartDate(TODAY);
        project.setEndDate(TODAY.plusDays(30));
        project.setStatus(ProjectStatus.ACTIVE);
        return project;
    }

    private Employee employee(Long id) {
        Employee employee = new Employee();
        employee.setId(id);
        employee.setEmployeeCode("E-" + id);
        employee.setFirstName("Ava");
        employee.setLastName("Employee");
        return employee;
    }

    private Task task(Long id, Project project, Employee assignee, TaskStatus status, int progress, LocalDate dueDate) {
        Task task = new Task();
        task.setId(id);
        task.setProject(project);
        task.setAssignee(assignee);
        task.setTitle("Release task");
        task.setDueDate(dueDate);
        task.setStatus(status);
        task.setProgressPercent(progress);
        return task;
    }
}
