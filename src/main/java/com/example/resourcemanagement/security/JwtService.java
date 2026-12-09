package com.example.resourcemanagement.security;

import com.example.resourcemanagement.configuration.JwtProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.DecodingException;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import io.jsonwebtoken.security.WeakKeyException;
import org.springframework.stereotype.Service;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {
    private final SecretKey signingKey;
    private final JwtProperties properties;
    private final Clock clock;

    public JwtService(JwtProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
        String secret = properties.getSecret();
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("JWT_SECRET is required and must be standard Base64 encoding of at least 32 random bytes");
        }
        byte[] keyBytes;
        try {
            keyBytes = Decoders.BASE64.decode(secret);
        } catch (DecodingException exception) {
            throw new IllegalStateException("JWT_SECRET must use standard Base64 encoding (not Base64URL)", exception);
        }
        try {
            Keys.hmacShaKeyFor(keyBytes); // Enforces the JJWT minimum key strength of 256 bits.
        } catch (WeakKeyException exception) {
            throw new IllegalStateException("JWT_SECRET must decode to at least 32 bytes (256 bits)", exception);
        }
        this.signingKey = new SecretKeySpec(keyBytes, "HmacSHA256");
    }

    public String generateToken(UserPrincipal principal) {
        Instant now = clock.instant();
        Instant expiresAt = now.plusMillis(properties.getAccessTokenExpirationMs());
        return Jwts.builder()
                .subject(principal.id().toString())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();
    }

    public boolean isTokenValid(String token, UserPrincipal userDetails) {
        try {
            Claims claims = parseClaims(token);
            return userDetails.isEnabled()
                    && claims.getSubject().equals(userDetails.id().toString())
                    && claims.getExpiration().after(Date.from(clock.instant()));
        } catch (RuntimeException exception) {
            return false;
        }
    }

    public long getExpirationSeconds() {
        return properties.getAccessTokenExpirationMs() / 1_000;
    }

    public Long extractUserId(String token) {
        return Long.valueOf(parseClaims(token).getSubject());
    }

    private Claims parseClaims(String token) {
        var parserBuilder = Jwts.parser().verifyWith(signingKey);
        var supportedSignatures = parserBuilder.sig();
        for (var algorithm : Jwts.SIG.get().values()) {
            if (!Jwts.SIG.HS256.getId().equals(algorithm.getId())) {
                supportedSignatures.remove(algorithm);
            }
        }
        return parserBuilder
                .clock(() -> Date.from(clock.instant()))
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
