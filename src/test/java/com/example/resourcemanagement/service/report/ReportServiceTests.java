package com.example.resourcemanagement.service.report;

import com.example.resourcemanagement.dto.report.*;
import com.example.resourcemanagement.dto.timesheet.DailyHoursResponse;
import com.example.resourcemanagement.entity.*;
import com.example.resourcemanagement.exception.ResourceNotFoundException;
import com.example.resourcemanagement.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReportServiceTests {
    private static final LocalDate DATE = LocalDate.of(2027, 1, 15);
    private static final LocalDate FROM = DATE.minusDays(6);
    private static final LocalDate TO = DATE;
    @Mock EmployeeRepository employeeRepository;
    @Mock ProjectRepository projectRepository;
    @Mock TaskRepository taskRepository;
    @Mock AllocationRepository allocationRepository;
    @Mock TimesheetRepository timesheetRepository;
    private ReportService service;

    @BeforeEach
    void setup() {
        service = new ReportService(employeeRepository, projectRepository, taskRepository,
                allocationRepository, timesheetRepository);
    }

    @Test
    void dashboardUsesCountsAndDatabaseAggregatesWithDocumentedCapacityDenominator() {
        when(employeeRepository.count()).thenReturn(2L);
        when(employeeRepository.countByUser_EnabledTrue()).thenReturn(1L);
        when(projectRepository.count()).thenReturn(5L);
        when(projectRepository.countByStatus(ProjectStatus.ACTIVE)).thenReturn(2L);
        when(projectRepository.countByStatus(ProjectStatus.PLANNED)).thenReturn(1L);
        when(projectRepository.countByStatus(ProjectStatus.COMPLETED)).thenReturn(1L);
        when(projectRepository.countByStatus(ProjectStatus.CANCELLED)).thenReturn(1L);
        when(taskRepository.count()).thenReturn(8L);
        when(taskRepository.countByStatusForProject(null)).thenReturn(List.of(
                new TaskStatusAggregate(TaskStatus.TODO, 3), new TaskStatusAggregate(TaskStatus.COMPLETED, 5)));
        when(allocationRepository.sumActiveOnDate(DATE)).thenReturn(new BigDecimal("70.00"));
        when(allocationRepository.countDistinctActiveEmployeesOnDate(DATE)).thenReturn(1L);
        when(timesheetRepository.sumApprovedHoursBetween(FROM, TO)).thenReturn(new BigDecimal("12.50"));

        DashboardResponse dashboard = service.dashboard(FROM, TO, DATE);

        assertEquals(2, dashboard.totalEmployees());
        assertEquals(1, dashboard.activeEmployees());
        assertEquals(5, dashboard.totalProjects());
        assertEquals(8, dashboard.totalTasks());
        assertEquals(3, dashboard.tasksByStatus().getFirst().count());
        assertEquals(new BigDecimal("12.50"), dashboard.approvedLoggedHours());
        assertEquals(1, dashboard.employeesWithActiveAllocations());
        assertEquals(new BigDecimal("35.00"), dashboard.activeAllocationCapacityUtilizationPercentage());
    }

    @Test
    void utilizationSumsOnlySuppliedActiveRecordsAndClassifiesZeroAndFullAllocation() {
        Employee assigned = employee(42L);
        Employee unassigned = employee(43L);
        Project project = project(12L);
        Allocation first = allocation(1L, assigned, project, "40.00", DATE, DATE);
        Allocation second = allocation(2L, assigned, project(13L), "60.00", DATE.minusDays(1), null);
        when(allocationRepository.findActiveOnDate(DATE, null)).thenReturn(List.of(first, second));
        when(allocationRepository.sumActiveByEmployeeOnDate(DATE, null)).thenReturn(List.of(
                new EmployeeAllocationTotal(42L, new BigDecimal("100.00"))));
        when(employeeRepository.findAll()).thenReturn(List.of(assigned, unassigned));

        var fully = service.utilization(DATE, null, "FULLY_ALLOCATED");
        var none = service.utilization(DATE, null, "NO_ACTIVE_ALLOCATIONS");

        assertEquals(1, fully.size());
        assertEquals(new BigDecimal("100.00"), fully.getFirst().allocationPercentage());
        assertEquals(2, fully.getFirst().activeAllocations().size());
        assertEquals(1, none.size());
        assertEquals(43L, none.getFirst().employeeId());
        assertEquals(BigDecimal.ZERO.setScale(2), none.getFirst().allocationPercentage());
        assertThrows(IllegalArgumentException.class, () -> service.utilization(DATE, null, "BAD"));
    }

    @Test
    void employeeUtilizationReturnsOnlyThatEmployeesActiveAllocationDetails() {
        Employee assigned = employee(42L);
        Project project = project(12L);
        when(employeeRepository.findById(42L)).thenReturn(Optional.of(assigned));
        when(allocationRepository.sumActiveForEmployeeOnDate(42L, DATE, null))
                .thenReturn(new BigDecimal("40.00"));
        when(allocationRepository.findActiveForEmployeeOnDate(42L, DATE, null))
                .thenReturn(List.of(allocation(1L, assigned, project, "40.00", DATE, DATE)));
        var response = service.employeeUtilization(42L, DATE, null);
        assertEquals(new BigDecimal("40.00"), response.allocationPercentage());
        assertEquals("UNDERALLOCATED", response.category());
        assertEquals(1, response.activeAllocations().size());
    }

    @Test
    void projectAndEmployeeReportsUseApprovedAggregatesAndInclusiveDateRange() {
        Project project = project(12L);
        when(projectRepository.findById(12L)).thenReturn(Optional.of(project));
        when(taskRepository.countByProjectId(12L)).thenReturn(4L);
        when(taskRepository.countByStatusForProject(12L)).thenReturn(List.of(
                new TaskStatusAggregate(TaskStatus.IN_PROGRESS, 1), new TaskStatusAggregate(TaskStatus.COMPLETED, 3)));
        when(taskRepository.countDistinctAssigneesByProject(12L)).thenReturn(2L);
        when(allocationRepository.sumActiveByEmployeeOnDate(DATE, 12L)).thenReturn(List.of(
                new EmployeeAllocationTotal(42L, new BigDecimal("75.00"))));
        when(timesheetRepository.sumHoursForProject(12L, FROM, TO)).thenReturn(new BigDecimal("22.75"));
        var projectResponse = service.projectReport(12L, DATE, FROM, TO);
        assertEquals(4, projectResponse.totalTasks());
        assertEquals(2, projectResponse.assignedEmployeeCount());
        assertEquals(new BigDecimal("75.00"), projectResponse.activeAllocationPercentage());
        assertEquals(new BigDecimal("22.75"), projectResponse.approvedLoggedHours());

        Employee employee = employee(42L);
        when(employeeRepository.findById(42L)).thenReturn(Optional.of(employee));
        when(timesheetRepository.approvedDailyHoursForEmployee(42L, FROM, TO)).thenReturn(List.of(
                new DailyHoursResponse(LocalDate.of(2027, 1, 12), new BigDecimal("4.00")),
                new DailyHoursResponse(LocalDate.of(2027, 1, 13), new BigDecimal("6.00"))));
        when(timesheetRepository.sumApprovedHoursForEmployee(42L, FROM, TO)).thenReturn(new BigDecimal("10.00"));
        when(timesheetRepository.approvedMonthlyHoursForEmployee(42L, FROM, TO)).thenReturn(List.of(
                new MonthlyHoursResponse(2027, 1, new BigDecimal("10.00"))));
        when(timesheetRepository.approvedProjectHoursForEmployee(42L, FROM, TO)).thenReturn(List.of(
                new ProjectHoursResponse(12L, "P-12", "Project 12", new BigDecimal("10.00"))));
        when(allocationRepository.findActiveForEmployeeOnDate(42L, DATE, null)).thenReturn(List.of());
        when(taskRepository.countByAssigneeId(42L)).thenReturn(3L);
        when(taskRepository.countByAssigneeIdAndStatus(42L, TaskStatus.COMPLETED)).thenReturn(1L);

        var employeeResponse = service.employeeReport(42L, FROM, TO, DATE);
        assertEquals(new BigDecimal("10.00"), employeeResponse.approvedLoggedHours());
        assertEquals(1, employeeResponse.weeklyHours().size());
        assertEquals(new BigDecimal("10.00"), employeeResponse.weeklyHours().getFirst().totalHours());
        assertEquals(1, employeeResponse.monthlyHours().size());
        assertEquals(3, employeeResponse.assignedTaskCount());
        assertEquals(1, employeeResponse.completedTaskCount());
    }

    @Test
    void taskReportsUseActualApprovedHoursAndStatusCountsExcludeCancelledFromOutstanding() {
        Project project = project(12L);
        Task task = new Task(); task.setId(30L); task.setProject(project); task.setTitle("Task");
        task.setStatus(TaskStatus.IN_PROGRESS); task.setProgressPercent(50);
        var pageable = PageRequest.of(0, 10);
        when(taskRepository.findReportTasks(12L, null, FROM, TO, null, pageable))
                .thenReturn(new PageImpl<>(List.of(task), pageable, 1));
        when(timesheetRepository.approvedHoursByTask(List.of(30L), FROM, TO)).thenReturn(List.of(
                new TaskHoursAggregate(30L, new BigDecimal("7.25"))));
        var page = service.taskReport(12L, null, FROM, TO, null, pageable);
        assertEquals(new BigDecimal("7.25"), page.content().getFirst().approvedLoggedHours());
        assertTrue(page.content().getFirst().hasApprovedActivity());

        when(taskRepository.countByStatusForProject(null)).thenReturn(List.of(
                new TaskStatusAggregate(TaskStatus.COMPLETED, 2),
                new TaskStatusAggregate(TaskStatus.TODO, 3),
                new TaskStatusAggregate(TaskStatus.CANCELLED, 1)));
        var overview = service.taskStatusOverview(null);
        assertEquals(6, overview.totalTasks());
        assertEquals(2, overview.completedTasks());
        assertEquals(3, overview.outstandingTasks());
        assertEquals(5, overview.byStatus().size());
    }

    @Test
    void dateRangesAreRequiredInclusiveAndValidated() {
        assertThrows(IllegalArgumentException.class, () -> service.projectHours(FROM, FROM.minusDays(1)));
        assertThrows(IllegalArgumentException.class, () -> service.projectHours(null, TO));
        assertThrows(ResourceNotFoundException.class, () -> service.projectReport(404L, DATE, FROM, TO));
    }

    private Employee employee(Long id) {
        Employee employee = new Employee(); employee.setId(id); employee.setEmployeeCode("E-" + id);
        employee.setFirstName("Ava"); employee.setLastName("Employee"); return employee;
    }

    private Project project(Long id) {
        Project project = new Project(); project.setId(id); project.setCode("P-" + id);
        project.setName("Project " + id); project.setStatus(ProjectStatus.ACTIVE); return project;
    }

    private Allocation allocation(Long id, Employee employee, Project project, String percent,
                                  LocalDate startDate, LocalDate endDate) {
        Allocation allocation = new Allocation(); allocation.setId(id); allocation.setEmployee(employee);
        allocation.setProject(project); allocation.setAllocationPercentage(new BigDecimal(percent));
        allocation.setStatus(AllocationStatus.ACTIVE); allocation.setStartDate(startDate); allocation.setEndDate(endDate);
        return allocation;
    }
}
