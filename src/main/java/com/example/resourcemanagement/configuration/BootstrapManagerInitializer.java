package com.example.resourcemanagement.configuration;

import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.entity.User;
import com.example.resourcemanagement.repository.UserRepository;
import com.example.resourcemanagement.validation.IdentifierNormalizer;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.nio.charset.StandardCharsets;

@Component
public class BootstrapManagerInitializer implements ApplicationRunner {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JdbcTemplate jdbcTemplate;
    private final String username;
    private final String email;
    private final String password;

    public BootstrapManagerInitializer(UserRepository userRepository, PasswordEncoder passwordEncoder, JdbcTemplate jdbcTemplate,
                                       @Value("${BOOTSTRAP_MANAGER_USERNAME:}") String username,
                                       @Value("${BOOTSTRAP_MANAGER_EMAIL:}") String email,
                                       @Value("${BOOTSTRAP_MANAGER_PASSWORD:}") String password) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jdbcTemplate = jdbcTemplate;
        this.username = username;
        this.email = email;
        this.password = password;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        jdbcTemplate.queryForObject(
                "SELECT lock_name FROM app_bootstrap_lock WHERE lock_name = ? FOR UPDATE",
                String.class, "manager-bootstrap");

        if (userRepository.existsByRole(Role.MANAGER)) return;

        boolean anyConfigured = !username.isBlank() || !email.isBlank() || !password.isBlank();
        if (!anyConfigured) {
            throw new IllegalStateException("No Manager account exists; configure the BOOTSTRAP_MANAGER_* environment variables for initial provisioning");
        }
        if (username.isBlank() || email.isBlank() || password.isBlank()) {
            throw new IllegalStateException("All BOOTSTRAP_MANAGER_USERNAME, BOOTSTRAP_MANAGER_EMAIL, and BOOTSTRAP_MANAGER_PASSWORD values must be set together");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalStateException("Bootstrap manager password must be no more than 72 UTF-8 bytes");
        }
        if (password.length() < 12) {
            throw new IllegalStateException("Bootstrap manager password must be at least 12 characters");
        }

        String normalizedUsername = IdentifierNormalizer.username(username);
        String normalizedEmail = IdentifierNormalizer.email(email);
        var existing = userRepository.findByUsernameIgnoreCase(normalizedUsername);
        if (existing.isPresent()) {
            if (existing.get().getRole() == Role.MANAGER) return;
            throw new IllegalStateException("Bootstrap username is already assigned to a non-manager account");
        }
        var existingEmail = userRepository.findByEmailIgnoreCase(normalizedEmail);
        if (existingEmail.isPresent()) {
            if (existingEmail.get().getRole() == Role.MANAGER) return;
            throw new IllegalStateException("Bootstrap email is already assigned to a non-manager account");
        }

        User manager = new User();
        manager.setUsername(normalizedUsername);
        manager.setEmail(normalizedEmail);
        manager.setPasswordHash(passwordEncoder.encode(password));
        manager.setRole(Role.MANAGER);
        manager.setEnabled(true);
        userRepository.save(manager);
    }
}
