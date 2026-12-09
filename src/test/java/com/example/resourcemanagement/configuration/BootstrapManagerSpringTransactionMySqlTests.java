package com.example.resourcemanagement.configuration;

import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.entity.User;
import com.example.resourcemanagement.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.aop.support.AopUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.LockSupport;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest
class BootstrapManagerSpringTransactionMySqlTests {
    private static final String SCHEMA = "resource_management";
    private static final String BOOTSTRAP_USERNAME = "spring.bootstrap.manager";

    @Container
    private static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.0.36")
            .withDatabaseName(SCHEMA)
            .withUsername("test_user")
            .withPassword("test_password")
            .withEnv("MYSQL_ROOT_HOST", "%");

    private static final String JWT_SECRET = randomSecret();

    @DynamicPropertySource
    static void applicationProperties(DynamicPropertyRegistry registry) {
        registry.add("DB_URL", MYSQL::getJdbcUrl);
        registry.add("DB_USERNAME", MYSQL::getUsername);
        registry.add("DB_PASSWORD", MYSQL::getPassword);
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("JWT_SECRET", () -> JWT_SECRET);
        registry.add("BOOTSTRAP_MANAGER_USERNAME", () -> BOOTSTRAP_USERNAME);
        registry.add("BOOTSTRAP_MANAGER_EMAIL", () -> "spring.bootstrap.manager@example.test");
        registry.add("BOOTSTRAP_MANAGER_PASSWORD", () -> "Secure-bootstrap-password-123");
    }

    @Autowired private BootstrapManagerInitializer initializer;
    @SpyBean private UserRepository userRepository;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private PlatformTransactionManager transactionManager;
    @SpyBean private PasswordEncoder passwordEncoder;

    private JdbcTemplate lockObserverTemplate;

    @BeforeEach
    void prepareForBootstrapAttempt() {
        assertTrue(AopUtils.isAopProxy(initializer),
                "BootstrapManagerInitializer must be invoked through its Spring transaction proxy");
        assertInstanceOf(JpaTransactionManager.class, transactionManager,
                "The test must use the production-configured JPA transaction manager");
        jdbcTemplate.update("DELETE FROM app_user WHERE role = 'MANAGER'");

        String observerUrl = MYSQL.getJdbcUrl().replace("/" + SCHEMA + "?", "/mysql?");
        lockObserverTemplate = new JdbcTemplate(
                new DriverManagerDataSource(observerUrl, "root", MYSQL.getPassword()));
    }

    @Test
    void lockRemainsHeldAfterManagerInsertUntilTheSpringTransactionCommits() throws Exception {
        CountDownLatch managerSaved = new CountDownLatch(1);
        CountDownLatch releaseFirst = new CountDownLatch(1);
        CountDownLatch secondStarted = new CountDownLatch(1);
        AtomicLong firstConnectionId = new AtomicLong();
        doAnswer(invocation -> {
            User saved = (User) invocation.callRealMethod();
            if (Thread.currentThread().getName().equals("spring-bootstrap-first")
                    && saved.getRole() == Role.MANAGER) {
                firstConnectionId.set(jdbcTemplate.queryForObject("SELECT CONNECTION_ID()", Long.class));
                managerSaved.countDown();
                if (!releaseFirst.await(15, TimeUnit.SECONDS)) {
                    throw new IllegalStateException("Timed out waiting to release first bootstrap transaction");
                }
            }
            return saved;
        }).when(userRepository).save(any(User.class));

        ExecutorService workers = workerPool("spring-bootstrap-first");
        try {
            var first = workers.submit(() -> initializer.run(arguments()));
            assertTrue(managerSaved.await(10, TimeUnit.SECONDS),
                    "First Spring-managed invocation did not reach Manager persistence");

            var second = workers.submit(() -> {
                secondStarted.countDown();
                initializer.run(arguments());
            });
            assertTrue(secondStarted.await(5, TimeUnit.SECONDS));
            awaitLockWait(firstConnectionId.get());

            assertEquals(0, countManagersFromObserver(),
                    "The inserted Manager must remain uncommitted while the first invocation is paused");
            releaseFirst.countDown();
            first.get(15, TimeUnit.SECONDS);
            second.get(15, TimeUnit.SECONDS);

            assertEquals(1, managerCount());
            assertEquals(BOOTSTRAP_USERNAME,
                    userRepository.findByUsernameIgnoreCase(BOOTSTRAP_USERNAME).orElseThrow().getUsername());
        } finally {
            releaseFirst.countDown();
            shutdownWorkers(workers);
        }
    }

