-- +goose Up
-- Target: MariaDB Galera Cluster (InnoDB, utf8mb4_unicode_ci)
-- Non-blocking online DDL for Galera TOI safety
ALTER TABLE `Streamer`
  ADD COLUMN IF NOT EXISTS `layoutId` TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER `accentColor`;

-- +goose Down
ALTER TABLE `Streamer`
  DROP COLUMN IF EXISTS `layoutId`;
