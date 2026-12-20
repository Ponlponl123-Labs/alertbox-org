-- +goose Up
-- ============================================================================
-- ADD NULLABLE INTEGRATION CREDENTIAL & STATE FIELDS
-- Target: MariaDB Galera (InnoDB, utf8mb4_unicode_ci)
-- ============================================================================

ALTER TABLE `Integration`
  ADD COLUMN IF NOT EXISTS `secretType` VARCHAR(64) NULL DEFAULT NULL AFTER `secret`,
  ADD COLUMN IF NOT EXISTS `token` VARCHAR(2048) NULL DEFAULT NULL AFTER `secretType`,
  ADD COLUMN IF NOT EXISTS `state` VARCHAR(255) NULL DEFAULT NULL AFTER `token`,
  ADD COLUMN IF NOT EXISTS `payload` JSON NULL DEFAULT NULL AFTER `state`;

-- +goose Down
ALTER TABLE `Integration`
  DROP COLUMN IF EXISTS `payload`,
  DROP COLUMN IF EXISTS `state`,
  DROP COLUMN IF EXISTS `token`,
  DROP COLUMN IF EXISTS `secretType`;
