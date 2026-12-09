package com.example.resourcemanagement.service.auth;

import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.aop.support.AopUtils;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.security.SecureRandom;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest
class RegistrationRollbackMySqlTests {
    @Container
    private static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.0.36")
            .withDatabaseName("resource_management")
            .withUsername("test_user")
            .withPassword("test_password");

    private static final String JWT_SECRET = randomSecret();

    @DynamicPropertySource
    static void applicationProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("app.jwt.secret", () -> JWT_SECRET);
        registry.add("BOOTSTRAP_MANAGER_USERNAME", () -> "integration.manager");
        registry.add("BOOTSTRAP_MANAGER_EMAIL", () -> "integration.manager@example.test");
        registry.add("BOOTSTRAP_MANAGER_PASSWORD", () -> "Secure-bootstrap-password-123");
    }

    @Autowired private AuthenticationService authenticationService;
    @Autowired private UserRepository userRepository;
    @Autowired private JdbcTemplate jdbcTemplate;
    @MockBean private EmployeeRepository employeeRepository;

    @Test
    void employeePersistenceFailureThroughSpringProxyRollsBackUserInsert() {
        assertTrue(AopUtils.isAopProxy(authenticationService),
                "AuthenticationService must be invoked through its Spring transaction proxy");
        when(employeeRepository.existsByEmployeeCode(anyString())).thenReturn(false);
        when(employeeRepository.save(any(Employee.class))).thenAnswer(invocation -> {
            assertTrue(userRepository.existsByUsernameIgnoreCase("rollback.employee"),
                    "User insert must be visible in the transaction before Employee persistence fails");
            throw new IllegalStateException("simulated Employee persistence failure");
        });

        assertThrows(IllegalStateException.class, () -> authenticationService.registerEmployee(
                new com.example.resourcemanagement.dto.auth.RegisterEmployeeRequest(
                        "rollback.employee", "rollback.employee@example.test", "Strong-password-123",
                        "E-ROLLBACK", "Rollback", "Employee", null, null, null)));

        assertTrue(userRepository.findByUsernameIgnoreCase("rollback.employee").isEmpty());
        assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM employee WHERE employee_code = 'E-ROLLBACK'", Integer.class));
        verify(employeeRepository).save(any(Employee.class));
    }

    private static String randomSecret() {
        byte[] secret = new byte[32];
        new SecureRandom().nextBytes(secret);
        return Base64.getEncoder().encodeToString(secret);
    }
}
