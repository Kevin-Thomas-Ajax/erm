package com.example.resourcemanagement.service.allocation;

import com.example.resourcemanagement.dto.allocation.AllocationRequest;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.Project;
import com.example.resourcemanagement.entity.ProjectStatus;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.repository.AllocationRepository;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.ProjectRepository;
import com.example.resourcemanagement.entity.AllocationStatus;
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
import java.util.List;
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
class AllocationConcurrencyMySqlTests {
    private static final String SCHEMA = "resource_management";
    private static final String JWT_SECRET = randomSecret();

    @Container
    private static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.0.36")
            .withDatabaseName(SCHEMA)
            .withUsername("test_user")
            .withPassword("test_password")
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
        registry.add("BOOTSTRAP_MANAGER_USERNAME", () -> "allocation.manager");
        registry.add("BOOTSTRAP_MANAGER_EMAIL", () -> "allocation.manager@example.test");
        registry.add("BOOTSTRAP_MANAGER_PASSWORD", () -> "Secure-allocation-password-123");
    }

    @Autowired AllocationManagementService allocationService;
    @Autowired AllocationRepository allocationRepository;
    @Autowired EmployeeRepository employeeRepository;
    @Autowired ProjectRepository projectRepository;
    @Autowired JdbcTemplate jdbcTemplate;
    @SpyBean AllocationRepository allocationRepositorySpy;

    private JdbcTemplate observer;

    @BeforeEach
    void cleanAndConnectObserver() {
        allocationRepository.deleteAll();
        projectRepository.deleteAll();
        employeeRepository.deleteAll();
        String observerUrl = MYSQL.getJdbcUrl().replace("/" + SCHEMA + "?", "/mysql?");
        DataSource observerDataSource = new DriverManagerDataSource(observerUrl, "root", MYSQL.getPassword());
        observer = new JdbcTemplate(observerDataSource);
    }

    @Test
    void concurrentAllocationsForOneEmployeeSerializeAndOnlyOneCanConsumeTheRemainingCapacity() throws Exception {
        Employee employee = employeeRepository.save(employee("E-CONCURRENT"));
        Project firstProject = projectRepository.save(project("P-CONCURRENT-1"));
        Project secondProject = projectRepository.save(project("P-CONCURRENT-2"));
        CountDownLatch firstPassedCapacityCheck = new CountDownLatch(1);
        CountDownLatch releaseFirst = new CountDownLatch(1);
        CountDownLatch secondReachedCapacityCheck = new CountDownLatch(1);
        AtomicLong firstConnectionId = new AtomicLong();

        doAnswer(invocation -> {
            @SuppressWarnings("unchecked")
            List<com.example.resourcemanagement.entity.Allocation> overlaps =
                    (List<com.example.resourcemanagement.entity.Allocation>) invocation.callRealMethod();
            String worker = Thread.currentThread().getName();
            if (worker.equals("allocation-first")) {
                firstConnectionId.set(jdbcTemplate.queryForObject("SELECT CONNECTION_ID()", Long.class));
                firstPassedCapacityCheck.countDown();
                if (!releaseFirst.await(15, TimeUnit.SECONDS)) {
                    throw new IllegalStateException("Timed out waiting to release first allocation transaction");
                }
            } else if (worker.equals("allocation-second")) {
                secondReachedCapacityCheck.countDown();
            }
            return overlaps;
        }).when(allocationRepositorySpy).findOverlapping(anyLong(), eq(AllocationStatus.ACTIVE),
                any(LocalDate.class), nullable(LocalDate.class), nullable(Long.class));

        AtomicInteger workerNumber = new AtomicInteger();
        ExecutorService workers = Executors.newFixedThreadPool(2, runnable -> new Thread(runnable,
                workerNumber.getAndIncrement() == 0 ? "allocation-first" : "allocation-second"));
        try {
            var first = workers.submit(() -> allocationService.create(request(employee.getId(), firstProject.getId())));
            assertTrue(firstPassedCapacityCheck.await(10, TimeUnit.SECONDS),
                    "First transaction did not complete its capacity query");
            var second = workers.submit(() -> allocationService.create(request(employee.getId(), secondProject.getId())));

            awaitEmployeeLockWait(firstConnectionId.get());
            assertEquals(0, observer.queryForObject("SELECT COUNT(*) FROM `" + SCHEMA + "`.allocation", Integer.class),
                    "The first request must still be paused before insert while holding the employee lock");
            assertEquals(1L, secondReachedCapacityCheck.getCount(),
                    "Second transaction must wait for the employee lock before querying overlaps");

            releaseFirst.countDown();
            first.get(15, TimeUnit.SECONDS);
            ExecutionException rejected = assertThrows(ExecutionException.class, () -> second.get(15, TimeUnit.SECONDS));
            assertInstanceOf(ResourceConflictException.class, rejected.getCause());
            assertEquals(0, secondReachedCapacityCheck.getCount());
            assertEquals(1, allocationRepository.count());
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
            if (Thread.interrupted()) throw new InterruptedException("Interrupted while observing employee row lock");
        }
        fail("MySQL did not report a second allocation transaction waiting on the employee row");
    }

    private Employee employee(String code) {
        Employee employee = new Employee();
        employee.setEmployeeCode(code);
        employee.setFirstName("Concurrent");
        employee.setLastName("Employee");
        return employee;
    }

    private Project project(String code) {
        Project project = new Project();
        project.setCode(code);
        project.setName(code);
        project.setStartDate(LocalDate.of(2027, 1, 1));
        project.setStatus(ProjectStatus.ACTIVE);
        return project;
    }

    private AllocationRequest request(Long employeeId, Long projectId) {
        return new AllocationRequest(employeeId, projectId, new BigDecimal("60.00"),
                LocalDate.of(2027, 1, 1), LocalDate.of(2027, 3, 31));
    }

    private static String randomSecret() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return Base64.getEncoder().encodeToString(bytes);
    }
}