    @Test
    void waitingSpringManagedInvocationContinuesAfterFirstInitializationRollsBack() throws Exception {
        CountDownLatch firstReachedEncoder = new CountDownLatch(1);
        CountDownLatch releaseFirst = new CountDownLatch(1);
        CountDownLatch secondStarted = new CountDownLatch(1);
        CountDownLatch retryReachedEncoder = new CountDownLatch(1);
        CountDownLatch releaseRetry = new CountDownLatch(1);
        AtomicLong firstConnectionId = new AtomicLong();
        AtomicBoolean firstEncode = new AtomicBoolean(true);
        doAnswer(invocation -> {
            if (Thread.currentThread().getName().equals("spring-bootstrap-failing")
                    && firstEncode.compareAndSet(true, false)) {
                firstConnectionId.set(jdbcTemplate.queryForObject("SELECT CONNECTION_ID()", Long.class));
                firstReachedEncoder.countDown();
                if (!releaseFirst.await(15, TimeUnit.SECONDS)) {
                    throw new IllegalStateException("Timed out waiting to fail first bootstrap transaction");
                }
                throw new IllegalStateException("Simulated bootstrap password encoder failure");
            }
            if (Thread.currentThread().getName().equals("spring-bootstrap-second")) {
                retryReachedEncoder.countDown();
                if (!releaseRetry.await(15, TimeUnit.SECONDS)) {
                    throw new IllegalStateException("Timed out waiting to release retry bootstrap transaction");
                }
            }
            return invocation.callRealMethod();
        }).when(passwordEncoder).encode(any(CharSequence.class));

        ExecutorService workers = workerPool("spring-bootstrap-failing");
        try {
            var failing = workers.submit(() -> initializer.run(arguments()));
            assertTrue(firstReachedEncoder.await(10, TimeUnit.SECONDS),
                    "First Spring-managed invocation did not reach password encoding");

            var retry = workers.submit(() -> {
                secondStarted.countDown();
                initializer.run(arguments());
            });
            assertTrue(secondStarted.await(5, TimeUnit.SECONDS));
            awaitLockWait(firstConnectionId.get());

            releaseFirst.countDown();
            ExecutionException failure = assertThrows(ExecutionException.class,
                    () -> failing.get(15, TimeUnit.SECONDS));
            assertInstanceOf(IllegalStateException.class, failure.getCause());
            assertTrue(retryReachedEncoder.await(10, TimeUnit.SECONDS),
                    "Waiting invocation did not continue after the first transaction rolled back");
            assertEquals(0, countManagersFromObserver(),
                    "The failed first transaction must not leave a Manager row before the retry saves");
            releaseRetry.countDown();
            retry.get(15, TimeUnit.SECONDS);

            assertEquals(1, managerCount());
            assertEquals(BOOTSTRAP_USERNAME,
                    userRepository.findByUsernameIgnoreCase(BOOTSTRAP_USERNAME).orElseThrow().getUsername());
        } finally {
            releaseFirst.countDown();
            releaseRetry.countDown();
            shutdownWorkers(workers);
        }
    }

    private void awaitLockWait(long firstConnectionId) throws InterruptedException {
        String sql = "SELECT COUNT(*) FROM performance_schema.data_lock_waits w " +
                "JOIN performance_schema.data_locks requested " +
                "ON requested.ENGINE = w.ENGINE AND requested.ENGINE_LOCK_ID = w.REQUESTING_ENGINE_LOCK_ID " +
                "JOIN performance_schema.threads blocker ON blocker.THREAD_ID = w.BLOCKING_THREAD_ID " +
                "WHERE requested.OBJECT_SCHEMA = ? AND requested.OBJECT_NAME = 'app_bootstrap_lock'";
        sql += " AND blocker.PROCESSLIST_ID = ?";
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (System.nanoTime() < deadline) {
            Integer waits = lockObserverTemplate.queryForObject(sql, Integer.class, SCHEMA, firstConnectionId);
            if (waits != null && waits > 0) return;
            LockSupport.parkNanos(TimeUnit.MILLISECONDS.toNanos(25));
            if (Thread.interrupted()) throw new InterruptedException("Interrupted while observing bootstrap lock wait");
        }
        fail("MySQL did not report a second Spring-managed invocation waiting on app_bootstrap_lock");
    }

    private int countManagersFromObserver() {
        Integer count = lockObserverTemplate.queryForObject(
                "SELECT COUNT(*) FROM `" + SCHEMA + "`.app_user WHERE role = 'MANAGER'", Integer.class);
        return count == null ? 0 : count;
    }

    private int managerCount() {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM app_user WHERE role = 'MANAGER'", Integer.class);
        return count == null ? 0 : count;
    }

    private ExecutorService workerPool(String firstThreadName) {
        AtomicInteger index = new AtomicInteger();
        return Executors.newFixedThreadPool(2, runnable -> {
            Thread thread = new Thread(runnable);
            thread.setName(index.getAndIncrement() == 0 ? firstThreadName : "spring-bootstrap-second");
            return thread;
        });
    }

    private void shutdownWorkers(ExecutorService workers) throws InterruptedException {
        workers.shutdown();
        if (!workers.awaitTermination(15, TimeUnit.SECONDS)) {
            workers.shutdownNow();
            assertTrue(workers.awaitTermination(5, TimeUnit.SECONDS),
                    "Bootstrap worker threads did not terminate after releasing test gates");
        }
    }

    private DefaultApplicationArguments arguments() {
        return new DefaultApplicationArguments(new String[0]);
    }

    private static String randomSecret() {
        byte[] secret = new byte[32];
        new SecureRandom().nextBytes(secret);
        return Base64.getEncoder().encodeToString(secret);
    }
}
