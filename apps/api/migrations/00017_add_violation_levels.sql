-- +goose Up
-- Target: MariaDB Galera Cluster (InnoDB, utf8mb4_unicode_ci)
-- Purpose: Add denormalized violationLevel column to User, Organization, and Streamer for O(1) auth/RBAC enforcement.

ALTER TABLE `User`
  ADD COLUMN IF NOT EXISTS `violationLevel` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `disabledAt`;

ALTER TABLE `Organization`
  ADD COLUMN IF NOT EXISTS `violationLevel` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `createBy`;

ALTER TABLE `Streamer`
  ADD COLUMN IF NOT EXISTS `violationLevel` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `maxTipAmount`;

-- +goose Down
ALTER TABLE `Streamer` DROP COLUMN IF EXISTS `violationLevel`;
ALTER TABLE `Organization` DROP COLUMN IF EXISTS `violationLevel`;
ALTER TABLE `User` DROP COLUMN IF EXISTS `violationLevel`;
