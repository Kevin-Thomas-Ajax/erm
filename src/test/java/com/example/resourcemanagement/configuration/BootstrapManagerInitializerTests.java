package com.example.resourcemanagement.configuration;

import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.entity.User;
import com.example.resourcemanagement.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class BootstrapManagerInitializerTests {
    private UserRepository userRepository;
    private PasswordEncoder passwordEncoder;
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        passwordEncoder = mock(PasswordEncoder.class);
        jdbcTemplate = mock(JdbcTemplate.class);
        when(jdbcTemplate.queryForObject(anyString(), eq(String.class), eq("manager-bootstrap")))
                .thenReturn("manager-bootstrap");
        when(userRepository.findByUsernameIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(passwordEncoder.encode(anyString())).thenReturn("bcrypt-test-hash");
    }

    @Test
    void createsManagerWhenNoneExistsAndCredentialsAreConfigured() {
        when(userRepository.existsByRole(Role.MANAGER)).thenReturn(false);
        BootstrapManagerInitializer initializer = initializer("First.Manager", "first@example.com", "Secure-password-123");

        initializer.run(new DefaultApplicationArguments(new String[0]));

        var captor = org.mockito.ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertEquals("first.manager", captor.getValue().getUsername());
        assertEquals("first@example.com", captor.getValue().getEmail());
        assertEquals(Role.MANAGER, captor.getValue().getRole());
        assertEquals("bcrypt-test-hash", captor.getValue().getPasswordHash());
    }

    @Test
    void repeatedInitializationDoesNotCreateAnotherManager() {
        when(userRepository.existsByRole(Role.MANAGER)).thenReturn(false, true);
        BootstrapManagerInitializer initializer = initializer("first", "first@example.com", "Secure-password-123");

        initializer.run(new DefaultApplicationArguments(new String[0]));
        initializer.run(new DefaultApplicationArguments(new String[0]));

        verify(userRepository, times(1)).save(any(User.class));
    }

    @Test
    void existingManagerSkipsBootstrapEvenWhenConfiguredIdentityDiffers() {
        when(userRepository.existsByRole(Role.MANAGER)).thenReturn(true);
        BootstrapManagerInitializer initializer = initializer("different", "different@example.com", "Different-password-123");

        assertDoesNotThrow(() -> initializer.run(new DefaultApplicationArguments(new String[0])));

        verify(userRepository, never()).save(any(User.class));
        verifyNoInteractions(passwordEncoder);
    }

    @Test
    void missingCredentialsOnFreshDatabaseFailSafely() {
        when(userRepository.existsByRole(Role.MANAGER)).thenReturn(false);
        BootstrapManagerInitializer initializer = initializer("", "", "");

        assertThrows(IllegalStateException.class, () -> initializer.run(new DefaultApplicationArguments(new String[0])));
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void incompleteCredentialsOnFreshDatabaseFailSafely() {
        when(userRepository.existsByRole(Role.MANAGER)).thenReturn(false);
        BootstrapManagerInitializer initializer = initializer("manager", "", "some-password");

        assertThrows(IllegalStateException.class, () -> initializer.run(new DefaultApplicationArguments(new String[0])));
        verify(userRepository, never()).save(any(User.class));
    }

    private BootstrapManagerInitializer initializer(String username, String email, String password) {
        return new BootstrapManagerInitializer(userRepository, passwordEncoder, jdbcTemplate, username, email, password);
    }
}
