package com.example.resourcemanagement.controller;

import com.example.resourcemanagement.dto.auth.LoginRequest;
import com.example.resourcemanagement.dto.auth.LoginResponse;
import com.example.resourcemanagement.dto.auth.RegisterEmployeeRequest;
import com.example.resourcemanagement.dto.auth.UserSummaryResponse;
import com.example.resourcemanagement.security.UserPrincipal;
import com.example.resourcemanagement.service.auth.AuthenticationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthenticationService authenticationService;

    public AuthController(AuthenticationService authenticationService) {
        this.authenticationService = authenticationService;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return authenticationService.login(request.username(), request.password());
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserSummaryResponse registerEmployee(@Valid @RequestBody RegisterEmployeeRequest request) {
        return authenticationService.registerEmployee(request);
    }

    @GetMapping("/me")
    public UserSummaryResponse currentUser(@AuthenticationPrincipal UserPrincipal principal) {
        return authenticationService.currentUser(principal);
    }
}
