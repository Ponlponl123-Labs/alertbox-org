-- +goose Up
-- Target: MariaDB Galera Cluster (InnoDB, utf8mb4_unicode_ci)
-- Non-blocking online DDL for Galera TOI safety
ALTER TABLE `Streamer`
  ADD COLUMN IF NOT EXISTS `backdrop` VARCHAR(512) NULL DEFAULT NULL AFTER `banner`,
  ADD COLUMN IF NOT EXISTS `layoutOption` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `layoutId`;

-- +goose Down
ALTER TABLE `Streamer`
  DROP COLUMN IF EXISTS `backdrop`,
  DROP COLUMN IF EXISTS `layoutOption`;
