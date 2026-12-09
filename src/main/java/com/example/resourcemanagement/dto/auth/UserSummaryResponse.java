package com.example.resourcemanagement.dto.auth;

import com.example.resourcemanagement.entity.Role;

public record UserSummaryResponse(Long id, String username, String email, Role role) {
}
