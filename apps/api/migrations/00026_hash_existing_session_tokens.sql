-- +goose Up
-- Target: MariaDB Galera Cluster (InnoDB, utf8mb4_unicode_ci)
-- Purpose: Backfill any legacy plaintext Session.token rows to SHA-256 hex (64 chars)
UPDATE `Session`
SET `token` = SHA2(`token`, 256)
WHERE CHAR_LENGTH(`token`) != 64 OR `token` NOT REGEXP '^[0-9a-f]{64}$';

-- +goose Down
-- Irreversible cryptographic hash; no-op on down
SELECT 1;
