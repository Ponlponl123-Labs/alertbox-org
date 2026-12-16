-- +goose Up
-- ============================================================================
-- WIDEN INTEGRATION USERNAME COLUMN
-- Target: MariaDB Galera (InnoDB, utf8mb4_unicode_ci)
-- ============================================================================

ALTER TABLE `Integration`
  MODIFY COLUMN `username` VARCHAR(255) NULL DEFAULT NULL;

-- +goose Down
ALTER TABLE `Integration`
  MODIFY COLUMN `username` VARCHAR(64) NULL DEFAULT NULL;
