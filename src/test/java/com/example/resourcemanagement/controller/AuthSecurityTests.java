package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.configuration.SecurityConfiguration;
import com.example.resourcemanagement.dto.auth.LoginResponse;
import com.example.resourcemanagement.dto.auth.UserSummaryResponse;
import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.security.JsonAccessDeniedHandler;
import com.example.resourcemanagement.security.JsonAuthenticationEntryPoint;
import com.example.resourcemanagement.security.JwtAuthenticationFilter;
import com.example.resourcemanagement.security.JwtService;
import com.example.resourcemanagement.security.UserPrincipal;
import com.example.resourcemanagement.service.auth.AuthenticationService;
import com.example.resourcemanagement.service.auth.UserDetailsServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import java.security.SecureRandom;
import java.util.Base64;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {AuthController.class, SecurityProbeController.class})
@Import({SecurityConfiguration.class, JwtAuthenticationFilter.class, JwtService.class,
        JsonAuthenticationEntryPoint.class, JsonAccessDeniedHandler.class})
class AuthSecurityTests {
    @DynamicPropertySource
    static void jwtProperties(DynamicPropertyRegistry registry) {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        registry.add("app.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    @Autowired MockMvc mockMvc;
    @Autowired JwtService jwtService;
    @MockBean AuthenticationService authenticationService;
    @MockBean UserDetailsServiceImpl userDetailsService;

    @Test
    void managerCanAccessManagementEndpoint() throws Exception {
        mockMvc.perform(get("/api/manager/probe").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk()).andExpect(content().string("manager"));
    }

    @Test
    void employeeCannotAccessManagementEndpoint() throws Exception {
        mockMvc.perform(get("/api/manager/probe").with(user("employee").roles("EMPLOYEE")))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void employeeCanAccessEmployeeEndpoint() throws Exception {
        mockMvc.perform(get("/api/employee/probe").with(user("employee").roles("EMPLOYEE")))
                .andExpect(status().isOk()).andExpect(content().string("employee"));
    }

    @Test
    void managerCannotAccessEmployeeEndpoint() throws Exception {
        mockMvc.perform(get("/api/employee/probe").with(user("manager").roles("MANAGER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void unauthenticatedProtectedRequestReturns401() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void unclassifiedApiRoutesAreDeniedToBothRolesAndAnonymousUsers() throws Exception {
        mockMvc.perform(get("/api/unclassified/probe").with(user("manager").roles("MANAGER")))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value(403));
        mockMvc.perform(get("/api/unclassified/probe").with(user("employee").roles("EMPLOYEE")))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value(403));
        mockMvc.perform(get("/api/unclassified/probe"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void loginEndpointIsPublicAndReturnsTokenDetails() throws Exception {
        when(authenticationService.login("manager", "correct-password")).thenReturn(
                new LoginResponse("unit-test-token", "Bearer", 900,
                        new UserSummaryResponse(2L, "manager", "manager@example.test", Role.MANAGER)));

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"manager\",\"password\":\"correct-password\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value("unit-test-token"))
                .andExpect(jsonPath("$.user.role").value("MANAGER"));
    }

    @Test
    void signedBearerTokenAuthenticatesManagerRequest() throws Exception {
        UserPrincipal principal = new UserPrincipal(2L, "manager", "manager@example.test", "hash", Role.MANAGER, true);
        when(userDetailsService.loadUserById(2L)).thenReturn(principal);
        String token = jwtService.generateToken(principal);

        mockMvc.perform(get("/api/manager/probe").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(content().string("manager"));
    }

    @Test
    void currentUserEndpointReturnsBasicDetails() throws Exception {
        UserPrincipal principal = new UserPrincipal(3L, "employee", "employee@example.test", "hash", Role.EMPLOYEE, true);
        when(authenticationService.currentUser(principal)).thenReturn(
                new UserSummaryResponse(3L, "employee", "employee@example.test", Role.EMPLOYEE));

        mockMvc.perform(get("/api/auth/me").with(user(principal)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("employee"))
                .andExpect(jsonPath("$.role").value("EMPLOYEE"));
    }

    @Test
    void employeeRegistrationRequiresManagerRole() throws Exception {
        when(authenticationService.registerEmployee(any())).thenReturn(
                new UserSummaryResponse(1L, "new.employee", "new@example.test", Role.EMPLOYEE));
        String request = """
                {"username":"new.employee","email":"new@example.test","password":"Strong-password-123",
                 "employeeCode":"E-101","firstName":"New","lastName":"Employee"}
                """;
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(request)
                        .with(user("manager").roles("MANAGER")))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.role").value("EMPLOYEE"));
        verify(authenticationService).registerEmployee(any());

        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(request)
                        .with(user("employee").roles("EMPLOYEE")))
                .andExpect(status().isForbidden());
        verifyNoMoreInteractions(authenticationService);
    }

    @Test
    void unauthenticatedEmployeeRegistrationReturns401() throws Exception {
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(authenticationService);
    }
}
