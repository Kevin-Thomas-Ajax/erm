package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.configuration.SecurityConfiguration;
import com.example.resourcemanagement.dto.allocation.AllocationResponse;
import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.entity.AllocationStatus;
import com.example.resourcemanagement.entity.ProjectStatus;
import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.security.JsonAccessDeniedHandler;
import com.example.resourcemanagement.security.JsonAuthenticationEntryPoint;
import com.example.resourcemanagement.security.JwtAuthenticationFilter;
import com.example.resourcemanagement.security.JwtService;
import com.example.resourcemanagement.security.UserPrincipal;
import com.example.resourcemanagement.service.allocation.AllocationManagementService;
import com.example.resourcemanagement.service.auth.UserDetailsServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.Base64;
import java.util.List;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {ManagerAllocationController.class, EmployeeAllocationController.class})
@Import({SecurityConfiguration.class, JwtAuthenticationFilter.class, JwtService.class,
        JsonAuthenticationEntryPoint.class, JsonAccessDeniedHandler.class})
class AllocationSecurityTests {
    @DynamicPropertySource
    static void jwtProperties(DynamicPropertyRegistry registry) {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        registry.add("app.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    @Autowired MockMvc mockMvc;
    @MockBean AllocationManagementService allocationManagementService;
    @MockBean UserDetailsServiceImpl userDetailsService;

    @Test
    void managerCreatesAndFiltersAllocations() throws Exception {
        when(allocationManagementService.create(any())).thenReturn(allocation(4L, 42L, 12L));
        when(allocationManagementService.list(eq(42L), eq(12L), eq(AllocationStatus.ACTIVE),
                eq(LocalDate.of(2027, 1, 1)), eq(LocalDate.of(2027, 2, 1)), any(Pageable.class)))
                .thenReturn(new PageResponse<>(List.of(allocation(4L, 42L, 12L)), 0, 20, 1, 1, true, true));

        mockMvc.perform(post("/api/manager/allocations").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"employeeId":42,"projectId":12,"allocationPercentage":50.00,
                                 "startDate":"2027-01-01","endDate":"2027-03-01"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.allocationPercentage").value(50.00))
                .andExpect(jsonPath("$.employeeId").value(42));
        mockMvc.perform(get("/api/manager/allocations?employeeId=42&projectId=12&status=ACTIVE&fromDate=2027-01-01&toDate=2027-02-01")
                        .with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].projectCode").value("P-12"))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void managerCanReadScopedAllocationListsAndEndOrCancel() throws Exception {
        when(allocationManagementService.forProject(eq(12L), any())).thenReturn(PageResponse.from(
                new org.springframework.data.domain.PageImpl<>(List.of(allocation(4L, 42L, 12L)))));
        when(allocationManagementService.forEmployee(eq(42L), any())).thenReturn(PageResponse.from(
                new org.springframework.data.domain.PageImpl<>(List.of(allocation(4L, 42L, 12L)))));
        when(allocationManagementService.end(eq(4L), any())).thenReturn(allocation(4L, 42L, 12L));
        when(allocationManagementService.cancel(4L)).thenReturn(allocation(4L, 42L, 12L));

        mockMvc.perform(get("/api/manager/projects/12/allocations").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/manager/employees/42/allocations").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/manager/allocations/4/end").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"endDate":"2027-01-20"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/manager/allocations/4/cancel").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk());
        verify(allocationManagementService).forProject(eq(12L), any());
        verify(allocationManagementService).forEmployee(eq(42L), any());
    }

    @Test
    void managerCanRetrieveAndUpdateAnAllocation() throws Exception {
        when(allocationManagementService.getById(4L)).thenReturn(allocation(4L, 42L, 12L));
        when(allocationManagementService.update(eq(4L), any())).thenReturn(allocation(4L, 42L, 12L));

        mockMvc.perform(get("/api/manager/allocations/4").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(4));
        mockMvc.perform(put("/api/manager/allocations/4").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"employeeId":42,"projectId":12,"allocationPercentage":40.00,
                                 "startDate":"2027-01-01","endDate":"2027-03-01"}
                                """))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACTIVE"));
        verify(allocationManagementService).getById(4L);
        verify(allocationManagementService).update(eq(4L), any());
    }

    @Test
    void employeeCanOnlyListAllocationsForPrincipalRegardlessOfQueryIds() throws Exception {
        UserPrincipal principal = new UserPrincipal(900L, "employee", "employee@example.test", null,
                Role.EMPLOYEE, true);
        when(allocationManagementService.ownAllocations(eq(900L), any())).thenReturn(
                new PageResponse<>(List.of(allocation(4L, 42L, 12L)), 0, 20, 1, 1, true, true));

        mockMvc.perform(get("/api/employee/allocations?employeeId=999&page=1&size=5").with(user(principal)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].projectName").value("Project 12"));
        verify(allocationManagementService).ownAllocations(eq(900L), any());
        verify(allocationManagementService, never()).forEmployee(anyLong(), any());
    }

    @Test
    void employeesCannotCreateUpdateOrEndAllocationsAndUnauthenticatedGets401() throws Exception {
        mockMvc.perform(post("/api/manager/allocations").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/manager/allocations/4").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/manager/allocations/4/end").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"endDate":"2027-01-20"}
                                """))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/employee/allocations")).andExpect(status().isUnauthorized());
        verifyNoInteractions(allocationManagementService);
    }

    @Test
    void invalidAllocationPercentageAndDatesFailValidation() throws Exception {
        mockMvc.perform(post("/api/manager/allocations").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"employeeId":42,"projectId":12,"allocationPercentage":100.001,
                                 "startDate":"2027-02-01","endDate":"2027-01-01"}
                                """))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(allocationManagementService);
    }

    private AllocationResponse allocation(Long id, Long employeeId, Long projectId) {
        return new AllocationResponse(id, employeeId, "E-" + employeeId, "Ava", "Employee", projectId,
                "P-" + projectId, "Project " + projectId, ProjectStatus.ACTIVE, new BigDecimal("50.00"),
                LocalDate.of(2027, 1, 1), LocalDate.of(2027, 3, 1), AllocationStatus.ACTIVE);
    }
}
