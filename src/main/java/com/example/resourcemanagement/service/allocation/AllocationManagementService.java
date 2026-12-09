package com.example.resourcemanagement.service.allocation;

import com.example.resourcemanagement.dto.allocation.AllocationEndRequest;
import com.example.resourcemanagement.dto.allocation.AllocationRequest;
import com.example.resourcemanagement.dto.allocation.AllocationResponse;
import com.example.resourcemanagement.dto.common.PageResponse;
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
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.TreeMap;
import java.util.TreeSet;

@Service
public class AllocationManagementService {
    private static final BigDecimal MAX_ALLOCATION = new BigDecimal("100.00");
    private final AllocationRepository allocationRepository;
    private final EmployeeRepository employeeRepository;
    private final ProjectRepository projectRepository;
    private final AllocationMapper allocationMapper;
    private final Clock clock;

    public AllocationManagementService(AllocationRepository allocationRepository,
                                       EmployeeRepository employeeRepository,
                                       ProjectRepository projectRepository,
                                       AllocationMapper allocationMapper,
                                       Clock clock) {
        this.allocationRepository = allocationRepository;
        this.employeeRepository = employeeRepository;
        this.projectRepository = projectRepository;
        this.allocationMapper = allocationMapper;
        this.clock = clock;
    }

    @Transactional
    public AllocationResponse create(AllocationRequest request) {
        validateRequest(request);
        Employee employee = lockEmployee(request.employeeId());
        Project project = findProject(request.projectId());
        ensureProjectAcceptsAllocations(project);
        validateCapacity(employee.getId(), request.allocationPercentage(), request.startDate(), request.endDate(), null);
        Allocation allocation = new Allocation();
        allocation.setEmployee(employee);
        allocation.setProject(project);
        allocation.setAllocationPercentage(request.allocationPercentage());
        allocation.setStartDate(request.startDate());
        allocation.setEndDate(request.endDate());
        allocation.setStatus(AllocationStatus.ACTIVE);
        return allocationMapper.toResponse(allocationRepository.save(allocation));
    }

    @Transactional(readOnly = true)
    public PageResponse<AllocationResponse> list(Long employeeId, Long projectId, AllocationStatus status,
                                                  LocalDate fromDate, LocalDate toDate, Pageable pageable) {
        validateFilterDates(fromDate, toDate);
        Page<Allocation> page = allocationRepository.findFiltered(employeeId, projectId, status,
                fromDate, toDate, pageable);
        return PageResponse.from(page.map(allocationMapper::toResponse));
    }

    @Transactional(readOnly = true)
    public PageResponse<AllocationResponse> forProject(Long projectId, Pageable pageable) {
        findProject(projectId);
        return PageResponse.from(allocationRepository.findByProjectId(projectId, pageable)
                .map(allocationMapper::toResponse));
    }

    @Transactional(readOnly = true)
    public PageResponse<AllocationResponse> forEmployee(Long employeeId, Pageable pageable) {
        findEmployee(employeeId);
        return PageResponse.from(allocationRepository.findByEmployeeId(employeeId, pageable)
                .map(allocationMapper::toResponse));
    }

    @Transactional(readOnly = true)
    public AllocationResponse getById(Long id) {
        return allocationMapper.toResponse(findAllocation(id));
    }

    @Transactional
    public AllocationResponse update(Long id, AllocationRequest request) {
        validateRequest(request);
        Allocation allocation = lockAllocation(id);
        ensureActive(allocation);
        Employee employee = lockEmployees(allocation.getEmployee().getId(), request.employeeId());
        Project project = findProject(request.projectId());
        ensureProjectAcceptsAllocations(project);
        validateCapacity(employee.getId(), request.allocationPercentage(), request.startDate(), request.endDate(), id);
        allocation.setEmployee(employee);
        allocation.setProject(project);
        allocation.setAllocationPercentage(request.allocationPercentage());
        allocation.setStartDate(request.startDate());
        allocation.setEndDate(request.endDate());
        return allocationMapper.toResponse(allocationRepository.save(allocation));
    }

    @Transactional
    public AllocationResponse end(Long id, AllocationEndRequest request) {
        Allocation allocation = lockAllocation(id);
        ensureActive(allocation);
        Employee employee = lockEmployee(allocation.getEmployee().getId());
        LocalDate endDate = request.endDate();
        if (endDate.isBefore(allocation.getStartDate())) {
            throw new IllegalArgumentException("endDate must be on or after the allocation startDate");
        }
        if (endDate.isAfter(LocalDate.now(clock))) {
            throw new IllegalArgumentException("An allocation can only be ended on or before today");
        }
        validateCapacity(employee.getId(), allocation.getAllocationPercentage(), allocation.getStartDate(), endDate, id);
        allocation.setEndDate(endDate);
        allocation.setStatus(AllocationStatus.COMPLETED);
        return allocationMapper.toResponse(allocationRepository.save(allocation));
    }

