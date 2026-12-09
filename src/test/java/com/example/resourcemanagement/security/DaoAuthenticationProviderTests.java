package com.example.resourcemanagement.security;

import com.example.resourcemanagement.entity.Role;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DaoAuthenticationProviderTests {
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder(4);
    private UserDetailsService userDetailsService;
    private AuthenticationManager authenticationManager;

    @BeforeEach
    void setUp() {
        UserPrincipal manager = new UserPrincipal(1L, "manager", "manager@example.test",
                passwordEncoder.encode("correct-password"), Role.MANAGER, true);
        userDetailsService = mock(UserDetailsService.class);
        when(userDetailsService.loadUserByUsername("manager")).thenReturn(manager);
        when(userDetailsService.loadUserByUsername("unknown"))
                .thenThrow(new UsernameNotFoundException("User not found"));
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(userDetailsService);
        provider.setPasswordEncoder(passwordEncoder);
        authenticationManager = new ProviderManager(provider);
    }

    @Test
    void correctPasswordAuthenticates() {
        var result = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken("manager", "correct-password"));
        assertTrue(result.isAuthenticated());
        assertEquals("manager", result.getName());
        assertNull(((UserPrincipal) result.getPrincipal()).getPassword());
    }

    @Test
    void incorrectPasswordIsRejected() {
        assertThrows(BadCredentialsException.class, () -> authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken("manager", "wrong-password")));
    }

    @Test
    void unknownUsernameIsRejectedWithoutRevealingAccountExistence() {
        assertThrows(BadCredentialsException.class, () -> authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken("unknown", "any-password")));
    }
}
