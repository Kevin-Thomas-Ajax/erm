package com.example.resourcemanagement.service.allocation;

import com.example.resourcemanagement.dto.allocation.AllocationEndRequest;
import com.example.resourcemanagement.dto.allocation.AllocationRequest;
import com.example.resourcemanagement.entity.Allocation;
import com.example.resourcemanagement.entity.AllocationStatus;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.Project;
import com.example.resourcemanagement.entity.ProjectStatus;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.exception.ResourceNotFoundException;
import com.example.resourcemanagement.mapper.AllocationMapper;
import com.example.resourcemanagement.repository.AllocationRepository;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.ProjectRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AllocationManagementServiceTests {
    private static final LocalDate JAN_1 = LocalDate.of(2027, 1, 1);
    @Mock AllocationRepository allocationRepository;
    @Mock EmployeeRepository employeeRepository;
    @Mock ProjectRepository projectRepository;
    private AllocationManagementService service;

    @BeforeEach
    void setUp() {
        service = new AllocationManagementService(allocationRepository, employeeRepository, projectRepository,
                new AllocationMapper(), Clock.fixed(java.time.Instant.parse("2027-01-20T00:00:00Z"), ZoneOffset.UTC));
    }

    @Test
    void exactAndBelowOneHundredPercentAreAllowed() {
        prepareCreate(List.of());
        var exact = service.create(request(100, 10L, 20L, JAN_1, JAN_1.plusDays(10)));
        var below = service.create(request(40, 10L, 20L, JAN_1.plusDays(11), null));
        assertEquals(new BigDecimal("100"), exact.allocationPercentage());
        assertEquals(new BigDecimal("40"), below.allocationPercentage());
        verify(allocationRepository, times(2)).save(any(Allocation.class));
    }

    @Test
    void rejectsCombinedAllocationAboveOneHundred() {
        prepareCreate(List.of(allocation(1L, 60, JAN_1, JAN_1.plusDays(10), AllocationStatus.ACTIVE)));
        ResourceConflictException exception = assertThrows(ResourceConflictException.class,
                () -> service.create(request(41, 10L, 20L, JAN_1.plusDays(1), JAN_1.plusDays(4))));
        assertTrue(exception.getMessage().contains("100%"));
        verify(allocationRepository, never()).save(any());
    }

    @Test
    void partiallyOverlappingAllocationsAreCountedOnSharedDates() {
        prepareCreate(List.of(allocation(1L, 75, JAN_1, JAN_1.plusDays(9), AllocationStatus.ACTIVE)));
        assertThrows(ResourceConflictException.class, () -> service.create(
                request(30, 10L, 20L, JAN_1.plusDays(9), JAN_1.plusDays(20))));
    }

    @Test
    void adjacentNonOverlappingDateRangesAreAllowed() {
        prepareCreate(List.of());
        service.create(request(100, 10L, 20L, JAN_1.plusDays(11), JAN_1.plusDays(20)));
        verify(allocationRepository).findOverlapping(10L, AllocationStatus.ACTIVE,
                JAN_1.plusDays(11), JAN_1.plusDays(20), null);
    }

    @Test
    void allocationsOverlappingCandidateAtDifferentTimesAreNotBlindlySummed() {
        Allocation first = allocation(1L, 60, JAN_1, JAN_1.plusDays(9), AllocationStatus.ACTIVE);
        Allocation second = allocation(2L, 60, JAN_1.plusDays(10), JAN_1.plusDays(19), AllocationStatus.ACTIVE);
        prepareCreate(List.of(first, second));

        var created = service.create(request(40, 10L, 20L, JAN_1, JAN_1.plusDays(19)));

        assertEquals(new BigDecimal("40"), created.allocationPercentage());
    }

    @Test
    void endDateBoundaryIsInclusive() {
        prepareCreate(List.of(allocation(1L, 60, JAN_1, JAN_1.plusDays(10), AllocationStatus.ACTIVE)));
        assertThrows(ResourceConflictException.class, () -> service.create(
                request(50, 10L, 20L, JAN_1.plusDays(10), JAN_1.plusDays(20))));
    }

    @Test
    void inactiveAllocationsDoNotCountAndQueryIsRestrictedToActiveRows() {
        prepareCreate(List.of());
        service.create(request(100, 10L, 20L, JAN_1, JAN_1.plusDays(3)));
        verify(allocationRepository).findOverlapping(10L, AllocationStatus.ACTIVE, JAN_1,
                JAN_1.plusDays(3), null);
    }

    @Test
    void updateExcludesItsCurrentAllocationAndLocksEmployeeBeforeCheckingCapacity() {
        Employee employee = employee(10L);
        Project project = project(20L, ProjectStatus.ACTIVE);
        Allocation current = allocation(7L, 80, JAN_1, JAN_1.plusDays(20), AllocationStatus.ACTIVE);
        current.setEmployee(employee);
        current.setProject(project);
        when(allocationRepository.findByIdForUpdate(7L)).thenReturn(Optional.of(current));
        when(employeeRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(employee));
        when(projectRepository.findById(20L)).thenReturn(Optional.of(project));
        when(allocationRepository.findOverlapping(10L, AllocationStatus.ACTIVE, JAN_1,
                JAN_1.plusDays(20), 7L)).thenReturn(List.of());
        when(allocationRepository.save(current)).thenReturn(current);

        service.update(7L, request(80, 10L, 20L, JAN_1, JAN_1.plusDays(20)));

        InOrder order = inOrder(allocationRepository, employeeRepository);
        order.verify(allocationRepository).findByIdForUpdate(7L);
        order.verify(employeeRepository).findByIdForUpdate(10L);
        order.verify(allocationRepository).findOverlapping(10L, AllocationStatus.ACTIVE, JAN_1,
                JAN_1.plusDays(20), 7L);
    }

    @Test
    void missingEmployeeProjectAndNonAllocatableProjectAreRejected() {
        when(employeeRepository.findByIdForUpdate(404L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> service.create(request(50, 404L, 20L, JAN_1, null)));

        Employee employee = employee(10L);
        when(employeeRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(employee));
        when(projectRepository.findById(404L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> service.create(request(50, 10L, 404L, JAN_1, null)));

        when(projectRepository.findById(21L)).thenReturn(Optional.of(project(21L, ProjectStatus.COMPLETED)));
        assertThrows(ResourceConflictException.class, () -> service.create(request(50, 10L, 21L, JAN_1, null)));
    }

    @Test
    void rejectsInvalidPercentagePrecisionAndDateRange() {
        assertThrows(IllegalArgumentException.class,
                () -> service.create(request(0, 10L, 20L, JAN_1, null)));
        assertThrows(IllegalArgumentException.class,
                () -> service.create(request(new BigDecimal("10.001"), 10L, 20L, JAN_1, null)));
        assertThrows(IllegalArgumentException.class,
                () -> service.create(request(20, 10L, 20L, JAN_1.plusDays(2), JAN_1)));
        verifyNoInteractions(allocationRepository);
    }

    @Test
    void managerListUsesFilteredPageAndValidatesDateRange() {
        var pageable = PageRequest.of(0, 10);
        Allocation allocation = allocation(3L, 50, JAN_1, null, AllocationStatus.ACTIVE);
        allocation.setEmployee(employee(10L));
        allocation.setProject(project(20L, ProjectStatus.ACTIVE));
        when(allocationRepository.findFiltered(10L, 20L, AllocationStatus.ACTIVE,
                JAN_1, JAN_1.plusDays(5), pageable))
                .thenReturn(new PageImpl<>(List.of(allocation), pageable, 1));
        var page = service.list(10L, 20L, AllocationStatus.ACTIVE, JAN_1, JAN_1.plusDays(5), pageable);
        assertEquals(1, page.totalElements());
        assertEquals("P-20", page.content().getFirst().projectCode());
        assertThrows(IllegalArgumentException.class,
                () -> service.list(null, null, null, JAN_1.plusDays(5), JAN_1, pageable));
    }

    @Test
    void endingAndCancellingPreserveAllocationRecords() {
        Employee employee = employee(10L);
        Project project = project(20L, ProjectStatus.ACTIVE);
        Allocation allocation = allocation(7L, 50, JAN_1, JAN_1.plusDays(30), AllocationStatus.ACTIVE);
        allocation.setEmployee(employee);
        allocation.setProject(project);
        when(allocationRepository.findByIdForUpdate(7L)).thenReturn(Optional.of(allocation));
        when(employeeRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(employee));
        when(allocationRepository.findOverlapping(10L, AllocationStatus.ACTIVE, JAN_1,
                JAN_1.plusDays(10), 7L)).thenReturn(List.of());
        when(allocationRepository.save(allocation)).thenReturn(allocation);

        var ended = service.end(7L, new AllocationEndRequest(JAN_1.plusDays(10)));
        assertEquals(AllocationStatus.COMPLETED, ended.status());
        assertEquals(JAN_1.plusDays(10), ended.endDate());
        verify(allocationRepository, never()).delete(any());

        Allocation second = allocation(8L, 20, JAN_1, null, AllocationStatus.ACTIVE);
        second.setEmployee(employee);
        second.setProject(project);
        when(allocationRepository.findByIdForUpdate(8L)).thenReturn(Optional.of(second));
        when(employeeRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(employee));
        when(allocationRepository.save(second)).thenReturn(second);
        assertEquals(AllocationStatus.CANCELLED, service.cancel(8L).status());
        verify(allocationRepository, never()).delete(any());
    }

    @Test
    void employeeAllocationsResolveByAuthenticatedUserId() {
        Employee employee = employee(10L);
        var pageable = PageRequest.of(0, 5);
        Allocation allocation = allocation(3L, 50, JAN_1, null, AllocationStatus.ACTIVE);
        allocation.setEmployee(employee);
        allocation.setProject(project(20L, ProjectStatus.ACTIVE));
        when(employeeRepository.findByUserId(900L)).thenReturn(Optional.of(employee));
        when(allocationRepository.findByEmployeeId(10L, pageable))
                .thenReturn(new PageImpl<>(List.of(allocation), pageable, 1));

        assertEquals(10L, service.ownAllocations(900L, pageable).content().getFirst().employeeId());
        verify(allocationRepository).findByEmployeeId(10L, pageable);
    }

    private void prepareCreate(List<Allocation> overlaps) {
        Employee employee = employee(10L);
        Project project = project(20L, ProjectStatus.ACTIVE);
        when(employeeRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(employee));
        when(projectRepository.findById(20L)).thenReturn(Optional.of(project));
        when(allocationRepository.findOverlapping(eq(10L), eq(AllocationStatus.ACTIVE), any(LocalDate.class),
                nullable(LocalDate.class), isNull()))
                .thenReturn(overlaps);
        lenient().when(allocationRepository.save(any(Allocation.class))).thenAnswer(invocation -> {
            Allocation saved = invocation.getArgument(0);
            saved.setId(99L);
            return saved;
        });
    }

    private AllocationRequest request(int percent, Long employeeId, Long projectId, LocalDate start, LocalDate end) {
        return request(BigDecimal.valueOf(percent), employeeId, projectId, start, end);
    }

    private AllocationRequest request(BigDecimal percent, Long employeeId, Long projectId,
                                      LocalDate start, LocalDate end) {
        return new AllocationRequest(employeeId, projectId, percent, start, end);
    }

    private Employee employee(Long id) {
        Employee employee = new Employee();
        employee.setId(id);
        employee.setEmployeeCode("E-" + id);
        employee.setFirstName("Ava");
        employee.setLastName("Employee");
        return employee;
    }

    private Project project(Long id, ProjectStatus status) {
        Project project = new Project();
        project.setId(id);
        project.setCode("P-" + id);
        project.setName("Project " + id);
        project.setStatus(status);
        project.setStartDate(JAN_1);
        return project;
    }

    private Allocation allocation(Long id, int percentage, LocalDate start, LocalDate end, AllocationStatus status) {
        Allocation allocation = new Allocation();
        allocation.setId(id);
        allocation.setAllocationPercentage(BigDecimal.valueOf(percentage));
        allocation.setStartDate(start);
        allocation.setEndDate(end);
        allocation.setStatus(status);
        return allocation;
    }
}
