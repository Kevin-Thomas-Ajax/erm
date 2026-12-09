package com.example.resourcemanagement.dto.auth;

public record LoginResponse(String accessToken, String tokenType, long expiresInSeconds,
                            UserSummaryResponse user) {
}
