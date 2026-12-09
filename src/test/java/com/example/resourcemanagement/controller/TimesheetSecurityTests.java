package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.configuration.SecurityConfiguration;
import com.example.resourcemanagement.dto.timesheet.TimesheetResponse;
import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.entity.TimesheetStatus;
import com.example.resourcemanagement.security.*;
import com.example.resourcemanagement.service.auth.UserDetailsServiceImpl;
import com.example.resourcemanagement.service.timesheet.TimesheetManagementService;
import com.example.resourcemanagement.service.timesheet.TimesheetWriteResult;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Base64;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {EmployeeTimesheetController.class, ManagerTimesheetController.class})
@Import({SecurityConfiguration.class, JwtAuthenticationFilter.class, JwtService.class,
        JsonAuthenticationEntryPoint.class, JsonAccessDeniedHandler.class})
class TimesheetSecurityTests {
    private static final LocalDate TODAY = LocalDate.now();
    @DynamicPropertySource
    static void jwtProperties(DynamicPropertyRegistry registry) {
        byte[] secret = new byte[32]; new SecureRandom().nextBytes(secret);
        registry.add("app.jwt.secret", () -> Base64.getEncoder().encodeToString(secret));
    }

    @Autowired MockMvc mockMvc;
    @MockBean TimesheetManagementService service;
    @MockBean UserDetailsServiceImpl userDetailsService;

    @Test
    void employeeCanSubmitAndPrincipalIdIsUsedRegardlessOfExtraIdentityOrStatusFields() throws Exception {
        UserPrincipal principal = new UserPrincipal(900L, "worker", "worker@example.test", null, Role.EMPLOYEE, true);
        var response = response(42L, 11L);
        when(service.submit(eq(900L), any())).thenReturn(new TimesheetWriteResult(response, true));

        mockMvc.perform(post("/api/employee/timesheets").with(user(principal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"taskId\":11,\"workDate\":\"" + TODAY +
                                "\",\"workingHours\":8.25,\"notes\":\"coding\",\"employeeId\":999,\"status\":\"PENDING\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.employeeId").value(42))
                .andExpect(jsonPath("$.status").value("APPROVED"));
        verify(service).submit(eq(900L), any());
    }

    @Test
    void employeeAndManagerRoutesEnforceRolesAndUnauthenticatedRequestsReturn401() throws Exception {
        mockMvc.perform(get("/api/employee/timesheets")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/manager/timesheets").with(user("worker").roles("EMPLOYEE")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/employee/timesheets").with(user("manager").roles("MANAGER")))
                .andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test
    void validationRejectsInvalidHoursAndFutureDateBeforeCallingService() throws Exception {
        UserPrincipal principal = new UserPrincipal(900L, "worker", "worker@example.test", null, Role.EMPLOYEE, true);
        mockMvc.perform(post("/api/employee/timesheets").with(user(principal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"taskId\":11,\"workDate\":\"" + TODAY.plusDays(1) + "\",\"workingHours\":0}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/employee/timesheets").with(user(principal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"taskId\":11,\"workDate\":\"" + TODAY + "\",\"workingHours\":24.001}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(service);
    }

    @Test
    void managerCanReadAllTimesheetsButCannotChangeHoursOrApprovalStatus() throws Exception {
        when(service.managerGet(11L)).thenReturn(response(42L, 11L));
        mockMvc.perform(get("/api/manager/timesheets/11").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.workingHours").value(8.25))
                .andExpect(jsonPath("$.status").value("APPROVED"));
        mockMvc.perform(put("/api/manager/timesheets/11").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"workingHours\":10,\"status\":\"REJECTED\"}"))
                .andExpect(status().isMethodNotAllowed());
        verify(service).managerGet(11L);
        verifyNoMoreInteractions(service);
    }

    private TimesheetResponse response(Long employeeId, Long taskId) {
        return new TimesheetResponse(11L, employeeId, "E-42", "Ava Employee", taskId, "Task",
                12L, "P-12", "Project", TODAY, new BigDecimal("8.25"),
                "coding", TimesheetStatus.APPROVED, Instant.now());
    }
}
