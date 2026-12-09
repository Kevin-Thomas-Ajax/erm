package com.example.resourcemanagement.service.timesheet;

import com.example.resourcemanagement.dto.timesheet.TimesheetCreateRequest;
import com.example.resourcemanagement.entity.*;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.Base64;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.LockSupport;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.doAnswer;

@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest
class TimesheetConcurrencyMySqlTests {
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
        registry.add("BOOTSTRAP_MANAGER_USERNAME", () -> "timesheet.manager");
        registry.add("BOOTSTRAP_MANAGER_EMAIL", () -> "timesheet.manager@example.test");
        registry.add("BOOTSTRAP_MANAGER_PASSWORD", () -> "Secure-timesheet-password-123");
    }

    @Autowired TimesheetManagementService service;
    @Autowired TimesheetRepository timesheetRepository;
    @Autowired EmployeeRepository employeeRepository;
    @Autowired TaskRepository taskRepository;
    @Autowired ProjectRepository projectRepository;
    @Autowired UserRepository userRepository;
    @Autowired JdbcTemplate jdbcTemplate;
    @SpyBean TimesheetRepository timesheetRepositorySpy;
    private JdbcTemplate observer;

    @BeforeEach
    void cleanAndConnectObserver() {
        timesheetRepository.deleteAll();
        taskRepository.deleteAll();
        employeeRepository.deleteAll();
        projectRepository.deleteAll();
        userRepository.findByUsernameIgnoreCase("timesheet.employee").ifPresent(userRepository::delete);
        String observerUrl = MYSQL.getJdbcUrl().replace("/" + SCHEMA + "?", "/mysql?");
        DataSource observerDataSource = new DriverManagerDataSource(observerUrl, "root", MYSQL.getPassword());
        observer = new JdbcTemplate(observerDataSource);
    }

    @Test
    void concurrentDailyWritesWaitForEmployeeLockAndSecondCannotExceedTwentyFourHours() throws Exception {
        User login = new User();
        login.setUsername("timesheet.employee"); login.setEmail("timesheet.employee@example.test");
        login.setPasswordHash("$2a$10$test-hash-not-used-for-login"); login.setRole(Role.EMPLOYEE);
        login = userRepository.save(login);
        Employee employee = new Employee(); employee.setUser(login); employee.setEmployeeCode("TS-CONCURRENT");
        employee.setFirstName("Time"); employee.setLastName("Employee");
        employee = employeeRepository.save(employee);
        Project project = new Project(); project.setCode("TS-PROJ"); project.setName("Timesheet project");
        project.setStartDate(LocalDate.now().minusDays(30)); project.setStatus(ProjectStatus.ACTIVE);
        project = projectRepository.save(project);
        Task firstTask = task(project, employee, "First"); firstTask = taskRepository.save(firstTask);
        Task secondTask = task(project, employee, "Second"); secondTask = taskRepository.save(secondTask);
        Long userId = login.getId(); Long firstTaskId = firstTask.getId(); Long secondTaskId = secondTask.getId();
        LocalDate workDate = LocalDate.now();

        CountDownLatch firstReachedAggregate = new CountDownLatch(1);
        CountDownLatch releaseFirst = new CountDownLatch(1);
        CountDownLatch secondReachedAggregate = new CountDownLatch(1);
        AtomicLong firstConnectionId = new AtomicLong();
        doAnswer(invocation -> {
            BigDecimal total = (BigDecimal) invocation.callRealMethod();
            String thread = Thread.currentThread().getName();
            if (thread.equals("timesheet-first")) {
                firstConnectionId.set(jdbcTemplate.queryForObject("SELECT CONNECTION_ID()", Long.class));
                firstReachedAggregate.countDown();
                if (!releaseFirst.await(20, TimeUnit.SECONDS)) {
                    throw new IllegalStateException("Timed out waiting to release first timesheet transaction");
                }
            } else if (thread.equals("timesheet-second")) {
                secondReachedAggregate.countDown();
            }
            return total;
        }).when(timesheetRepositorySpy).sumHoursForEmployeeOnDate(anyLong(), any(LocalDate.class));

        AtomicInteger threadNumber = new AtomicInteger();
        ExecutorService workers = Executors.newFixedThreadPool(2, runnable -> new Thread(runnable,
                threadNumber.getAndIncrement() == 0 ? "timesheet-first" : "timesheet-second"));
        try {
            var first = workers.submit(() -> service.submit(userId,
                    new TimesheetCreateRequest(firstTaskId, workDate, new BigDecimal("13.00"), "first")));
            assertTrue(firstReachedAggregate.await(10, TimeUnit.SECONDS), "First transaction did not reach daily aggregate");
            var second = workers.submit(() -> service.submit(userId,
                    new TimesheetCreateRequest(secondTaskId, workDate, new BigDecimal("12.00"), "second")));

            awaitEmployeeLockWait(firstConnectionId.get());
            assertEquals(1L, secondReachedAggregate.getCount(),
                    "Second transaction must still be blocked before its daily aggregate query");
            releaseFirst.countDown();
            first.get(15, TimeUnit.SECONDS);
            ExecutionException rejected = assertThrows(ExecutionException.class, () -> second.get(15, TimeUnit.SECONDS));
            assertInstanceOf(ResourceConflictException.class, rejected.getCause());
            assertEquals(1, timesheetRepository.count());
            assertEquals(new BigDecimal("13.00"), timesheetRepository.sumHoursForEmployeeOnDate(employee.getId(), workDate));
            assertEquals(0L, secondReachedAggregate.getCount());
        } finally {
            releaseFirst.countDown();
            workers.shutdownNow();
            assertTrue(workers.awaitTermination(10, TimeUnit.SECONDS));
        }
    }

    private void awaitEmployeeLockWait(long blockingConnectionId) throws InterruptedException {
        String sql = "SELECT COUNT(*) FROM performance_schema.data_lock_waits w " +
                "JOIN performance_schema.data_locks requested " +
                "ON requested.ENGINE = w.ENGINE AND requested.ENGINE_LOCK_ID = w.REQUESTING_ENGINE_LOCK_ID " +
                "JOIN performance_schema.threads blocker ON blocker.THREAD_ID = w.BLOCKING_THREAD_ID " +
                "WHERE requested.OBJECT_SCHEMA = ? AND requested.OBJECT_NAME = 'employee' " +
                "AND blocker.PROCESSLIST_ID = ?";
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (System.nanoTime() < deadline) {
            Integer waits = observer.queryForObject(sql, Integer.class, SCHEMA, blockingConnectionId);
            if (waits != null && waits > 0) return;
            LockSupport.parkNanos(TimeUnit.MILLISECONDS.toNanos(25));
            if (Thread.interrupted()) throw new InterruptedException("Interrupted while observing employee lock wait");
        }
        fail("MySQL did not report the second timesheet transaction waiting on the employee row");
    }

    private Task task(Project project, Employee employee, String title) {
        Task task = new Task(); task.setProject(project); task.setAssignee(employee); task.setTitle(title);
        task.setStatus(TaskStatus.IN_PROGRESS); task.setProgressPercent(10); return task;
    }

    private static String randomSecret() {
        byte[] bytes = new byte[32]; new SecureRandom().nextBytes(bytes);
        return Base64.getEncoder().encodeToString(bytes);
    }
}
