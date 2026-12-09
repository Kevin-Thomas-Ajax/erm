package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.configuration.SecurityConfiguration;
import com.example.resourcemanagement.dto.report.DashboardResponse;
import com.example.resourcemanagement.dto.report.StatusCountResponse;
import com.example.resourcemanagement.security.*;
import com.example.resourcemanagement.service.auth.UserDetailsServiceImpl;
import com.example.resourcemanagement.service.report.ReportService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.Base64;
import java.util.List;

import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = ManagerReportController.class)
@Import({SecurityConfiguration.class, JwtAuthenticationFilter.class, JwtService.class,
        JsonAuthenticationEntryPoint.class, JsonAccessDeniedHandler.class})
class ManagerReportSecurityTests {
    private static final LocalDate FROM = LocalDate.of(2027, 1, 1);
    private static final LocalDate TO = LocalDate.of(2027, 1, 31);
    private static final LocalDate DATE = LocalDate.of(2027, 1, 15);

    @DynamicPropertySource
    static void jwtProperties(DynamicPropertyRegistry registry) {
        byte[] key = new byte[32]; new SecureRandom().nextBytes(key);
        registry.add("app.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    @Autowired MockMvc mockMvc;
    @MockBean ReportService reportService;
    @MockBean UserDetailsServiceImpl userDetailsService;

    @Test
    void managerCanReadDashboardAndUtilizationReports() throws Exception {
        when(reportService.dashboard(FROM, TO, DATE)).thenReturn(new DashboardResponse(5, 4, 3, 2, 1,
                0, 0, 6, List.of(new StatusCountResponse("TODO", 2)), FROM, TO,
                new BigDecimal("24.00"), 3, new BigDecimal("60.00")));
        mockMvc.perform(get("/api/manager/reports/dashboard")
                        .param("fromDate", FROM.toString()).param("toDate", TO.toString()).param("date", DATE.toString())
                        .with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalEmployees").value(5))
                .andExpect(jsonPath("$.activeAllocationCapacityUtilizationPercentage").value(60));
        mockMvc.perform(get("/api/manager/reports/utilization/underallocated")
                        .param("date", DATE.toString()).with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk());
        verify(reportService).dashboard(FROM, TO, DATE);
        verify(reportService).utilization(DATE, null, "UNDERALLOCATED");
    }

    @Test
    void employeeAndAnonymousCallersCannotAccessManagerReports() throws Exception {
        mockMvc.perform(get("/api/manager/reports/dashboard")
                        .param("fromDate", FROM.toString()).param("toDate", TO.toString()).param("date", DATE.toString())
                        .with(user("employee").roles("EMPLOYEE")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/manager/reports/tasks/status-counts").with(user("employee").roles("EMPLOYEE")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/manager/reports/dashboard")
                        .param("fromDate", FROM.toString()).param("toDate", TO.toString()).param("date", DATE.toString()))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(reportService);
    }
}
