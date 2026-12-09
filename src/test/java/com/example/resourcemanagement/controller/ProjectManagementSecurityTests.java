package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.configuration.SecurityConfiguration;
import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.dto.project.ProjectRequirementResponse;
import com.example.resourcemanagement.dto.project.ProjectResponse;
import com.example.resourcemanagement.dto.project.ProjectSummaryResponse;
import com.example.resourcemanagement.entity.ProjectStatus;
import com.example.resourcemanagement.security.JsonAccessDeniedHandler;
import com.example.resourcemanagement.security.JsonAuthenticationEntryPoint;
import com.example.resourcemanagement.security.JwtAuthenticationFilter;
import com.example.resourcemanagement.security.JwtService;
import com.example.resourcemanagement.service.auth.UserDetailsServiceImpl;
import com.example.resourcemanagement.service.project.ProjectManagementService;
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
import java.time.LocalDate;
import java.util.Base64;
import java.util.List;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {ManagerProjectController.class, ManagerProjectRequirementController.class})
@Import({SecurityConfiguration.class, JwtAuthenticationFilter.class, JwtService.class,
        JsonAuthenticationEntryPoint.class, JsonAccessDeniedHandler.class})
class ProjectManagementSecurityTests {
    @DynamicPropertySource
    static void jwtProperties(DynamicPropertyRegistry registry) {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        registry.add("app.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    @Autowired MockMvc mockMvc;
    @MockBean ProjectManagementService projectManagementService;
    @MockBean UserDetailsServiceImpl userDetailsService;

    @Test
    void managerCanCreateProjectAndListWithFilters() throws Exception {
        when(projectManagementService.create(any())).thenReturn(project(1L, ProjectStatus.PLANNED));
        when(projectManagementService.list(eq("Apollo"), eq(ProjectStatus.ACTIVE), any())).thenReturn(
                new PageResponse<>(List.of(new ProjectSummaryResponse(1L, "P-1", "Apollo",
                        LocalDate.of(2026, 1, 1), null, ProjectStatus.ACTIVE)), 0, 20, 1, 1, true, true));

        mockMvc.perform(post("/api/manager/projects").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"P-1","name":"Apollo","startDate":"2026-01-01"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.status").value("PLANNED"));
        mockMvc.perform(get("/api/manager/projects?name=Apollo&status=ACTIVE")
                        .with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].name").value("Apollo"))
                .andExpect(jsonPath("$.totalElements").value(1));
        verify(projectManagementService).list(eq("Apollo"), eq(ProjectStatus.ACTIVE), any());
    }

    @Test
    void managerCanRetrieveProjectAndManageRequirements() throws Exception {
        when(projectManagementService.getById(1L)).thenReturn(project(1L, ProjectStatus.ACTIVE));
        when(projectManagementService.addRequirement(eq(1L), any()))
                .thenReturn(new ProjectRequirementResponse(4L, 7L, "Java", "Engineering", 3, 2));
        when(projectManagementService.getRequirements(1L)).thenReturn(
                List.of(new ProjectRequirementResponse(4L, 7L, "Java", "Engineering", 3, 2)));
        when(projectManagementService.updateRequirement(eq(1L), eq(4L), any()))
                .thenReturn(new ProjectRequirementResponse(4L, 7L, "Java", "Engineering", 5, 3));

        mockMvc.perform(get("/api/manager/projects/1").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.requirements").isArray());
        mockMvc.perform(post("/api/manager/projects/1/requirements").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"skillId":7,"minimumProficiency":3,"requiredCount":2}
                                """))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.skillName").value("Java"));
        mockMvc.perform(get("/api/manager/projects/1/requirements").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].requiredCount").value(2));
        mockMvc.perform(put("/api/manager/projects/1/requirements/4").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"skillId":7,"minimumProficiency":5,"requiredCount":3}
                                """))
                .andExpect(status().isOk()).andExpect(jsonPath("$.minimumProficiency").value(5));
        mockMvc.perform(delete("/api/manager/projects/1/requirements/4").with(user("manager").roles("MANAGER")))
                .andExpect(status().isNoContent());
    }

    @Test
    void employeesCannotModifyProjectsOrRequirements() throws Exception {
        mockMvc.perform(post("/api/manager/projects").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/manager/projects/1").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/manager/projects/1/requirements/4")
                        .with(user("employee").roles("EMPLOYEE")))
                .andExpect(status().isForbidden());
        verifyNoInteractions(projectManagementService);
    }

    @Test
    void unauthenticatedProjectRequestReturns401() throws Exception {
        mockMvc.perform(get("/api/manager/projects")).andExpect(status().isUnauthorized());
    }

    @Test
    void invalidDatesAndRequirementProficiencyAreRejected() throws Exception {
        mockMvc.perform(post("/api/manager/projects").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"P-1","name":"Apollo","startDate":"2026-06-01","endDate":"2026-05-01"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("endDate")));
        mockMvc.perform(post("/api/manager/projects/1/requirements").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"skillId":7,"minimumProficiency":6,"requiredCount":2}
                                """))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(projectManagementService);
    }

    private ProjectResponse project(Long id, ProjectStatus status) {
        return new ProjectResponse(id, "P-1", "Apollo", "Description", LocalDate.of(2026, 1, 1), null,
                status, List.of());
    }
}
