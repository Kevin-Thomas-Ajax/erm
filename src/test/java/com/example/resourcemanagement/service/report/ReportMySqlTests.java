package com.example.resourcemanagement.service.report;

import com.example.resourcemanagement.dto.report.ResourceUtilizationResponse;
import com.example.resourcemanagement.entity.*;
import com.example.resourcemanagement.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest
class ReportMySqlTests {
    private static final String SCHEMA = "resource_management";
    private static final String JWT_SECRET = randomSecret();
    @Container
    private static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.0.36")
            .withDatabaseName(SCHEMA).withUsername("test_user").withPassword("test_password")
            .withEnv("MYSQL_ROOT_HOST", "%");

    @DynamicPropertySource
    static void applicationProperties(DynamicPropertyRegistry registry) {
        registry.add("DB_URL", MYSQL::getJdbcUrl);
        registry.add("DB_USERNAME", MYSQL::getUsername);
        registry.add("DB_PASSWORD", MYSQL::getPassword);
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("JWT_SECRET", () -> JWT_SECRET);
        registry.add("BOOTSTRAP_MANAGER_USERNAME", () -> "report.manager");
        registry.add("BOOTSTRAP_MANAGER_EMAIL", () -> "report.manager@example.test");
        registry.add("BOOTSTRAP_MANAGER_PASSWORD", () -> "Secure-report-password-123");
    }

    @Autowired ReportService reportService;
    @Autowired UserRepository userRepository;
    @Autowired EmployeeRepository employeeRepository;
    @Autowired ProjectRepository projectRepository;
    @Autowired TaskRepository taskRepository;
    @Autowired AllocationRepository allocationRepository;
    @Autowired TimesheetRepository timesheetRepository;

    @BeforeEach
    void cleanReportsData() {
        timesheetRepository.deleteAll();
        allocationRepository.deleteAll();
        taskRepository.deleteAll();
        employeeRepository.deleteAll();
        projectRepository.deleteAll();
        userRepository.findByUsernameIgnoreCase("report.enabled").ifPresent(userRepository::delete);
        userRepository.findByUsernameIgnoreCase("report.disabled").ifPresent(userRepository::delete);
    }

