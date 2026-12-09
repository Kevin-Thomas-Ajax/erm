package com.example.resourcemanagement.validation;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Canonical policy for account identifiers: printable ASCII only, no whitespace,
 * and ASCII case-folding to lowercase. Unicode identifiers are intentionally unsupported.
 */
public final class IdentifierNormalizer {
    private static final Pattern USERNAME = Pattern.compile("[A-Za-z0-9._@+-]{3,254}");
    private static final Pattern EMAIL = Pattern.compile(
            "[A-Za-z0-9]+([._+-][A-Za-z0-9]+)*@[A-Za-z0-9]+(-[A-Za-z0-9]+)*([.][A-Za-z0-9]+(-[A-Za-z0-9]+)*)+$");

    private IdentifierNormalizer() { }

    public static String username(String value) {
        if (value == null || !USERNAME.matcher(value).matches()) {
            throw new IllegalArgumentException("Username must be 3-254 ASCII letters, digits, or . _ @ + - characters with no whitespace");
        }
        return value.toLowerCase(Locale.ROOT);
    }

    public static String email(String value) {
        if (value == null || value.length() > 254 || !EMAIL.matcher(value).matches()) {
            throw new IllegalArgumentException("Email must use the supported ASCII address format and contain no whitespace");
        }
        return value.toLowerCase(Locale.ROOT);
    }
}
