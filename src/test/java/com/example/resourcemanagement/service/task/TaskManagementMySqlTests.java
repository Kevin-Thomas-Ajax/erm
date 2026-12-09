package com.example.resourcemanagement.service.task;

import com.example.resourcemanagement.dto.task.TaskCreateRequest;
import com.example.resourcemanagement.entity.Allocation;
import com.example.resourcemanagement.entity.AllocationStatus;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.Project;
import com.example.resourcemanagement.entity.ProjectStatus;
import com.example.resourcemanagement.entity.Task;
import com.example.resourcemanagement.entity.TaskStatus;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.repository.AllocationRepository;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.ProjectRepository;
import com.example.resourcemanagement.repository.TaskRepository;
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
class TaskManagementMySqlTests {
    private static final String JWT_SECRET = randomSecret();
    @Container
    private static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.0.36")
            .withDatabaseName("resource_management")
            .withUsername("test_user")
            .withPassword("test_password");

    @DynamicPropertySource
    static void applicationProperties(DynamicPropertyRegistry registry) {
        registry.add("DB_URL", MYSQL::getJdbcUrl);
        registry.add("DB_USERNAME", MYSQL::getUsername);
        registry.add("DB_PASSWORD", MYSQL::getPassword);
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("JWT_SECRET", () -> JWT_SECRET);
        registry.add("BOOTSTRAP_MANAGER_USERNAME", () -> "task.integration.manager");
        registry.add("BOOTSTRAP_MANAGER_EMAIL", () -> "task.integration.manager@example.test");
        registry.add("BOOTSTRAP_MANAGER_PASSWORD", () -> "Secure-task-password-123");
    }

    @Autowired TaskManagementService taskService;
    @Autowired TaskRepository taskRepository;
    @Autowired AllocationRepository allocationRepository;
    @Autowired EmployeeRepository employeeRepository;
    @Autowired ProjectRepository projectRepository;

    @BeforeEach
    void cleanDatabase() {
        taskRepository.deleteAll();
        allocationRepository.deleteAll();
        projectRepository.deleteAll();
        employeeRepository.deleteAll();
    }

    @Test
    void allocationCoverageAndTaskFilteringUseTheExistingMySqlSchema() {
        LocalDate projectStart = LocalDate.of(2027, 1, 1);
        Employee employee = employeeRepository.save(employee());
        Project project = projectRepository.save(project(projectStart));
        Allocation allocation = new Allocation();
        allocation.setEmployee(employee);
        allocation.setProject(project);
        allocation.setAllocationPercentage(new BigDecimal("50.00"));
        allocation.setStartDate(projectStart.plusDays(4));
        allocation.setEndDate(projectStart.plusDays(19));
        allocation.setStatus(AllocationStatus.ACTIVE);
        allocationRepository.save(allocation);

        var assigned = taskService.create(new TaskCreateRequest(project.getId(), employee.getId(),
                "Boundary task", null, projectStart.plusDays(19)));
        assertEquals(employee.getId(), assigned.assigneeId());
        assertThrows(ResourceConflictException.class, () -> taskService.create(new TaskCreateRequest(
                project.getId(), employee.getId(), "Outside allocation", null, projectStart.plusDays(20))));

        Task unassigned = new Task();
        unassigned.setProject(project);
        unassigned.setTitle("Unassigned task");
        unassigned.setStatus(TaskStatus.TODO);
        unassigned.setProgressPercent(0);
        taskRepository.save(unassigned);

        var page = taskService.list(project.getId(), null, null, null, null, null, PageRequest.of(0, 10));
        assertEquals(2, page.totalElements(), "Manager listing should include assigned and unassigned tasks");
        assertTrue(page.content().stream().anyMatch(task -> task.assigneeId() == null));
        assertEquals(1, taskRepository.findFiltered(project.getId(), employee.getId(), TaskStatus.TODO,
                null, null, null, PageRequest.of(0, 10)).getTotalElements());

        allocation.setStatus(AllocationStatus.CANCELLED);
        allocationRepository.save(allocation);
        assertThrows(ResourceConflictException.class, () -> taskService.create(new TaskCreateRequest(
                project.getId(), employee.getId(), "Cancelled allocation", null, projectStart.plusDays(10))));
    }

    private Employee employee() {
        Employee employee = new Employee();
        employee.setEmployeeCode("E-TASK-INT");
        employee.setFirstName("Task");
        employee.setLastName("Employee");
        return employee;
    }

    private Project project(LocalDate start) {
        Project project = new Project();
        project.setCode("P-TASK-INT");
        project.setName("Task Integration Project");
        project.setStartDate(start);
        project.setEndDate(start.plusDays(30));
        project.setStatus(ProjectStatus.ACTIVE);
        return project;
    }

    private static String randomSecret() {
        byte[] secret = new byte[32];
        new SecureRandom().nextBytes(secret);
        return Base64.getEncoder().encodeToString(secret);
    }
}