    @Transactional
    public AllocationResponse cancel(Long id) {
        Allocation allocation = lockAllocation(id);
        ensureActive(allocation);
        lockEmployee(allocation.getEmployee().getId());
        allocation.setStatus(AllocationStatus.CANCELLED);
        return allocationMapper.toResponse(allocationRepository.save(allocation));
    }

    @Transactional(readOnly = true)
    public PageResponse<AllocationResponse> ownAllocations(Long userId, Pageable pageable) {
        Employee employee = employeeRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile was not found"));
        return PageResponse.from(allocationRepository.findByEmployeeId(employee.getId(), pageable)
                .map(allocationMapper::toResponse));
    }

    private void validateRequest(AllocationRequest request) {
        if (request.allocationPercentage() == null || request.allocationPercentage().compareTo(BigDecimal.ZERO) <= 0
                || request.allocationPercentage().compareTo(MAX_ALLOCATION) > 0
                || request.allocationPercentage().scale() > 2) {
            throw new IllegalArgumentException("allocationPercentage must be greater than 0, at most 100, and have no more than 2 decimal places");
        }
        validateDateRange(request.startDate(), request.endDate());
    }

    private void validateDateRange(LocalDate startDate, LocalDate endDate) {
        if (startDate == null) throw new IllegalArgumentException("startDate is required");
        if (endDate != null && endDate.isBefore(startDate)) {
            throw new IllegalArgumentException("endDate must be on or after startDate");
        }
    }

    private void validateFilterDates(LocalDate fromDate, LocalDate toDate) {
        if (fromDate != null && toDate != null && toDate.isBefore(fromDate)) {
            throw new IllegalArgumentException("toDate must be on or after fromDate");
        }
    }

    private void validateCapacity(Long employeeId, BigDecimal candidatePercentage, LocalDate startDate,
                                  LocalDate endDate, Long excludedAllocationId) {
        List<Allocation> overlaps = allocationRepository.findOverlapping(employeeId, AllocationStatus.ACTIVE,
                startDate, endDate, excludedAllocationId);
        TreeMap<LocalDate, BigDecimal> events = new TreeMap<>();
        addEvent(events, startDate, candidatePercentage);
        for (Allocation existing : overlaps) {
            LocalDate effectiveStart = existing.getStartDate().isBefore(startDate)
                    ? startDate : existing.getStartDate();
            addEvent(events, effectiveStart, existing.getAllocationPercentage());
            LocalDate existingEnd = existing.getEndDate();
            if (existingEnd != null && (endDate == null || existingEnd.isBefore(endDate))
                    && !existingEnd.equals(LocalDate.MAX)) {
                addEvent(events, existingEnd.plusDays(1), existing.getAllocationPercentage().negate());
            }
        }
        BigDecimal current = BigDecimal.ZERO;
        for (var event : events.entrySet()) {
            if (endDate != null && event.getKey().isAfter(endDate)) break;
            current = current.add(event.getValue());
            if (current.compareTo(MAX_ALLOCATION) > 0) {
                throw new ResourceConflictException("Employee would exceed 100% active allocation on " + event.getKey());
            }
        }
    }

    private void addEvent(TreeMap<LocalDate, BigDecimal> events, LocalDate date, BigDecimal change) {
        events.merge(date, change, BigDecimal::add);
    }

    private Employee lockEmployees(Long firstId, Long secondId) {
        Employee selected = null;
        TreeSet<Long> ids = new TreeSet<>();
        ids.add(firstId);
        ids.add(secondId);
        for (Long id : ids) {
            Employee locked = lockEmployee(id);
            if (id.equals(secondId)) selected = locked;
        }
        return selected;
    }

    private Employee lockEmployee(Long id) {
        return employeeRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee " + id + " was not found"));
    }

    private Employee findEmployee(Long id) {
        return employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee " + id + " was not found"));
    }

    private Project findProject(Long id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project " + id + " was not found"));
    }

    private Allocation findAllocation(Long id) {
        return allocationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Allocation " + id + " was not found"));
    }

    private Allocation lockAllocation(Long id) {
        return allocationRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Allocation " + id + " was not found"));
    }

    private void ensureProjectAcceptsAllocations(Project project) {
        if (project.getStatus() != ProjectStatus.PLANNED && project.getStatus() != ProjectStatus.ACTIVE) {
            throw new ResourceConflictException("Allocations can only be made to PLANNED or ACTIVE projects");
        }
    }

    private void ensureActive(Allocation allocation) {
        if (allocation.getStatus() != AllocationStatus.ACTIVE) {
            throw new ResourceConflictException("Only active allocations can be updated, ended, or cancelled");
        }
    }
}
