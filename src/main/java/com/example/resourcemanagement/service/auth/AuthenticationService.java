package com.example.resourcemanagement.service.auth;

import com.example.resourcemanagement.dto.auth.LoginResponse;
import com.example.resourcemanagement.dto.auth.RegisterEmployeeRequest;
import com.example.resourcemanagement.dto.auth.UserSummaryResponse;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.entity.User;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.UserRepository;
import com.example.resourcemanagement.security.JwtService;
import com.example.resourcemanagement.security.UserPrincipal;
import com.example.resourcemanagement.validation.IdentifierNormalizer;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.nio.charset.StandardCharsets;

@Service
public class AuthenticationService {
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final EmployeeRepository employeeRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthenticationService(AuthenticationManager authenticationManager, JwtService jwtService,
                                 UserRepository userRepository, EmployeeRepository employeeRepository,
                                 PasswordEncoder passwordEncoder) {
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.employeeRepository = employeeRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public LoginResponse login(String username, String password) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(IdentifierNormalizer.username(username), password));
        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        String token = jwtService.generateToken(principal);
        return new LoginResponse(token, "Bearer", jwtService.getExpirationSeconds(), toSummary(principal));
    }

    @Transactional
    public UserSummaryResponse registerEmployee(RegisterEmployeeRequest request) {
        String username = IdentifierNormalizer.username(request.username());
        String email = IdentifierNormalizer.email(request.email());
        String employeeCode = request.employeeCode().trim();
        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Password must be no more than 72 UTF-8 bytes");
        }
        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw new ResourceConflictException("Username is already in use");
        }
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ResourceConflictException("Email is already in use");
        }
        if (employeeRepository.existsByEmployeeCode(employeeCode)) {
            throw new ResourceConflictException("Employee code is already in use");
        }

        User user = new User();
        user.setUsername(username);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(Role.EMPLOYEE);
        user.setEnabled(true);
        userRepository.save(user);

        Employee employee = new Employee();
        employee.setUser(user);
        employee.setEmployeeCode(employeeCode);
        employee.setFirstName(request.firstName().trim());
        employee.setLastName(request.lastName().trim());
        employee.setJobTitle(request.jobTitle() == null ? null : request.jobTitle().trim());
        employee.setDepartment(request.department() == null ? null : request.department().trim());
        employee.setHireDate(request.hireDate());
        employeeRepository.save(employee);
        user.setEmployee(employee);
        return new UserSummaryResponse(user.getId(), user.getUsername(), user.getEmail(), user.getRole());
    }

    public UserSummaryResponse currentUser(UserPrincipal principal) {
        return toSummary(principal);
    }

    private UserSummaryResponse toSummary(UserPrincipal principal) {
        return new UserSummaryResponse(principal.id(), principal.username(), principal.email(), principal.role());
    }
}
