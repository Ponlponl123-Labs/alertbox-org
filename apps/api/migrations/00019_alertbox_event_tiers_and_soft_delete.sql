-- +goose Up
-- ============================================================================
-- ALERTBOX EVENT: SOFT DELETE, DISABLED_AT, MIN_TIP TIERS, ALWAYS_SHOW
-- Target: MariaDB Galera (InnoDB, utf8mb4_unicode_ci)
-- ============================================================================

ALTER TABLE `AlertboxEvent`
  ADD INDEX `AlertboxEvent_alertboxId_eventType_idx` (`alertboxId`, `eventType`),
  DROP INDEX `AlertboxEvent_alertboxId_eventType_key`,
  ADD COLUMN `disabledAt` TIMESTAMP(0) NULL DEFAULT NULL AFTER `eventType`,
  ADD COLUMN `minTip` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `disabledAt`,
  ADD COLUMN `isAlwaysShow` TIMESTAMP(0) NULL DEFAULT NULL AFTER `minTip`,
  ADD COLUMN `deletedAt` TIMESTAMP(0) NULL DEFAULT NULL AFTER `ttsVoice`;

UPDATE `AlertboxEvent`
SET `disabledAt` = CURRENT_TIMESTAMP(0)
WHERE `isEnabled` = 0;

ALTER TABLE `AlertboxEvent`
  DROP COLUMN `isEnabled`;

-- +goose Down
ALTER TABLE `AlertboxEvent`
  ADD COLUMN `isEnabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `eventType`;

UPDATE `AlertboxEvent`
SET `isEnabled` = CASE WHEN `disabledAt` IS NULL THEN 1 ELSE 0 END;

ALTER TABLE `AlertboxEvent`
  DROP COLUMN `deletedAt`,
  DROP COLUMN `isAlwaysShow`,
  DROP COLUMN `minTip`,
  DROP COLUMN `disabledAt`,
  ADD UNIQUE KEY `AlertboxEvent_alertboxId_eventType_key` (`alertboxId`, `eventType`),
  DROP INDEX `AlertboxEvent_alertboxId_eventType_idx`;
