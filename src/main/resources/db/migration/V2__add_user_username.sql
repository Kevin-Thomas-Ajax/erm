-- Policy: usernames use the application ASCII allowlist; emails use the
-- application ASCII address grammar. Neither permits whitespace or Unicode.
-- Case is normalized to lowercase. Validate all legacy emails before persistent
-- DDL; MySQL REGEXP uses ICU on MySQL 8.
DROP TEMPORARY TABLE IF EXISTS __v2_user_preflight;
CREATE TEMPORARY TABLE __v2_user_preflight (
    no_invalid_legacy_email TINYINT NOT NULL,
    no_duplicate_normalized_identity TINYINT NOT NULL,
    CONSTRAINT chk_v2_legacy_email_policy CHECK (no_invalid_legacy_email = 1),
    CONSTRAINT chk_v2_case_duplicate_email_or_username CHECK (no_duplicate_normalized_identity = 1)
) ENGINE=InnoDB;

-- Explicit address grammar on a binary UTF-8 collation rejects spaces, tabs,
-- CR/LF, other whitespace/control characters, and all non-ASCII characters.
-- [.] matches a literal dot, avoiding SQL/regex backslash escaping.
INSERT INTO __v2_user_preflight (no_invalid_legacy_email, no_duplicate_normalized_identity)
SELECT 0, 1
FROM app_user
WHERE email IS NULL
   OR NOT (CONVERT(email USING utf8mb4) COLLATE utf8mb4_bin REGEXP '^[A-Za-z0-9]+([._+-][A-Za-z0-9]+)*@[A-Za-z0-9]+(-[A-Za-z0-9]+)*([.][A-Za-z0-9]+(-[A-Za-z0-9]+)*)+$')
LIMIT 1;

-- Username is derived from email in V1->V2, so normalized collisions are the
-- same data conflict for both values. HEX makes grouping byte-exact regardless
-- of the database default collation; this runs only after ASCII validation.
INSERT INTO __v2_user_preflight (no_invalid_legacy_email, no_duplicate_normalized_identity)
SELECT 1, 0
FROM (
    SELECT HEX(LOWER(email)) AS normalized_identity
    FROM app_user
    GROUP BY HEX(LOWER(email))
    HAVING COUNT(*) > 1
    LIMIT 1
) AS duplicate_identities;

DROP TEMPORARY TABLE __v2_user_preflight;

-- The InnoDB row serializes Manager bootstrap checks across application instances.
CREATE TABLE app_bootstrap_lock (
    lock_name VARCHAR(64) NOT NULL,
    CONSTRAINT pk_app_bootstrap_lock PRIMARY KEY (lock_name)
) ENGINE=InnoDB;

INSERT INTO app_bootstrap_lock (lock_name) VALUES ('manager-bootstrap');

ALTER TABLE app_user
    ADD COLUMN username VARCHAR(254) CHARACTER SET ascii COLLATE ascii_bin NULL;

-- Legacy values passed the printable-ASCII/no-whitespace preflight. Lowercase
-- conversion is therefore deterministic and agrees with application policy.
UPDATE app_user
SET username = LOWER(email),
    email = LOWER(email);

ALTER TABLE app_user
    MODIFY COLUMN email VARCHAR(254) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    MODIFY COLUMN username VARCHAR(254) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    ADD CONSTRAINT uk_app_user_username UNIQUE (username),
    ADD CONSTRAINT chk_app_user_username_policy CHECK (CHAR_LENGTH(username) BETWEEN 3 AND 254 AND username REGEXP '^[A-Za-z0-9._@+-]+$'),
    ADD CONSTRAINT chk_app_user_email_policy CHECK (email REGEXP '^[A-Za-z0-9]+([._+-][A-Za-z0-9]+)*@[A-Za-z0-9]+(-[A-Za-z0-9]+)*([.][A-Za-z0-9]+(-[A-Za-z0-9]+)*)+$');

-- ASCII-binary columns plus LOWER provide deterministic, collation-independent
-- case-insensitive uniqueness. The raw unique constraints remain in place too.
CREATE UNIQUE INDEX uk_app_user_email_ci ON app_user ((LOWER(email)));
CREATE UNIQUE INDEX uk_app_user_username_ci ON app_user ((LOWER(username)));
