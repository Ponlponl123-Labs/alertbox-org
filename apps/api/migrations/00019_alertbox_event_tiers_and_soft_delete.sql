-- +goose Up
-- ============================================================================
-- ALERTBOX EVENT: SOFT DELETE, IS_ENABLED (TIMESTAMP), DISABLED_AT, MIN_TIP TIERS, ALWAYS_SHOW
-- Target: MariaDB Galera (InnoDB, utf8mb4_unicode_ci)
-- Idempotent & zero data loss: converts isEnabled TINYINT(1) -> TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0)
-- ============================================================================

DROP PROCEDURE IF EXISTS `migrate_alertbox_event_00019`;
-- +goose StatementBegin
CREATE PROCEDURE `migrate_alertbox_event_00019`()
BEGIN
  DECLARE is_enabled_type VARCHAR(64) DEFAULT NULL;

  IF (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'AlertboxEvent' AND index_name = 'AlertboxEvent_alertboxId_eventType_idx') = 0 THEN
    ALTER TABLE `AlertboxEvent` ADD INDEX `AlertboxEvent_alertboxId_eventType_idx` (`alertboxId`, `eventType`);
  END IF;

  IF (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'AlertboxEvent' AND index_name = 'AlertboxEvent_alertboxId_eventType_key') > 0 THEN
    ALTER TABLE `AlertboxEvent` DROP INDEX `AlertboxEvent_alertboxId_eventType_key`;
  END IF;

  ALTER TABLE `AlertboxEvent`
    ADD COLUMN IF NOT EXISTS `disabledAt` TIMESTAMP(0) NULL DEFAULT NULL AFTER `eventType`,
    ADD COLUMN IF NOT EXISTS `minTip` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `disabledAt`,
    ADD COLUMN IF NOT EXISTS `isAlwaysShow` TIMESTAMP(0) NULL DEFAULT NULL AFTER `minTip`,
    ADD COLUMN IF NOT EXISTS `deletedAt` TIMESTAMP(0) NULL DEFAULT NULL AFTER `ttsVoice`;

  SELECT `DATA_TYPE` INTO is_enabled_type
  FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'AlertboxEvent' AND column_name = 'isEnabled'
  LIMIT 1;

  IF is_enabled_type IS NULL THEN
    ALTER TABLE `AlertboxEvent`
      ADD COLUMN `isEnabled` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0) AFTER `eventType`;

    UPDATE `AlertboxEvent`
    SET `isEnabled` = CASE WHEN `disabledAt` IS NULL THEN CURRENT_TIMESTAMP(0) ELSE NULL END;
  ELSEIF is_enabled_type != 'timestamp' THEN
    UPDATE `AlertboxEvent`
    SET `disabledAt` = COALESCE(`disabledAt`, CURRENT_TIMESTAMP(0))
    WHERE `isEnabled` = 0;

    ALTER TABLE `AlertboxEvent`
      ADD COLUMN IF NOT EXISTS `isEnabledAt` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0) AFTER `eventType`;

    UPDATE `AlertboxEvent`
    SET `isEnabledAt` = CASE WHEN `isEnabled` = 1 THEN CURRENT_TIMESTAMP(0) ELSE NULL END;

    ALTER TABLE `AlertboxEvent`
      DROP COLUMN `isEnabled`,
      CHANGE COLUMN `isEnabledAt` `isEnabled` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0);
  END IF;
END;
-- +goose StatementEnd
CALL `migrate_alertbox_event_00019`();
DROP PROCEDURE IF EXISTS `migrate_alertbox_event_00019`;

-- +goose Down
DROP PROCEDURE IF EXISTS `rollback_alertbox_event_00019`;
-- +goose StatementBegin
CREATE PROCEDURE `rollback_alertbox_event_00019`()
BEGIN
  DECLARE is_enabled_type VARCHAR(64) DEFAULT NULL;

  SELECT `DATA_TYPE` INTO is_enabled_type
  FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'AlertboxEvent' AND column_name = 'isEnabled'
  LIMIT 1;

  IF is_enabled_type = 'timestamp' THEN
    ALTER TABLE `AlertboxEvent`
      ADD COLUMN IF NOT EXISTS `isEnabledBool` TINYINT(1) NOT NULL DEFAULT 1 AFTER `eventType`;

    UPDATE `AlertboxEvent`
    SET `isEnabledBool` = CASE WHEN `isEnabled` IS NOT NULL THEN 1 ELSE 0 END;

    ALTER TABLE `AlertboxEvent`
      DROP COLUMN `isEnabled`,
      CHANGE COLUMN `isEnabledBool` `isEnabled` TINYINT(1) NOT NULL DEFAULT 1;
  ELSEIF is_enabled_type IS NULL THEN
    ALTER TABLE `AlertboxEvent`
      ADD COLUMN `isEnabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `eventType`;

    UPDATE `AlertboxEvent`
    SET `isEnabled` = CASE WHEN `disabledAt` IS NULL THEN 1 ELSE 0 END;
  END IF;

  ALTER TABLE `AlertboxEvent`
    DROP COLUMN IF EXISTS `deletedAt`,
    DROP COLUMN IF EXISTS `isAlwaysShow`,
    DROP COLUMN IF EXISTS `minTip`,
    DROP COLUMN IF EXISTS `disabledAt`;

  IF (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'AlertboxEvent' AND index_name = 'AlertboxEvent_alertboxId_eventType_key') = 0
     AND (SELECT COUNT(*) FROM (SELECT `alertboxId`, `eventType` FROM `AlertboxEvent` GROUP BY `alertboxId`, `eventType` HAVING COUNT(*) > 1) d) = 0 THEN
    ALTER TABLE `AlertboxEvent` ADD UNIQUE KEY `AlertboxEvent_alertboxId_eventType_key` (`alertboxId`, `eventType`);
  END IF;

  IF (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'AlertboxEvent' AND index_name = 'AlertboxEvent_alertboxId_eventType_idx') > 0
     AND (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'AlertboxEvent' AND index_name = 'AlertboxEvent_alertboxId_eventType_key') > 0 THEN
    ALTER TABLE `AlertboxEvent` DROP INDEX `AlertboxEvent_alertboxId_eventType_idx`;
  END IF;
END;
-- +goose StatementEnd
CALL `rollback_alertbox_event_00019`();
DROP PROCEDURE IF EXISTS `rollback_alertbox_event_00019`;
