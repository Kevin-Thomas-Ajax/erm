package com.example.resourcemanagement.service.employee;

import com.example.resourcemanagement.dto.auth.RegisterEmployeeRequest;
import com.example.resourcemanagement.dto.auth.UserSummaryResponse;
import com.example.resourcemanagement.dto.employee.EmployeeProfileUpdateRequest;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.entity.User;
import com.example.resourcemanagement.mapper.EmployeeMapper;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.service.auth.AuthenticationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmployeeManagementServiceTests {
    @Mock EmployeeRepository employeeRepository;
    @Mock AuthenticationService authenticationService;

    private EmployeeManagementService service;

    @BeforeEach
    void setUp() {
        service = new EmployeeManagementService(employeeRepository, authenticationService, new EmployeeMapper());
    }

    @Test
    void managerCreationReusesEmployeeRegistrationAndReturnsSafeEmployeeDto() {
        RegisterEmployeeRequest request = new RegisterEmployeeRequest("new.employee", "new@example.test",
                "Strong-password-123", "E-201", "New", "Employee", "Engineer", "Platform", null);
        when(authenticationService.registerEmployee(request)).thenReturn(
                new UserSummaryResponse(12L, "new.employee", "new@example.test", Role.EMPLOYEE));
        when(employeeRepository.findByUserId(12L)).thenReturn(Optional.of(employee(31L, 12L)));

        var response = service.create(request);

        assertEquals(31L, response.id());
        assertEquals("new.employee", response.username());
        assertEquals("new@example.test", response.email());
        assertFalse(java.util.Arrays.stream(response.getClass().getRecordComponents())
                .map(java.lang.reflect.RecordComponent::getName)
                .anyMatch(name -> name.toLowerCase().contains("password")));
        verify(authenticationService).registerEmployee(request);
    }

    @Test
    void directoryReturnsPagedEmployeeDtos() {
        var pageable = PageRequest.of(1, 5);
        Employee employee = employee(31L, 12L);
        when(employeeRepository.findAll(pageable)).thenReturn(new PageImpl<>(
                List.of(employee, employee(32L, 13L), employee(33L, 14L)), pageable, 8));

        var page = service.list(pageable);

        assertEquals(1, page.getNumber());
        assertEquals(5, page.getSize());
        assertEquals(8, page.getTotalElements());
        assertEquals("new.employee", page.getContent().getFirst().username());
    }

    @Test
    void searchMatchesNameAndAccountEmail() {
        var pageable = PageRequest.of(0, 20);
        when(employeeRepository.findByFirstNameContainingIgnoreCaseOrLastNameContainingIgnoreCaseOrUser_EmailContainingIgnoreCase(
                "kevin", "kevin", "kevin", pageable))
                .thenReturn(new PageImpl<>(List.of(employee(31L, 12L)), pageable, 1));

        var page = service.search("  kevin  ", pageable);

        assertEquals("new.employee", page.getContent().getFirst().username());
        verify(employeeRepository).findByFirstNameContainingIgnoreCaseOrLastNameContainingIgnoreCaseOrUser_EmailContainingIgnoreCase(
                "kevin", "kevin", "kevin", pageable);
    }

    @Test
    void employeeProfileUpdateUsesAuthenticatedUserAndOnlyChangesNames() {
        Employee employee = employee(31L, 12L);
        when(employeeRepository.findByUserId(12L)).thenReturn(Optional.of(employee));
        when(employeeRepository.save(employee)).thenReturn(employee);

        var response = service.updateOwnProfile(12L, new EmployeeProfileUpdateRequest("  New  ", " Person "));

        assertEquals("New", response.firstName());
        assertEquals("Person", response.lastName());
        assertEquals("E-31", employee.getEmployeeCode());
        assertEquals("Engineer", employee.getJobTitle());
        verify(employeeRepository).findByUserId(12L);
        verify(employeeRepository, never()).findById(anyLong());
    }

    @Test
    void managerUpdateChecksEmployeeCodeAndChangesEmploymentFields() {
        Employee employee = employee(31L, 12L);
        when(employeeRepository.findById(31L)).thenReturn(Optional.of(employee));
        when(employeeRepository.existsByEmployeeCodeAndIdNot("E-NEW", 31L)).thenReturn(false);
        when(employeeRepository.save(employee)).thenReturn(employee);

        var response = service.update(31L, new com.example.resourcemanagement.dto.employee.EmployeeUpdateRequest(
                " E-NEW ", "Alex", "Employee", "Senior Engineer", "Engineering", null));

        assertEquals("E-NEW", response.employeeCode());
        assertEquals("Senior Engineer", response.jobTitle());
        assertNull(response.hireDate());
        verify(employeeRepository).existsByEmployeeCodeAndIdNot("E-NEW", 31L);
    }

    @Test
    void selfProfileWithoutLinkedEmployeeReturnsNotFound() {
        when(employeeRepository.findByUserId(88L)).thenReturn(Optional.empty());
        assertThrows(com.example.resourcemanagement.exception.ResourceNotFoundException.class,
                () -> service.ownProfile(88L));
    }

    private Employee employee(Long id, Long userId) {
        User user = new User();
        user.setId(userId);
        user.setUsername("new.employee");
        user.setEmail("new@example.test");
        user.setPasswordHash("not-returned");
        user.setRole(Role.EMPLOYEE);
        Employee employee = new Employee();
        employee.setId(id);
        employee.setUser(user);
        employee.setEmployeeCode("E-" + id);
        employee.setFirstName("New");
        employee.setLastName("Employee");
        employee.setJobTitle("Engineer");
        return employee;
    }
}
