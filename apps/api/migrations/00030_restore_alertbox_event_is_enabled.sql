-- +goose Up
-- ============================================================================
-- RESTORE AlertboxEvent.isEnabled AS NULLABLE TIMESTAMP(0)
-- Target: MariaDB Galera Cluster (InnoDB, utf8mb4_unicode_ci)
-- Purpose: Ensures DBs that already applied legacy 00019 regain isEnabled
--          as TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0), backfilled from disabledAt.
-- ============================================================================

DROP PROCEDURE IF EXISTS `restore_alertbox_event_is_enabled`;
-- +goose StatementBegin
CREATE PROCEDURE `restore_alertbox_event_is_enabled`()
BEGIN
  DECLARE is_enabled_type VARCHAR(64) DEFAULT NULL;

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
CALL `restore_alertbox_event_is_enabled`();
DROP PROCEDURE IF EXISTS `restore_alertbox_event_is_enabled`;

-- +goose Down
-- Safe no-op to avoid accidental data loss on AlertboxEvent.isEnabled
SELECT 1;
