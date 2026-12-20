-- +goose Up
-- ============================================================================
-- ENSURE AlertboxEvent TTS/updatedAt COLUMNS & NORMALIZE Prisma updatedAt DEFAULTS
-- Target: MariaDB Galera Cluster (InnoDB, utf8mb4_unicode_ci)
-- Purpose:
--   1. Backfill missing AlertboxEvent columns on DBs bootstrapped from legacy 00001.
--   2. Align Prisma-originated updatedAt columns (NOT NULL without default) with
--      DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0) (metadata-only,
--      zero existing timestamps modified).
-- ============================================================================

ALTER TABLE `AlertboxEvent`
  ADD COLUMN IF NOT EXISTS `ttsVolume` TINYINT UNSIGNED NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS `ttsSpeed` TINYINT UNSIGNED NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS `ttsPitch` TINYINT UNSIGNED NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS `ttsDelay` SMALLINT UNSIGNED NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `ttsOptions` INT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `updatedAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0);

ALTER TABLE `User`
  MODIFY COLUMN `updatedAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0);

ALTER TABLE `Streamer`
  MODIFY COLUMN `updatedAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0);

ALTER TABLE `Widget`
  MODIFY COLUMN `updatedAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0);

ALTER TABLE `AlertboxEvent`
  MODIFY COLUMN `updatedAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0);

ALTER TABLE `TransactionLog`
  MODIFY COLUMN `updatedAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0);

ALTER TABLE `StreamlabsRelayLog`
  MODIFY COLUMN `updatedAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0);

-- +goose Down
-- Safe no-op: dropping columns or removing timestamp defaults is destructive
SELECT 1;
