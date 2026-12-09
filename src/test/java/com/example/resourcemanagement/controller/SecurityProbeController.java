package com.example.resourcemanagement.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class SecurityProbeController {
    @GetMapping("/api/manager/probe")
    String managerProbe() { return "manager"; }

    @GetMapping("/api/employee/probe")
    String employeeProbe() { return "employee"; }

    @GetMapping("/api/unclassified/probe")
    String unclassifiedProbe() { return "unclassified"; }
}
