package com.example.resourcemanagement.service.employee;

import com.example.resourcemanagement.dto.auth.RegisterEmployeeRequest;
import com.example.resourcemanagement.dto.employee.EmployeeProfileUpdateRequest;
import com.example.resourcemanagement.dto.employee.EmployeeResponse;
import com.example.resourcemanagement.dto.employee.EmployeeUpdateRequest;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.exception.ResourceNotFoundException;
import com.example.resourcemanagement.mapper.EmployeeMapper;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.service.auth.AuthenticationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeManagementService {
    private final EmployeeRepository employeeRepository;
    private final AuthenticationService authenticationService;
    private final EmployeeMapper employeeMapper;

    public EmployeeManagementService(EmployeeRepository employeeRepository,
                                     AuthenticationService authenticationService,
                                     EmployeeMapper employeeMapper) {
        this.employeeRepository = employeeRepository;
        this.authenticationService = authenticationService;
        this.employeeMapper = employeeMapper;
    }

    @Transactional
    public EmployeeResponse create(RegisterEmployeeRequest request) {
        var account = authenticationService.registerEmployee(request);
        Employee employee = employeeRepository.findByUserId(account.id())
                .orElseThrow(() -> new IllegalStateException("Registered employee profile was not created"));
        return employeeMapper.toResponse(employee);
    }

    @Transactional(readOnly = true)
    public Page<EmployeeResponse> list(Pageable pageable) {
        return employeeRepository.findAll(pageable).map(employeeMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<EmployeeResponse> search(String query, Pageable pageable) {
        if (query == null || query.isBlank()) return list(pageable);
        String term = query.trim();
        return employeeRepository.findByFirstNameContainingIgnoreCaseOrLastNameContainingIgnoreCaseOrUser_EmailContainingIgnoreCase(
                term, term, term, pageable).map(employeeMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public EmployeeResponse getById(Long id) {
        return employeeMapper.toResponse(findEmployee(id));
    }

    @Transactional
    public EmployeeResponse update(Long id, EmployeeUpdateRequest request) {
        Employee employee = findEmployee(id);
        String employeeCode = request.employeeCode().trim();
        if (employeeRepository.existsByEmployeeCodeAndIdNot(employeeCode, id)) {
            throw new ResourceConflictException("Employee code is already in use");
        }
        employee.setEmployeeCode(employeeCode);
        employee.setFirstName(request.firstName().trim());
        employee.setLastName(request.lastName().trim());
        employee.setJobTitle(normalizeOptional(request.jobTitle()));
        employee.setDepartment(normalizeOptional(request.department()));
        employee.setHireDate(request.hireDate());
        return employeeMapper.toResponse(employeeRepository.save(employee));
    }

    @Transactional(readOnly = true)
    public EmployeeResponse ownProfile(Long userId) {
        Employee employee = employeeRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile was not found"));
        return employeeMapper.toResponse(employee);
    }

    @Transactional
    public EmployeeResponse updateOwnProfile(Long userId, EmployeeProfileUpdateRequest request) {
        Employee employee = employeeRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile was not found"));
        employee.setFirstName(request.firstName().trim());
        employee.setLastName(request.lastName().trim());
        return employeeMapper.toResponse(employeeRepository.save(employee));
    }

    private Employee findEmployee(Long id) {
        return employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee " + id + " was not found"));
    }

    private String normalizeOptional(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
