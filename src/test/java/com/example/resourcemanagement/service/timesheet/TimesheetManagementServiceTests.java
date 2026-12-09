package com.example.resourcemanagement.service.timesheet;

import com.example.resourcemanagement.dto.timesheet.TimesheetCreateRequest;
import com.example.resourcemanagement.dto.timesheet.TimesheetUpdateRequest;
import com.example.resourcemanagement.entity.*;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.exception.ResourceNotFoundException;
import com.example.resourcemanagement.mapper.TimesheetMapper;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.ProjectRepository;
import com.example.resourcemanagement.repository.TaskRepository;
import com.example.resourcemanagement.repository.TimesheetRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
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
class TimesheetManagementServiceTests {
    private static final LocalDate TODAY = LocalDate.of(2027, 1, 15);
    @Mock TimesheetRepository timesheetRepository;
    @Mock EmployeeRepository employeeRepository;
    @Mock TaskRepository taskRepository;
    @Mock ProjectRepository projectRepository;
    private TimesheetManagementService service;
    private Employee employee;
    private Task task;

    @BeforeEach
    void setup() {
        service = new TimesheetManagementService(timesheetRepository, employeeRepository, taskRepository,
                projectRepository, new TimesheetMapper(),
                Clock.fixed(Instant.parse("2027-01-15T12:00:00Z"), ZoneOffset.UTC));
        employee = employee(42L);
        task = task(30L, employee, TaskStatus.IN_PROGRESS);
    }

    @Test
    void createsApprovedEntryAgainstAssignedTaskAndUsesEmployeeLockFirst() {
        prepareWrite();
        when(timesheetRepository.save(any())).thenAnswer(invocation -> {
            Timesheet value = invocation.getArgument(0);
            value.setId(11L);
            return value;
        });

        var result = service.submit(900L, new TimesheetCreateRequest(30L, TODAY, hours("8.25"), "coding"));

        assertTrue(result.created());
        assertEquals(TimesheetStatus.APPROVED, result.response().status());
        assertEquals(42L, result.response().employeeId());
        assertEquals(new BigDecimal("8.25"), result.response().workingHours());
        var order = inOrder(employeeRepository, taskRepository, timesheetRepository);
        order.verify(employeeRepository).findByUserIdForUpdate(900L);
        order.verify(taskRepository).findByIdForUpdate(30L);
        order.verify(timesheetRepository).findByEmployeeIdAndTaskIdAndWorkDate(42L, 30L, TODAY);
        order.verify(timesheetRepository).sumHoursForEmployeeOnDate(42L, TODAY);
    }

    @Test
    void repeatedTaskDateSubmissionUpdatesExistingAndDoesNotCountOldHoursTwice() {
        prepareWrite();
        Timesheet old = entry(9L, employee, task, TODAY, "8.00");
        when(timesheetRepository.findByEmployeeIdAndTaskIdAndWorkDate(42L, 30L, TODAY)).thenReturn(Optional.of(old));
        when(timesheetRepository.sumHoursForEmployeeOnDate(42L, TODAY)).thenReturn(hours("20.00"));
        when(timesheetRepository.save(old)).thenReturn(old);

        var result = service.submit(900L, new TimesheetCreateRequest(30L, TODAY, hours("12.00"), "updated"));

        assertFalse(result.created());
        assertEquals(9L, result.response().id());
        assertEquals(hours("12.00"), result.response().workingHours());
        assertEquals("updated", result.response().notes());
        verify(timesheetRepository).save(old);
    }

