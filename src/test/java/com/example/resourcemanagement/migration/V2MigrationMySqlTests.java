package com.example.resourcemanagement.migration;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.flywaydb.core.api.FlywayException;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import static org.junit.jupiter.api.Assertions.*;

@Testcontainers(disabledWithoutDocker = true)
class V2MigrationMySqlTests {
    @Container
    private static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.0.36")
            .withDatabaseName("resource_management")
            .withUsername("test_user")
            .withPassword("test_password")
            .withEnv("MYSQL_ROOT_HOST", "%");

    private String schema;
    private String jdbcUrl;
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void createV1Schema() throws Exception {
        schema = "v2_test_" + UUID.randomUUID().toString().replace("-", "");
        try (Connection connection = DriverManager.getConnection(MYSQL.getJdbcUrl(), "root", MYSQL.getPassword());
             Statement statement = connection.createStatement()) {
            statement.execute("CREATE DATABASE `" + schema + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs");
            statement.execute("GRANT ALL PRIVILEGES ON `" + schema + "`.* TO 'test_user'@'%'");
        }
        jdbcUrl = MYSQL.getJdbcUrl().replace("/" + MYSQL.getDatabaseName() + "?", "/" + schema + "?");
        jdbcTemplate = new JdbcTemplate(new DriverManagerDataSource(jdbcUrl, MYSQL.getUsername(), MYSQL.getPassword()));
        flyway().target(MigrationVersion.fromVersion("1")).load().migrate();
    }

    @AfterEach
    void dropSchema() throws Exception {
        if (schema == null) return;
        try (Connection connection = DriverManager.getConnection(MYSQL.getJdbcUrl(), "root", MYSQL.getPassword());
             Statement statement = connection.createStatement()) {
            try {
                statement.execute("REVOKE ALL PRIVILEGES ON `" + schema + "`.* FROM 'test_user'@'%'");
            } finally {
                statement.execute("DROP DATABASE IF EXISTS `" + schema + "`");
            }
        }
    }

    @Test
    void migratesExistingValidUsersAndCreatesCaseInsensitiveIndexes() {
        insertLegacyUser("Legacy.Manager+ops@Example.com");
        insertLegacyUser("employee@example.com");

        flyway().load().migrate();

        assertEquals("legacy.manager+ops@example.com", jdbcTemplate.queryForObject(
                "SELECT username FROM app_user WHERE email = ?", String.class, "legacy.manager+ops@example.com"));
        assertEquals(2, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM app_user", Integer.class));
        assertEquals(1, indexExists("uk_app_user_email_ci"));
        assertEquals(1, indexExists("uk_app_user_username_ci"));
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM app_bootstrap_lock WHERE lock_name = 'manager-bootstrap'", Integer.class));
    }

    @ParameterizedTest
    @ValueSource(strings = {" ", "\t", "\r", "\n", " \t\r\n"})
    void rejectsWhitespaceOnlyLegacyEmailsBeforePersistentV2Changes(String email) {
        insertLegacyUser(email);

        FlywayException exception = assertThrows(FlywayException.class, () -> flyway().load().migrate());

        assertTrue(rootMessages(exception).contains("chk_v2_legacy_email_policy"));
        assertEquals(0, columnExists("username"));
        assertEquals(0, tableExists("app_bootstrap_lock"));
    }

    @Test
    void rejectsNonAsciiLegacyEmailBeforePersistentV2Changes() {
        insertLegacyUser("josé@example.com");

        FlywayException exception = assertThrows(FlywayException.class, () -> flyway().load().migrate());

        assertTrue(rootMessages(exception).contains("chk_v2_legacy_email_policy"));
        assertEquals(0, columnExists("username"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"not-an-email", "local%part@example.com"})
    void rejectsLegacyEmailsOutsideTheSupportedAddressPolicy(String email) {
        insertLegacyUser(email);

        FlywayException exception = assertThrows(FlywayException.class, () -> flyway().load().migrate());

        assertTrue(rootMessages(exception).contains("chk_v2_legacy_email_policy"));
        assertEquals(0, columnExists("username"));
    }

    @Test
    void rejectsCaseInsensitiveDuplicateEmailAndDerivedUsernameValues() {
        insertLegacyUser("Kevin@example.com");
        insertLegacyUser("kevin@example.com");

        FlywayException exception = assertThrows(FlywayException.class, () -> flyway().load().migrate());

        assertTrue(rootMessages(exception).contains("chk_v2_case_duplicate_email_or_username"));
        assertEquals(0, columnExists("username"));
    }

    @Test
    void uniqueIndexesRejectCaseVariantsEvenWhenApplicationChecksAreBypassed() {
        insertLegacyUser("Kevin@example.com");
        flyway().load().migrate();

        assertThrows(DataIntegrityViolationException.class, () -> jdbcTemplate.update(
                "INSERT INTO app_user (username, email, password_hash, role) VALUES (?, ?, ?, 'EMPLOYEE')",
                "different.user", "KEVIN@example.com", "$2a$test-hash"));
        assertThrows(DataIntegrityViolationException.class, () -> jdbcTemplate.update(
                "INSERT INTO app_user (username, email, password_hash, role) VALUES (?, ?, ?, 'EMPLOYEE')",
                "KEVIN@example.com", "different@example.com", "$2a$test-hash"));
    }

    @Test
    void databasePolicyRejectsWhitespaceAndUnicodeIdentifiers() {
        flyway().load().migrate();

        int index = 0;
        for (String email : new String[]{" new@example.com", "new@example.com ", "new\t@example.com",
                "new\n@example.com", "josé@example.com"}) {
            int suffix = index++;
            assertThrows(DataIntegrityViolationException.class, () -> jdbcTemplate.update(
                    "INSERT INTO app_user (username, email, password_hash, role) VALUES (?, ?, ?, 'EMPLOYEE')",
                    "new.user." + suffix, email, "$2a$test-hash"), email);
        }
        for (String username : new String[]{"user name", "user\tname", "user\nname", "usérname"}) {
            int suffix = index++;
            assertThrows(DataIntegrityViolationException.class, () -> jdbcTemplate.update(
                    "INSERT INTO app_user (username, email, password_hash, role) VALUES (?, ?, ?, 'EMPLOYEE')",
                    username, "valid" + suffix + "@example.com", "$2a$test-hash"), username);
        }
    }

    private void insertLegacyUser(String email) {
        jdbcTemplate.update("INSERT INTO app_user (email, password_hash, role) VALUES (?, ?, 'EMPLOYEE')", email, "$2a$test-hash");
    }

    private int indexExists(String indexName) {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM information_schema.statistics " +
                "WHERE table_schema = ? AND table_name = 'app_user' AND index_name = ?", Integer.class, schema, indexName);
    }

    private int columnExists(String columnName) {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM information_schema.columns " +
                "WHERE table_schema = ? AND table_name = 'app_user' AND column_name = ?", Integer.class, schema, columnName);
    }

    private int tableExists(String tableName) {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM information_schema.tables " +
                "WHERE table_schema = ? AND table_name = ?", Integer.class, schema, tableName);
    }

    private FluentConfiguration flyway() {
        return Flyway.configure().dataSource(jdbcUrl, MYSQL.getUsername(), MYSQL.getPassword())
                .locations("classpath:db/migration");
    }

    private String rootMessages(Throwable throwable) {
        StringBuilder messages = new StringBuilder();
        for (Throwable current = throwable; current != null; current = current.getCause()) {
            messages.append(current.getMessage()).append('\n');
        }
        return messages.toString();
    }
}
