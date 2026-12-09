package com.example.resourcemanagement.security;

import com.example.resourcemanagement.configuration.JwtProperties;
import com.example.resourcemanagement.entity.Role;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.Jwts;
import org.junit.jupiter.api.Test;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import javax.crypto.spec.SecretKeySpec;
import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTests {
    private static final Instant NOW = Instant.parse("2026-01-01T00:00:00Z");
    private static final UserPrincipal PRINCIPAL = new UserPrincipal(9L, "person", "person@example.test", "hash", Role.EMPLOYEE, true);

    @Test
    void expiredJwtIsRejected() {
        JwtService issuer = service(secret(1), Clock.fixed(NOW, ZoneOffset.UTC), 1_000);
        String token = issuer.generateToken(PRINCIPAL);
        JwtService validator = service(secret(1), Clock.fixed(NOW.plusSeconds(2), ZoneOffset.UTC), 60_000);
        assertFalse(validator.isTokenValid(token, PRINCIPAL));
    }

    @Test
    void invalidJwtSignatureIsRejected() {
        JwtService issuer = service(secret(1), Clock.fixed(NOW, ZoneOffset.UTC), 60_000);
        String token = issuer.generateToken(PRINCIPAL);
        JwtService validator = service(secret(2), Clock.fixed(NOW, ZoneOffset.UTC), 60_000);
        assertFalse(validator.isTokenValid(token, PRINCIPAL));
    }

    @Test
    void generatedTokenUsesHs256AndContainsNoEmailOrRoleClaims() {
        String secret = secret(1);
        JwtService service = service(secret, Clock.fixed(NOW, ZoneOffset.UTC), 60_000);
        String token = service.generateToken(PRINCIPAL);
        byte[] keyBytes = Base64.getDecoder().decode(secret);
        Jws<Claims> parsed = Jwts.parser()
                .verifyWith(new SecretKeySpec(keyBytes, "HmacSHA256"))
                .clock(() -> java.util.Date.from(NOW))
                .build().parseSignedClaims(token);

        assertEquals("HS256", parsed.getHeader().getAlgorithm());
        assertEquals("9", parsed.getPayload().getSubject());
        assertFalse(parsed.getPayload().containsKey("email"));
        assertFalse(parsed.getPayload().containsKey("role"));
        assertFalse(parsed.getPayload().containsKey("uid"));
    }

    @Test
    void rejectsMalformedJwt() {
        JwtService validator = service(secret(1), Clock.fixed(NOW, ZoneOffset.UTC), 60_000);
        assertFalse(validator.isTokenValid("not.a.valid.jwt.token", PRINCIPAL));
    }

    @Test
    void rejectsJwtSignedWithAnotherHmacAlgorithm() {
        byte[] keyBytes = new byte[48];
        java.util.Arrays.fill(keyBytes, (byte) 1);
        String token = Jwts.builder().subject(PRINCIPAL.id().toString())
                .expiration(java.util.Date.from(NOW.plusSeconds(60)))
                .signWith(new SecretKeySpec(keyBytes, "HmacSHA384"), Jwts.SIG.HS384)
                .compact();
        JwtService validator = service(Base64.getEncoder().encodeToString(keyBytes),
                Clock.fixed(NOW, ZoneOffset.UTC), 60_000);

        assertFalse(validator.isTokenValid(token, PRINCIPAL));
    }

    @Test
    void missingMalformedAndTooShortSecretsFailDuringServiceInitialization() {
        IllegalStateException missing = assertThrows(IllegalStateException.class,
                () -> service(null, Clock.fixed(NOW, ZoneOffset.UTC), 60_000));
        assertTrue(missing.getMessage().contains("JWT_SECRET is required"));

        IllegalStateException malformed = assertThrows(IllegalStateException.class,
                () -> service("not-valid_base64!", Clock.fixed(NOW, ZoneOffset.UTC), 60_000));
        assertTrue(malformed.getMessage().contains("standard Base64"));

        IllegalStateException tooShort = assertThrows(IllegalStateException.class,
                () -> service(Base64.getEncoder().encodeToString(new byte[16]),
                        Clock.fixed(NOW, ZoneOffset.UTC), 60_000));
        assertTrue(tooShort.getMessage().contains("at least 32 bytes"));
    }

    @Test
    void disabledAccountCannotUseAnExistingToken() {
        JwtService service = service(secret(1), Clock.fixed(NOW, ZoneOffset.UTC), 60_000);
        UserPrincipal disabled = new UserPrincipal(9L, "person", "person@example.test", "hash", Role.EMPLOYEE, false);
        String token = service.generateToken(disabled);
        assertFalse(service.isTokenValid(token, disabled));
    }

    private JwtService service(String secret, Clock clock, long expiration) {
        JwtProperties properties = new JwtProperties();
        properties.setSecret(secret);
        properties.setAccessTokenExpirationMs(expiration);
        return new JwtService(properties, clock);
    }

    private String secret(int fill) {
        byte[] key = new byte[32];
        java.util.Arrays.fill(key, (byte) fill);
        return Base64.getEncoder().encodeToString(key);
    }
}
