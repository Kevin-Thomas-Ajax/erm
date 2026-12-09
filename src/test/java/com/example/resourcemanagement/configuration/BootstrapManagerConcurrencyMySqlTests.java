package com.example.resourcemanagement.configuration;

import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.entity.User;
import com.example.resourcemanagement.repository.UserRepository;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.LockSupport;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@Testcontainers(disabledWithoutDocker = true)
class BootstrapManagerConcurrencyMySqlTests {
    @Container
    private static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.0.36")
            .withDatabaseName("resource_management")
            .withUsername("test_user")
            .withPassword("test_password")
            .withEnv("MYSQL_ROOT_HOST", "%");

    private String schema;
    private String jdbcUrl;
    private DriverManagerDataSource dataSource;
    private JdbcTemplate jdbcTemplate;
    private JdbcTemplate lockObserverTemplate;
    private TransactionTemplate transactionTemplate;
    private UserRepository userRepository;

    @BeforeEach
    void createMigratedDatabase() throws Exception {
        schema = "bootstrap_test_" + UUID.randomUUID().toString().replace("-", "");
        try (Connection connection = DriverManager.getConnection(MYSQL.getJdbcUrl(), "root", MYSQL.getPassword());
             Statement statement = connection.createStatement()) {
            statement.execute("CREATE DATABASE `" + schema + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs");
            statement.execute("GRANT ALL PRIVILEGES ON `" + schema + "`.* TO 'test_user'@'%'");
        }
        jdbcUrl = MYSQL.getJdbcUrl().replace("/" + MYSQL.getDatabaseName() + "?", "/" + schema + "?");
        dataSource = new DriverManagerDataSource(jdbcUrl, MYSQL.getUsername(), MYSQL.getPassword());
        jdbcTemplate = new JdbcTemplate(dataSource);
        String observerUrl = MYSQL.getJdbcUrl().replace("/" + MYSQL.getDatabaseName() + "?", "/mysql?");
        lockObserverTemplate = new JdbcTemplate(new DriverManagerDataSource(observerUrl, "root", MYSQL.getPassword()));
        Flyway.configure().dataSource(jdbcUrl, MYSQL.getUsername(), MYSQL.getPassword())
                .locations("classpath:db/migration").target(MigrationVersion.fromVersion("1")).load().migrate();
        Flyway.configure().dataSource(jdbcUrl, MYSQL.getUsername(), MYSQL.getPassword())
                .locations("classpath:db/migration").load().migrate();
        transactionTemplate = new TransactionTemplate(new DataSourceTransactionManager(dataSource));
        userRepository = mock(UserRepository.class);
        when(userRepository.existsByRole(Role.MANAGER)).thenAnswer(invocation -> {
            Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM app_user WHERE role = 'MANAGER'", Integer.class);
            return count != null && count > 0;
        });
        when(userRepository.findByUsernameIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            jdbcTemplate.update("INSERT INTO app_user (username, email, password_hash, role, enabled) VALUES (?, ?, ?, ?, ?)",
                    user.getUsername(), user.getEmail(), user.getPasswordHash(), user.getRole().name(), user.isEnabled());
            return user;
        });
    }

    @AfterEach
    void dropSchema() throws Exception {
        if (schema == null) return;
        try (Connection connection = DriverManager.getConnection(MYSQL.getJdbcUrl(), "root", MYSQL.getPassword());
             Statement statement = connection.createStatement()) {
            try {
                statement.execute("REVOKE ALL PRIVILEGES ON `" + schema + "`.* FROM 'test_user'@'%'");
            } finally {
                statement.execute("DROP DATABASE IF EXISTS `" + schema + "`");
            }
        }
    }

