package com.example.resourcemanagement.service.auth;

import com.example.resourcemanagement.dto.auth.RegisterEmployeeRequest;
import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.entity.User;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.UserRepository;
import com.example.resourcemanagement.security.JwtService;
import com.example.resourcemanagement.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthenticationServiceTests {
    @Mock AuthenticationManager authenticationManager;
    @Mock JwtService jwtService;
    @Mock UserRepository userRepository;
    @Mock EmployeeRepository employeeRepository;
    @Mock PasswordEncoder passwordEncoder;

    private AuthenticationService service;

    @BeforeEach
    void setUp() {
        service = new AuthenticationService(authenticationManager, jwtService, userRepository, employeeRepository, passwordEncoder);
    }

    @Test
    void successfulLoginReturnsAccessTokenAndUserDetails() {
        UserPrincipal principal = new UserPrincipal(7L, "manager", "manager@example.test", "hash", Role.MANAGER, true);
        Authentication authenticated = new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
        when(authenticationManager.authenticate(any(Authentication.class))).thenReturn(authenticated);
        when(jwtService.generateToken(principal)).thenReturn("signed-token");
        when(jwtService.getExpirationSeconds()).thenReturn(900L);

        var result = service.login("manager", "correct-password");

        assertEquals("signed-token", result.accessToken());
        assertEquals("Bearer", result.tokenType());
        assertEquals(900, result.expiresInSeconds());
        assertEquals(Role.MANAGER, result.user().role());
    }

    @Test
    void invalidPasswordIsRejectedByAuthenticationManager() {
        when(authenticationManager.authenticate(any(Authentication.class)))
                .thenThrow(new BadCredentialsException("bad credentials"));
        assertThrows(BadCredentialsException.class, () -> service.login("manager", "wrong-password"));
        verifyNoInteractions(jwtService);
    }

    @Test
    void unknownUsernameIsRejectedByAuthenticationManager() {
        when(authenticationManager.authenticate(any(Authentication.class)))
                .thenThrow(new BadCredentialsException("bad credentials"));
        assertThrows(BadCredentialsException.class, () -> service.login("unknown-user", "any-password"));
        verifyNoInteractions(jwtService);
    }

    @Test
    void registrationStoresOnlyBcryptHash() {
        PasswordEncoder bcrypt = new BCryptPasswordEncoder(4);
        service = new AuthenticationService(authenticationManager, jwtService, userRepository, employeeRepository, bcrypt);
        when(userRepository.existsByUsernameIgnoreCase("new.employee")).thenReturn(false);
        when(userRepository.existsByEmailIgnoreCase("new@example.test")).thenReturn(false);
        when(employeeRepository.existsByEmployeeCode("E-101")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            saved.setId(101L);
            return saved;
        });
        when(employeeRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        String rawPassword = "Strong-password-123";

        var result = service.registerEmployee(new RegisterEmployeeRequest(
                "New.Employee", "New@example.test", rawPassword, "E-101", "New", "Employee", null, null, null));

        var userCaptor = org.mockito.ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        String storedHash = userCaptor.getValue().getPasswordHash();
        assertNotEquals(rawPassword, storedHash);
        assertTrue(bcrypt.matches(rawPassword, storedHash));
        assertEquals(Role.EMPLOYEE, result.role());
        assertEquals("new.employee", result.username());
        assertEquals("new@example.test", result.email());
        assertEquals("new.employee", userCaptor.getValue().getUsername());
        assertEquals("new@example.test", userCaptor.getValue().getEmail());
        verify(employeeRepository).save(argThat(employee -> employee.getUser() == userCaptor.getValue()));
    }

    @Test
    void duplicateUsernameIsRejected() {
        when(userRepository.existsByUsernameIgnoreCase("new.employee")).thenReturn(true);
        RegisterEmployeeRequest request = registrationRequest("New.Employee", "new@example.test");

        assertThrows(ResourceConflictException.class, () -> service.registerEmployee(request));
        verify(userRepository, never()).save(any(User.class));
        verifyNoInteractions(employeeRepository, passwordEncoder);
    }

    @Test
    void caseVariantDuplicateEmailIsRejectedAfterNormalization() {
        when(userRepository.existsByUsernameIgnoreCase("new.employee")).thenReturn(false);
        when(userRepository.existsByEmailIgnoreCase("kevin@example.com")).thenReturn(true);
        RegisterEmployeeRequest request = registrationRequest("New.Employee", "Kevin@Example.com");

        assertThrows(ResourceConflictException.class, () -> service.registerEmployee(request));
        verify(userRepository).existsByEmailIgnoreCase("kevin@example.com");
        verify(userRepository, never()).save(any(User.class));
        verifyNoInteractions(employeeRepository, passwordEncoder);
    }

    @Test
    void employeeCreationFailurePropagatesAfterUserSave() {
        when(userRepository.existsByUsernameIgnoreCase("new.employee")).thenReturn(false);
        when(userRepository.existsByEmailIgnoreCase("new@example.test")).thenReturn(false);
        when(employeeRepository.existsByEmployeeCode("E-101")).thenReturn(false);
        when(passwordEncoder.encode("Strong-password-123")).thenReturn("bcrypt-test-hash");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            saved.setId(202L);
            return saved;
        });
        when(employeeRepository.save(any())).thenThrow(new IllegalStateException("employee persistence failed"));

        assertThrows(IllegalStateException.class,
                () -> service.registerEmployee(registrationRequest("New.Employee", "New@example.test")));

        verify(userRepository).save(argThat(user -> user.getRole() == Role.EMPLOYEE));
        verify(employeeRepository).save(any());
    }

    @Test
    void rejectsWhitespaceAndUnicodeInUsernames() {
        for (String username : java.util.List.of(" new.employee", "new.employee ", "new\temployee",
                "new\nemployee", "usérname")) {
            assertThrows(IllegalArgumentException.class,
                    () -> service.registerEmployee(registrationRequest(username, "new@example.test")), username);
        }
        verifyNoInteractions(userRepository, employeeRepository, passwordEncoder);
    }

    @Test
    void rejectsWhitespaceAndUnicodeInEmails() {
        for (String email : java.util.List.of(" new@example.test", "new@example.test ", "new\t@example.test",
                "new\n@example.test", "josé@example.test", "local%part@example.test")) {
            assertThrows(IllegalArgumentException.class,
                    () -> service.registerEmployee(registrationRequest("new.employee", email)), email);
        }
        verifyNoInteractions(userRepository, employeeRepository, passwordEncoder);
    }

    private RegisterEmployeeRequest registrationRequest(String username, String email) {
        return new RegisterEmployeeRequest(username, email, "Strong-password-123", "E-101",
                "New", "Employee", null, null, null);
    }
}
