package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.configuration.SecurityConfiguration;
import com.example.resourcemanagement.dto.employee.EmployeeResponse;
import com.example.resourcemanagement.dto.skill.EmployeeSkillResponse;
import com.example.resourcemanagement.dto.skill.SkillResponse;
import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.security.JsonAccessDeniedHandler;
import com.example.resourcemanagement.security.JsonAuthenticationEntryPoint;
import com.example.resourcemanagement.security.JwtAuthenticationFilter;
import com.example.resourcemanagement.security.JwtService;
import com.example.resourcemanagement.security.UserPrincipal;
import com.example.resourcemanagement.service.auth.UserDetailsServiceImpl;
import com.example.resourcemanagement.service.employee.EmployeeManagementService;
import com.example.resourcemanagement.service.skill.SkillManagementService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.Base64;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {
        ManagerEmployeeController.class,
        EmployeeProfileController.class,
        ManagerSkillController.class,
        ManagerEmployeeSkillController.class,
        EmployeeSkillController.class
})
@Import({SecurityConfiguration.class, JwtAuthenticationFilter.class, JwtService.class,
        JsonAuthenticationEntryPoint.class, JsonAccessDeniedHandler.class})
class EmployeeAndSkillSecurityTests {
    @DynamicPropertySource
    static void jwtProperties(DynamicPropertyRegistry registry) {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        registry.add("app.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    @Autowired MockMvc mockMvc;
    @MockBean EmployeeManagementService employeeManagementService;
    @MockBean SkillManagementService skillManagementService;
    @MockBean UserDetailsServiceImpl userDetailsService;

    @Test
    void managerCreatesEmployeeAndReceivesSafeProfileResponse() throws Exception {
        when(employeeManagementService.create(any())).thenReturn(employee(20L, 30L));
        String request = """
                {"username":"new.employee","email":"new@example.test","password":"Strong-password-123",
                 "employeeCode":"E-20","firstName":"New","lastName":"Employee"}
                """;

        mockMvc.perform(post("/api/manager/employees").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON).content(request))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.employeeCode").value("E-20"))
                .andExpect(jsonPath("$.email").value("new@example.test"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
        verify(employeeManagementService).create(any());
    }

    @Test
    void employeeCannotCreateOrListCompanyEmployees() throws Exception {
        mockMvc.perform(post("/api/manager/employees").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/manager/employees").with(user("employee").roles("EMPLOYEE")))
                .andExpect(status().isForbidden());
        verifyNoInteractions(employeeManagementService);
    }

    @Test
    void unauthenticatedManagerApiReturns401() throws Exception {
        mockMvc.perform(get("/api/manager/employees")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/employee/profile")).andExpect(status().isUnauthorized());
    }

    @Test
    void managerDirectoryHonorsRequestedPageAndSize() throws Exception {
        when(employeeManagementService.list(any(Pageable.class))).thenAnswer(invocation ->
                Page.<EmployeeResponse>empty(invocation.getArgument(0)));

        mockMvc.perform(get("/api/manager/employees?page=1&size=5").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.number").value(1))
                .andExpect(jsonPath("$.size").value(5));

        var pageable = org.mockito.ArgumentCaptor.forClass(Pageable.class);
        verify(employeeManagementService).list(pageable.capture());
        org.junit.jupiter.api.Assertions.assertEquals(1, pageable.getValue().getPageNumber());
        org.junit.jupiter.api.Assertions.assertEquals(5, pageable.getValue().getPageSize());
    }

    @Test
    void managerCanUpdateEmployeeDetails() throws Exception {
        when(employeeManagementService.update(eq(20L), any())).thenReturn(employee(20L, 30L));
        mockMvc.perform(put("/api/manager/employees/20").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"employeeCode\":\"E-20\",\"firstName\":\"New\",\"lastName\":\"Employee\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(20));
        verify(employeeManagementService).update(eq(20L), any());
    }

    @Test
    void profileAndSkillsUseOnlyTheAuthenticatedUserId() throws Exception {
        UserPrincipal principal = principal(41L, Role.EMPLOYEE);
        when(employeeManagementService.ownProfile(41L)).thenReturn(employee(20L, 41L));
        when(skillManagementService.ownSkills(41L)).thenReturn(List.of(new EmployeeSkillResponse(3L, "Java", "Platform", 4)));
        when(skillManagementService.updateOwnSkills(eq(41L), any())).thenReturn(
                List.of(new EmployeeSkillResponse(3L, "Java", "Platform", 5)));

        mockMvc.perform(get("/api/employee/profile?employeeId=999").with(user(principal)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(20));
        mockMvc.perform(get("/api/employee/skills?employeeId=999").with(user(principal)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].skillId").value(3));
        mockMvc.perform(put("/api/employee/skills").with(user(principal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skills\":[{\"skillId\":3,\"proficiencyLevel\":5}]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].proficiencyLevel").value(5));

        verify(employeeManagementService).ownProfile(41L);
        verify(skillManagementService).ownSkills(41L);
        verify(skillManagementService).updateOwnSkills(eq(41L), any());
        verify(employeeManagementService, never()).getById(999L);
    }

    @Test
    void employeeCannotAddressAnotherProfileByPathAndCanUpdateOnlySelf() throws Exception {
        UserPrincipal principal = principal(41L, Role.EMPLOYEE);
        when(employeeManagementService.updateOwnProfile(eq(41L), any())).thenReturn(employee(20L, 41L));

        mockMvc.perform(get("/api/employee/profile/999").with(user(principal)))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/api/employee/profile").with(user(principal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firstName\":\"Alex\",\"lastName\":\"Employee\",\"role\":\"MANAGER\",\"enabled\":false}"))
                .andExpect(status().isOk());

        verify(employeeManagementService).updateOwnProfile(eq(41L), any());
        verify(employeeManagementService, never()).getById(999L);
    }

    @Test
    void managerCannotUseEmployeeSelfService() throws Exception {
        mockMvc.perform(get("/api/employee/profile").with(user("manager").roles("MANAGER")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/employee/skills").with(user("manager").roles("MANAGER")))
                .andExpect(status().isForbidden());
        verifyNoInteractions(employeeManagementService, skillManagementService);
    }

    @Test
    void invalidEmployeeProfileAndSkillInputsReturnBadRequest() throws Exception {
        UserPrincipal principal = principal(41L, Role.EMPLOYEE);
        mockMvc.perform(put("/api/employee/profile").with(user(principal))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"lastName\":\"Employee\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/api/employee/skills").with(user(principal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skills\":[{\"skillId\":3,\"proficiencyLevel\":0}]}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(employeeManagementService, skillManagementService);
    }

    @Test
    void managersManageSkillCatalogueAndEmployeesCannot() throws Exception {
        when(skillManagementService.create(any())).thenReturn(new SkillResponse(3L, "Java", "Platform", true));
        mockMvc.perform(post("/api/manager/skills").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Java\",\"category\":\"Platform\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.id").value(3));
        mockMvc.perform(post("/api/manager/skills").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Java\"}"))
                .andExpect(status().isForbidden());
        verify(skillManagementService).create(any());
        verifyNoMoreInteractions(skillManagementService);
    }

    @Test
    void managerCanUpdateSkillAndEmployeeCannot() throws Exception {
        when(skillManagementService.update(eq(3L), any())).thenReturn(new SkillResponse(3L, "Java", "Platform", false));
        mockMvc.perform(put("/api/manager/skills/3").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Java\",\"category\":\"Platform\",\"active\":false}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));
        mockMvc.perform(put("/api/manager/skills/3").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Java\",\"active\":false}"))
                .andExpect(status().isForbidden());
        verify(skillManagementService).update(eq(3L), any());
        verifyNoMoreInteractions(skillManagementService);
    }

    @Test
    void managerCanViewAndUpdateSkillsForAnEmployee() throws Exception {
        when(skillManagementService.skillsForEmployee(20L)).thenReturn(List.of(
                new EmployeeSkillResponse(3L, "Java", "Platform", 4)));
        when(skillManagementService.updateEmployeeSkills(eq(20L), any())).thenReturn(List.of(
                new EmployeeSkillResponse(3L, "Java", "Platform", 5)));

        mockMvc.perform(get("/api/manager/employees/20/skills").with(user("manager").roles("MANAGER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].skillName").value("Java"));
        mockMvc.perform(put("/api/manager/employees/20/skills").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skills\":[{\"skillId\":3,\"proficiencyLevel\":5}]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].proficiencyLevel").value(5));
        verify(skillManagementService).skillsForEmployee(20L);
        verify(skillManagementService).updateEmployeeSkills(eq(20L), any());
    }

    @Test
    void employeeCannotUseManagerEmployeeSkillEndpoints() throws Exception {
        mockMvc.perform(get("/api/manager/employees/20/skills").with(user("employee").roles("EMPLOYEE")))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/manager/employees/20/skills").with(user("employee").roles("EMPLOYEE"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skills\":[{\"skillId\":3,\"proficiencyLevel\":5}]}"))
                .andExpect(status().isForbidden());
        verifyNoInteractions(skillManagementService);
    }

    @Test
    void blankSkillNameFailsBeanValidation() throws Exception {
        mockMvc.perform(post("/api/manager/skills").with(user("manager").roles("MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\" \"}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(skillManagementService);
    }

    private static EmployeeResponse employee(Long id, Long userId) {
        return new EmployeeResponse(id, "E-20", "New", "Employee", "Engineer", "Platform",
                LocalDate.of(2025, 1, 1), userId, "new.employee", "new@example.test");
    }

    private static UserPrincipal principal(Long id, Role role) {
        return new UserPrincipal(id, "employee", "employee@example.test", "hash", role, true);
    }
}
