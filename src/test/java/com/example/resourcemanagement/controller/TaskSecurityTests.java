package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.configuration.SecurityConfiguration;
import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.dto.task.TaskResponse;
import com.example.resourcemanagement.entity.TaskStatus;
import com.example.resourcemanagement.entity.ProjectStatus;
import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.security.JsonAccessDeniedHandler;
import com.example.resourcemanagement.security.JsonAuthenticationEntryPoint;
import com.example.resourcemanagement.security.JwtAuthenticationFilter;
import com.example.resourcemanagement.security.JwtService;
import com.example.resourcemanagement.security.UserPrincipal;
import com.example.resourcemanagement.service.auth.UserDetailsServiceImpl;
import com.example.resourcemanagement.service.task.TaskManagementService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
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

@WebMvcTest(controllers = {ManagerTaskController.class, EmployeeTaskController.class})
@Import({SecurityConfiguration.class, JwtAuthenticationFilter.class, JwtService.class,
        JsonAuthenticationEntryPoint.class, JsonAccessDeniedHandler.class})
class TaskSecurityTests {
    @DynamicPropertySource
    static void jwtProperties(DynamicPropertyRegistry registry) {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        registry.add("app.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    @Autowired MockMvc mockMvc;
    @MockBean TaskManagementService taskManagementService;
    @MockBean UserDetailsServiceImpl userDetailsService;

    @Test
    void managerCanCreateFilterUpdateAssignCompleteAndCancelTasks() throws Exception {
        when(taskManagementService.create(any())).thenReturn(task(30L, 12L, 42L, TaskStatus.TODO, 0));
        when(taskManagementService.update(eq(30L), any())).thenReturn(task(30L, 12L, 42L, TaskStatus.TODO, 0));
        when(taskManagementService.assign(eq(30L), any())).thenReturn(task(30L, 12L, 42L, TaskStatus.TODO, 0));
        when(taskManagementService.complete(30L)).thenReturn(task(30L, 12L, 42L, TaskStatus.COMPLETED, 100));
        when(taskManagementService.cancel(31L)).thenReturn(task(31L, 12L, null, TaskStatus.CANCELLED, 0));
        when(taskManagementService.list(eq(12L), eq(42L), eq(TaskStatus.TODO), eq("release"), any(), any(), any()))
                .thenReturn(new PageResponse<>(List.of(task(30L, 12L, 42L, TaskStatus.TODO, 0)), 0, 20, 1, 1, true, true));

        mockMvc.perform(post("/api/manager/tasks").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"projectId":12,"assigneeId":42,"title":"Release","dueDate":"2027-01-20"}
                                """))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("TODO"));
        mockMvc.perform(get("/api/manager/tasks?projectId=12&assigneeId=42&status=TODO&title=release&dueFrom=2027-01-01&dueTo=2027-01-30")
                        .with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        mockMvc.perform(put("/api/manager/tasks/30").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"projectId":12,"title":"Release v2","dueDate":"2027-01-25"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/manager/tasks/30/assignment").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"assigneeId":42}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/manager/tasks/30/complete").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.progressPercent").value(100));
        mockMvc.perform(post("/api/manager/tasks/31/cancel").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CANCELLED"));
    }

    @Test
    void managerCanRetrieveTask() throws Exception {
        when(taskManagementService.getById(30L)).thenReturn(task(30L, 12L, 42L, TaskStatus.IN_PROGRESS, 30));
        mockMvc.perform(get("/api/manager/tasks/30").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.projectId").value(12))
                .andExpect(jsonPath("$.assigneeId").value(42));
        verify(taskManagementService).getById(30L);
    }

    @Test
    void employeeTaskEndpointsUseAuthenticatedPrincipalAndAllowOnlyProgressFields() throws Exception {
        UserPrincipal principal = new UserPrincipal(900L, "worker", "worker@example.test", null,
                Role.EMPLOYEE, true);
        when(taskManagementService.ownTasks(eq(900L), eq(12L), eq(TaskStatus.IN_PROGRESS), any(Pageable.class)))
                .thenReturn(new PageResponse<>(List.of(task(30L, 12L, 42L, TaskStatus.IN_PROGRESS, 50)), 0, 5, 1, 1, true, true));
        when(taskManagementService.ownTask(900L, 30L)).thenReturn(task(30L, 12L, 42L, TaskStatus.IN_PROGRESS, 50));
        when(taskManagementService.updateOwnProgress(eq(900L), eq(30L), any()))
                .thenReturn(task(30L, 12L, 42L, TaskStatus.IN_PROGRESS, 60));

        mockMvc.perform(get("/api/employee/tasks?employeeId=999&projectId=12&status=IN_PROGRESS&page=0&size=5")
                        .with(user(principal)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].assigneeId").value(42));
        mockMvc.perform(get("/api/employee/tasks/30?employeeId=999").with(user(principal)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(30));
        mockMvc.perform(put("/api/employee/tasks/30/progress").with(user(principal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"progressPercent":60,"status":"IN_PROGRESS","title":"Injected",
                                 "projectId":999,"assigneeId":999,"dueDate":"2030-01-01"}
                                """))
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Release task"))
                .andExpect(jsonPath("$.assigneeId").value(42));
        verify(taskManagementService).ownTasks(eq(900L), eq(12L), eq(TaskStatus.IN_PROGRESS), any(Pageable.class));
        verify(taskManagementService).ownTask(900L, 30L);
        verify(taskManagementService).updateOwnProgress(eq(900L), eq(30L), any());
        verify(taskManagementService, never()).list(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void employeesCannotCreateAssignCancelOrManageTaskMetadata() throws Exception {
        mockMvc.perform(post("/api/manager/tasks").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/manager/tasks/30/assignment").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"assigneeId":42}
                                """))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/manager/tasks/30/cancel").with(user("employee").roles("EMPLOYEE")))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/manager/tasks/30").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/manager/tasks")).andExpect(status().isUnauthorized());
        verifyNoInteractions(taskManagementService);
    }

    @Test
    void invalidTaskFieldsAndEmployeeProgressAreRejected() throws Exception {
        mockMvc.perform(post("/api/manager/tasks").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"projectId":12,"title":" "}
                                """))
                .andExpect(status().isBadRequest());
        UserPrincipal principal = new UserPrincipal(900L, "worker", "worker@example.test", null,
                Role.EMPLOYEE, true);
        mockMvc.perform(put("/api/employee/tasks/30/progress").with(user(principal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"progressPercent":101,"status":"IN_PROGRESS"}
                                """))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(taskManagementService);
    }

    private TaskResponse task(Long id, Long projectId, Long assigneeId, TaskStatus status, int progress) {
        return new TaskResponse(id, projectId, "P-" + projectId, "Project " + projectId,
                assigneeId, assigneeId == null ? null : "E-" + assigneeId,
                assigneeId == null ? null : "Ava Employee", "Release task", null,
                LocalDate.of(2027, 1, 20), status, progress);
    }
}