    @Test
    void rejectsDailyTotalAbove24AcrossTasksAndAcceptsExactly24() {
        prepareWrite();
        when(timesheetRepository.sumHoursForEmployeeOnDate(42L, TODAY)).thenReturn(hours("12.00"));
        assertThrows(ResourceConflictException.class,
                () -> service.submit(900L, new TimesheetCreateRequest(30L, TODAY, hours("12.01"), null)));
        verify(timesheetRepository, never()).save(any());

        when(timesheetRepository.sumHoursForEmployeeOnDate(42L, TODAY)).thenReturn(hours("12.00"));
        when(timesheetRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        var accepted = service.submit(900L, new TimesheetCreateRequest(30L, TODAY, hours("12.00"), null));
        assertEquals(hours("12.00"), accepted.response().workingHours());
    }

    @Test
    void updateExcludesExistingHoursAndCannotChangeOwnershipOrTask() {
        when(employeeRepository.findByUserIdForUpdate(900L)).thenReturn(Optional.of(employee));
        Timesheet old = entry(9L, employee, task, TODAY, "8.00");
        when(timesheetRepository.findByIdAndEmployeeIdForUpdate(9L, 42L)).thenReturn(Optional.of(old));
        when(taskRepository.findByIdForUpdate(30L)).thenReturn(Optional.of(task));
        when(timesheetRepository.sumHoursForEmployeeOnDate(42L, TODAY)).thenReturn(hours("20.00"));
        when(timesheetRepository.save(old)).thenReturn(old);

        var response = service.updateOwn(900L, 9L, new TimesheetUpdateRequest(hours("12.00"), "changed"));
        assertEquals(hours("12.00"), response.workingHours());
        assertEquals(42L, response.employeeId());
        assertEquals(30L, response.taskId());
        when(employeeRepository.findByUserIdForUpdate(901L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class,
                () -> service.updateOwn(901L, 9L, new TimesheetUpdateRequest(hours("1.00"), null)));
    }

    @Test
    void rejectsFutureDatesUnassignedTasksAndCancelledTasksButAllowsCompletedTasks() {
        when(employeeRepository.findByUserIdForUpdate(900L)).thenReturn(Optional.of(employee));
        when(timesheetRepository.sumHoursForEmployeeOnDate(anyLong(), any())).thenReturn(BigDecimal.ZERO);
        assertThrows(IllegalArgumentException.class, () -> service.submit(900L,
                new TimesheetCreateRequest(30L, TODAY.plusDays(1), hours("1"), null)));

        Task unassigned = task(31L, null, TaskStatus.TODO);
        when(taskRepository.findByIdForUpdate(31L)).thenReturn(Optional.of(unassigned));
        assertThrows(ResourceConflictException.class, () -> service.submit(900L,
                new TimesheetCreateRequest(31L, TODAY, hours("1"), null)));

        Task cancelled = task(32L, employee, TaskStatus.CANCELLED);
        when(taskRepository.findByIdForUpdate(32L)).thenReturn(Optional.of(cancelled));
        assertThrows(ResourceConflictException.class, () -> service.submit(900L,
                new TimesheetCreateRequest(32L, TODAY, hours("1"), null)));

        Task completed = task(33L, employee, TaskStatus.COMPLETED);
        when(taskRepository.findByIdForUpdate(33L)).thenReturn(Optional.of(completed));
        doReturn(Optional.empty()).when(timesheetRepository)
                .findByEmployeeIdAndTaskIdAndWorkDate(42L, 33L, TODAY);
        when(timesheetRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        assertDoesNotThrow(() -> service.submit(900L,
                new TimesheetCreateRequest(33L, TODAY, hours("1"), null)));
    }

    @Test
    void ownListsAreScopedAndSummaryCalculatesDailyAndMondayWeeks() {
        when(employeeRepository.findByUserId(900L)).thenReturn(Optional.of(employee));
        var pageable = PageRequest.of(0, 10);
        when(timesheetRepository.findFiltered(42L, null, null, TODAY.minusDays(2), TODAY, pageable))
                .thenReturn(new PageImpl<>(List.of(), pageable, 0));
        assertEquals(0, service.ownList(900L, null, null, TODAY.minusDays(2), TODAY, pageable).totalElements());
        verify(timesheetRepository).findFiltered(42L, null, null, TODAY.minusDays(2), TODAY, pageable);

        Timesheet monday = entry(1L, employee, task, LocalDate.of(2027, 1, 11), "8.00");
        Timesheet tuesday = entry(2L, employee, task, LocalDate.of(2027, 1, 12), "3.50");
        when(timesheetRepository.findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAsc(42L,
                LocalDate.of(2027, 1, 11), LocalDate.of(2027, 1, 17))).thenReturn(List.of(monday, tuesday));
        var summary = service.ownSummary(900L, LocalDate.of(2027, 1, 11), LocalDate.of(2027, 1, 17));
        assertEquals(hours("11.50"), summary.totalHours());
        assertEquals(2, summary.dailyTotals().size());
        assertEquals(LocalDate.of(2027, 1, 11), summary.weeklyTotals().getFirst().weekStart());
        assertEquals(LocalDate.of(2027, 1, 17), summary.weeklyTotals().getFirst().weekEnd());
    }

    @Test
    void employeeCannotRetrieveAnotherEmployeesEntryAndManagerCanFilterAndAggregate() {
        when(employeeRepository.findByUserId(900L)).thenReturn(Optional.of(employee));
        when(timesheetRepository.findByIdAndEmployeeId(99L, 42L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> service.ownGet(900L, 99L));
        verify(timesheetRepository).findByIdAndEmployeeId(99L, 42L);

        var pageable = PageRequest.of(0, 10);
        when(timesheetRepository.findFiltered(42L, 12L, 30L, TODAY.minusDays(1), TODAY, pageable))
                .thenReturn(new PageImpl<>(List.of(), pageable, 0));
        assertEquals(0, service.managerList(42L, 12L, 30L, TODAY.minusDays(1), TODAY, pageable).totalElements());
        when(projectRepository.existsById(12L)).thenReturn(true);
        when(timesheetRepository.sumHoursForProject(12L, TODAY.minusDays(1), TODAY)).thenReturn(hours("8.25"));
        when(timesheetRepository.countForProject(12L, TODAY.minusDays(1), TODAY)).thenReturn(1L);
        var projectHours = service.projectHours(12L, TODAY.minusDays(1), TODAY);
        assertEquals(hours("8.25"), projectHours.totalHours());
        assertEquals(1L, projectHours.entryCount());
    }

    private void prepareWrite() {
        when(employeeRepository.findByUserIdForUpdate(900L)).thenReturn(Optional.of(employee));
        when(taskRepository.findByIdForUpdate(30L)).thenReturn(Optional.of(task));
        when(timesheetRepository.findByEmployeeIdAndTaskIdAndWorkDate(42L, 30L, TODAY)).thenReturn(Optional.empty());
        when(timesheetRepository.sumHoursForEmployeeOnDate(42L, TODAY)).thenReturn(BigDecimal.ZERO);
    }

    private Employee employee(Long id) {
        Employee value = new Employee(); value.setId(id); value.setEmployeeCode("E-" + id);
        value.setFirstName("Ava"); value.setLastName("Employee"); return value;
    }

    private Project project() {
        Project value = new Project(); value.setId(12L); value.setCode("P-12"); value.setName("Project");
        return value;
    }

    private Task task(Long id, Employee assignee, TaskStatus status) {
        Task value = new Task(); value.setId(id); value.setAssignee(assignee); value.setProject(project());
        value.setTitle("Task " + id); value.setStatus(status); return value;
    }

    private Timesheet entry(Long id, Employee who, Task onTask, LocalDate date, String value) {
        Timesheet result = new Timesheet(); result.setId(id); result.setEmployee(who); result.setTask(onTask);
        result.setWorkDate(date); result.setWorkingHours(hours(value)); result.setStatus(TimesheetStatus.APPROVED);
        return result;
    }

    private BigDecimal hours(String value) { return new BigDecimal(value); }
}