    @Test
    void concurrentInitializersCreateOnlyOneManagerAndReleaseTheLockAtTransactionEnd() throws Exception {
        CountDownLatch firstReachedEncoding = new CountDownLatch(1);
        CountDownLatch releaseFirst = new CountDownLatch(1);
        CountDownLatch secondConnectionAcquired = new CountDownLatch(1);
        AtomicLong firstConnectionId = new AtomicLong();
        AtomicLong secondConnectionId = new AtomicLong();
        PasswordEncoder encoder = mock(PasswordEncoder.class);
        AtomicBoolean firstEncoding = new AtomicBoolean(true);
        when(encoder.encode(anyString())).thenAnswer(invocation -> {
            if (Thread.currentThread().getName().equals("bootstrap-first") && firstEncoding.compareAndSet(true, false)) {
                firstReachedEncoding.countDown();
                if (!releaseFirst.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Test timed out waiting to release first initializer");
            }
            return "encoded-for-test";
        });
        when(userRepository.existsByRole(Role.MANAGER)).thenAnswer(invocation -> {
            Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM app_user WHERE role = 'MANAGER'", Integer.class);
            return count != null && count > 0;
        });

        BootstrapManagerInitializer first = initializer(encoder, "first-manager", "first@example.test");
        BootstrapManagerInitializer second = initializer(encoder, "second-manager", "second@example.test");
        AtomicInteger threadNumber = new AtomicInteger();
        ExecutorService pool = Executors.newFixedThreadPool(2, runnable -> {
            Thread thread = new Thread(runnable);
            thread.setName(threadNumber.getAndIncrement() == 0 ? "bootstrap-first" : "bootstrap-second");
            return thread;
        });
        try {
            var firstFuture = pool.submit(() -> transactionTemplate.executeWithoutResult(status -> {
                firstConnectionId.set(jdbcTemplate.queryForObject("SELECT CONNECTION_ID()", Long.class));
                first.run(new DefaultApplicationArguments(new String[0]));
            }));
            assertTrue(firstReachedEncoding.await(5, TimeUnit.SECONDS));
            var secondFuture = pool.submit(() -> transactionTemplate.executeWithoutResult(status -> {
                secondConnectionId.set(jdbcTemplate.queryForObject("SELECT CONNECTION_ID()", Long.class));
                secondConnectionAcquired.countDown();
                second.run(new DefaultApplicationArguments(new String[0]));
            }));
            assertTrue(secondConnectionAcquired.await(5, TimeUnit.SECONDS),
                    "Second transaction did not acquire its database connection");
            assertNotEquals(firstConnectionId.get(), secondConnectionId.get(),
                    "Concurrent initializers must use separate MySQL connections");
            awaitSecondConnectionLockWait(firstConnectionId.get(), secondConnectionId.get());
            releaseFirst.countDown();
            firstFuture.get(10, TimeUnit.SECONDS);
            secondFuture.get(10, TimeUnit.SECONDS);

            assertEquals(1, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM app_user WHERE role = 'MANAGER'", Integer.class));
            assertEquals("first-manager", jdbcTemplate.queryForObject(
                    "SELECT username FROM app_user WHERE role = 'MANAGER'", String.class));
        } finally {
            releaseFirst.countDown();
            pool.shutdownNow();
        }
    }

    private void awaitSecondConnectionLockWait(long firstId, long secondId) throws InterruptedException {
        String sql = "SELECT COUNT(*) FROM performance_schema.data_lock_waits w " +
                "JOIN performance_schema.data_locks requested " +
                "ON requested.ENGINE = w.ENGINE AND requested.ENGINE_LOCK_ID = w.REQUESTING_ENGINE_LOCK_ID " +
                "JOIN performance_schema.threads requester ON requester.THREAD_ID = w.REQUESTING_THREAD_ID " +
                "JOIN performance_schema.threads blocker ON blocker.THREAD_ID = w.BLOCKING_THREAD_ID " +
                "WHERE requested.OBJECT_SCHEMA = ? AND requested.OBJECT_NAME = 'app_bootstrap_lock' " +
                "AND requester.PROCESSLIST_ID = ? AND blocker.PROCESSLIST_ID = ?";
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (System.nanoTime() < deadline) {
            Integer waitCount = lockObserverTemplate.queryForObject(sql, Integer.class, schema, secondId, firstId);
            if (waitCount != null && waitCount > 0) return;
            LockSupport.parkNanos(TimeUnit.MILLISECONDS.toNanos(25));
            if (Thread.interrupted()) throw new InterruptedException("Interrupted while observing MySQL lock wait");
        }
        fail("MySQL did not report the second connection waiting on the first connection's app_bootstrap_lock row");
    }

    private BootstrapManagerInitializer initializer(PasswordEncoder encoder, String username, String email) {
        return new BootstrapManagerInitializer(userRepository, encoder, jdbcTemplate,
                username, email, "Secure-bootstrap-password-123");
    }
}