    @Test
    void realMysqlAggregationsUseInclusiveDatesAndActiveAllocationState() {
        LocalDate to = LocalDate.now();
        LocalDate from = to.minusDays(6);
        Employee enabled = employee("report.enabled", "report.enabled@example.test", true, "R-ENABLED");
        Employee disabled = employee("report.disabled", "report.disabled@example.test", false, "R-DISABLED");
        Project active = project("R-ACTIVE", ProjectStatus.ACTIVE, from.minusDays(10));
        Project planned = project("R-PLANNED", ProjectStatus.PLANNED, from.minusDays(10));
        Task todo = task(active, enabled, "Inclusive first day", TaskStatus.TODO);
        Task completed = task(active, enabled, "Inclusive last day", TaskStatus.COMPLETED);
        Task noActivity = task(planned, enabled, "No recorded activity", TaskStatus.IN_PROGRESS);

        saveAllocation(enabled, active, "40.00", to, to, AllocationStatus.ACTIVE);
        saveAllocation(enabled, planned, "30.00", from, null, AllocationStatus.ACTIVE);
        saveAllocation(enabled, active, "50.00", from.minusDays(2), from.minusDays(1), AllocationStatus.ACTIVE);
        saveAllocation(enabled, active, "20.00", from, null, AllocationStatus.COMPLETED);
        saveAllocation(enabled, active, "10.00", from, null, AllocationStatus.CANCELLED);
        saveAllocation(enabled, active, "15.00", to.plusDays(1), null, AllocationStatus.ACTIVE);
        saveTimesheet(enabled, todo, from, "4.00");
        saveTimesheet(enabled, completed, to, "4.00");

        var dashboard = reportService.dashboard(from, to, to);
        assertEquals(2, dashboard.totalEmployees());
        assertEquals(1, dashboard.activeEmployees());
        assertEquals(2, dashboard.totalProjects());
        assertEquals(new BigDecimal("8.00"), dashboard.approvedLoggedHours());
        assertEquals(1, dashboard.employeesWithActiveAllocations());
        assertEquals(new BigDecimal("35.00"), dashboard.activeAllocationCapacityUtilizationPercentage());

        var underallocated = reportService.utilization(to, null, "UNDERALLOCATED");
        var unallocated = reportService.utilization(to, null, "NO_ACTIVE_ALLOCATIONS");
        assertEquals(1, underallocated.size());
        assertEquals(new BigDecimal("70.00"), underallocated.getFirst().allocationPercentage());
        assertEquals(2, underallocated.getFirst().activeAllocations().size());
        assertEquals(1, unallocated.size());
        assertEquals("R-DISABLED", unallocated.getFirst().employeeCode());

        var projectReport = reportService.projectReport(active.getId(), to, from, to);
        assertEquals(2, projectReport.totalTasks());
        assertEquals(1, projectReport.assignedEmployeeCount());
        assertEquals(new BigDecimal("40.00"), projectReport.activeAllocationPercentage());
        assertEquals(new BigDecimal("8.00"), projectReport.approvedLoggedHours());
        var activity = reportService.projectActivity(active.getId(), from, to);
        assertEquals(2, activity.approvedEntryCount());
        assertEquals(1, activity.contributingEmployeeCount());
        assertEquals(2, activity.tasksWithApprovedActivity());

        var employeeReport = reportService.employeeReport(enabled.getId(), from, to, to);
        assertEquals(new BigDecimal("8.00"), employeeReport.approvedLoggedHours());
        assertEquals(2, employeeReport.dailyHours().size());
        assertEquals(2, employeeReport.activeAllocations().size());
        assertEquals(3, employeeReport.assignedTaskCount());
        assertEquals(1, employeeReport.completedTaskCount());

        var activityTasks = reportService.taskReport(active.getId(), null, from, to, true,
                PageRequest.of(0, 10));
        var inactiveTasks = reportService.taskReport(planned.getId(), null, from, to, false,
                PageRequest.of(0, 10));
        assertEquals(2, activityTasks.totalElements());
        assertTrue(activityTasks.content().stream().allMatch(t -> t.hasApprovedActivity()
                && t.approvedLoggedHours().compareTo(BigDecimal.ZERO) > 0));
        assertEquals(1, inactiveTasks.totalElements());
        assertFalse(inactiveTasks.content().getFirst().hasApprovedActivity());
        assertEquals(2, reportService.projectUtilization(to).size());
    }

    private Employee employee(String username, String email, boolean enabled, String employeeCode) {
        User user = new User(); user.setUsername(username); user.setEmail(email);
        user.setPasswordHash("$2a$10$not-used-for-report-test-password-hash");
        user.setRole(Role.EMPLOYEE); user.setEnabled(enabled);
        user = userRepository.save(user);
        Employee employee = new Employee(); employee.setUser(user); employee.setEmployeeCode(employeeCode);
        employee.setFirstName("Report"); employee.setLastName("Employee");
        return employeeRepository.save(employee);
    }

    private Project project(String code, ProjectStatus status, LocalDate startDate) {
        Project project = new Project(); project.setCode(code); project.setName(code);
        project.setStatus(status); project.setStartDate(startDate); return projectRepository.save(project);
    }

    private Task task(Project project, Employee employee, String title, TaskStatus status) {
        Task task = new Task(); task.setProject(project); task.setAssignee(employee); task.setTitle(title);
        task.setStatus(status); task.setProgressPercent(status == TaskStatus.COMPLETED ? 100 : 0);
        return taskRepository.save(task);
    }

    private void saveAllocation(Employee employee, Project project, String percentage,
                                LocalDate start, LocalDate end, AllocationStatus status) {
        Allocation allocation = new Allocation(); allocation.setEmployee(employee); allocation.setProject(project);
        allocation.setAllocationPercentage(new BigDecimal(percentage)); allocation.setStartDate(start);
        allocation.setEndDate(end); allocation.setStatus(status); allocationRepository.save(allocation);
    }

    private void saveTimesheet(Employee employee, Task task, LocalDate date, String hours) {
        Timesheet timesheet = new Timesheet(); timesheet.setEmployee(employee); timesheet.setTask(task);
        timesheet.setWorkDate(date); timesheet.setWorkingHours(new BigDecimal(hours));
        timesheet.setStatus(TimesheetStatus.APPROVED); timesheetRepository.save(timesheet);
    }

    private static String randomSecret() {
        byte[] bytes = new byte[32]; new SecureRandom().nextBytes(bytes);
        return Base64.getEncoder().encodeToString(bytes);
    }
}
