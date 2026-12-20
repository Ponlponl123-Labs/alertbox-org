-- +goose Up
-- Target: MariaDB Galera Cluster (InnoDB, utf8mb4_unicode_ci)
-- Purpose: Extract donor/tipping settings from Streamer into dedicated DonationSetting table,
--          add isOverrideAnonymousToDefaultName, and drop legacy Streamer social columns.

CREATE TABLE IF NOT EXISTS `DonationSetting` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `streamerId` BIGINT UNSIGNED NOT NULL,
  `defaultDonorName` VARCHAR(48) NOT NULL DEFAULT 'Anonymous',
  `defaultDonorAmount` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  `defaultDonorAvatar` VARCHAR(512) NULL DEFAULT NULL,
  `isDonorCanCustomAvatar` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
  `isOverrideAnonymousToDefaultName` TIMESTAMP(0) NULL DEFAULT NULL,
  `currency` SMALLINT UNSIGNED NULL DEFAULT NULL,
  `minTipAmount` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  `maxTipAmount` SMALLINT UNSIGNED NOT NULL DEFAULT 10000,
  `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updatedAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0),
  PRIMARY KEY (`id`),
  UNIQUE KEY `DonationSetting_streamerId_key` (`streamerId`),
  CONSTRAINT `DonationSetting_streamerId_fkey` FOREIGN KEY (`streamerId`) REFERENCES `Streamer` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Guarded backfill: catch up any legacy social/donation writes before dropping columns
DROP PROCEDURE IF EXISTS `migrate_streamer_legacy_to_dedicated`;
-- +goose StatementBegin
CREATE PROCEDURE `migrate_streamer_legacy_to_dedicated`()
BEGIN
  IF (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'Streamer' AND column_name = 'twitch') > 0
     AND (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'SocialLink') > 0 THEN
    INSERT INTO `SocialLink` (`ownerType`, `ownerId`, `platform`, `value`, `sortOrder`)
    SELECT src.`ownerType`, src.`ownerId`, src.`platform`, src.`value`, src.`sortOrder`
    FROM (
      SELECT 1 AS `ownerType`, `id` AS `ownerId`, 1 AS `platform`, TRIM(`twitch`) AS `value`, 0 AS `sortOrder` FROM `Streamer` WHERE `twitch` IS NOT NULL AND TRIM(`twitch`) != ''
      UNION ALL
      SELECT 1, `id`, 2, TRIM(`youtube`), 1 FROM `Streamer` WHERE `youtube` IS NOT NULL AND TRIM(`youtube`) != ''
      UNION ALL
      SELECT 1, `id`, 3, TRIM(`twitter`), 2 FROM `Streamer` WHERE `twitter` IS NOT NULL AND TRIM(`twitter`) != ''
      UNION ALL
      SELECT 1, `id`, 4, TRIM(`facebook`), 3 FROM `Streamer` WHERE `facebook` IS NOT NULL AND TRIM(`facebook`) != ''
      UNION ALL
      SELECT 1, `id`, 8, TRIM(`reddit`), 4 FROM `Streamer` WHERE `reddit` IS NOT NULL AND TRIM(`reddit`) != ''
      UNION ALL
      SELECT 1, `id`, 7, TRIM(`discord`), 5 FROM `Streamer` WHERE `discord` IS NOT NULL AND TRIM(`discord`) != ''
    ) src
    WHERE NOT EXISTS (
      SELECT 1 FROM `SocialLink` sl
      WHERE sl.`ownerType` = src.`ownerType`
        AND sl.`ownerId` = src.`ownerId`
        AND sl.`platform` = src.`platform`
        AND sl.`value` = src.`value`
    );
  END IF;

  IF (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'Streamer' AND column_name = 'defaultDonorName') > 0 THEN
    INSERT IGNORE INTO `DonationSetting` (
      `streamerId`,
      `defaultDonorName`,
      `defaultDonorAmount`,
      `defaultDonorAvatar`,
      `isDonorCanCustomAvatar`,
      `currency`,
      `minTipAmount`,
      `maxTipAmount`
    )
    SELECT
      `id`,
      `defaultDonorName`,
      `defaultDonorAmount`,
      `defaultDonorAvatar`,
      `isDonorCanCustomAvatar`,
      `currency`,
      `minTipAmount`,
      `maxTipAmount`
    FROM `Streamer`;
  END IF;
END;
-- +goose StatementEnd
CALL `migrate_streamer_legacy_to_dedicated`();
DROP PROCEDURE IF EXISTS `migrate_streamer_legacy_to_dedicated`;

ALTER TABLE `Streamer`
  DROP COLUMN IF EXISTS `twitch`,
  DROP COLUMN IF EXISTS `youtube`,
  DROP COLUMN IF EXISTS `twitter`,
  DROP COLUMN IF EXISTS `facebook`,
  DROP COLUMN IF EXISTS `reddit`,
  DROP COLUMN IF EXISTS `discord`,
  DROP COLUMN IF EXISTS `defaultDonorName`,
  DROP COLUMN IF EXISTS `defaultDonorAmount`,
  DROP COLUMN IF EXISTS `defaultDonorAvatar`,
  DROP COLUMN IF EXISTS `isDonorCanCustomAvatar`,
  DROP COLUMN IF EXISTS `currency`,
  DROP COLUMN IF EXISTS `minTipAmount`,
  DROP COLUMN IF EXISTS `maxTipAmount`;

-- +goose Down
ALTER TABLE `Streamer`
  ADD COLUMN IF NOT EXISTS `twitch` VARCHAR(48) NULL AFTER `publishedAt`,
  ADD COLUMN IF NOT EXISTS `youtube` VARCHAR(48) NULL AFTER `twitch`,
  ADD COLUMN IF NOT EXISTS `twitter` VARCHAR(48) NULL AFTER `youtube`,
  ADD COLUMN IF NOT EXISTS `facebook` VARCHAR(64) NULL AFTER `twitter`,
  ADD COLUMN IF NOT EXISTS `reddit` VARCHAR(48) NULL AFTER `facebook`,
  ADD COLUMN IF NOT EXISTS `discord` VARCHAR(32) NULL AFTER `reddit`,
  ADD COLUMN IF NOT EXISTS `defaultDonorName` VARCHAR(48) NOT NULL DEFAULT 'Anonymous' AFTER `discord`,
  ADD COLUMN IF NOT EXISTS `defaultDonorAmount` SMALLINT UNSIGNED NOT NULL DEFAULT 1 AFTER `defaultDonorName`,
  ADD COLUMN IF NOT EXISTS `defaultDonorAvatar` VARCHAR(512) NULL AFTER `defaultDonorAmount`,
  ADD COLUMN IF NOT EXISTS `isDonorCanCustomAvatar` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0) AFTER `defaultDonorAvatar`,
  ADD COLUMN IF NOT EXISTS `currency` SMALLINT UNSIGNED NULL AFTER `isDonorCanCustomAvatar`,
  ADD COLUMN IF NOT EXISTS `minTipAmount` SMALLINT UNSIGNED NOT NULL DEFAULT 1 AFTER `currency`,
  ADD COLUMN IF NOT EXISTS `maxTipAmount` SMALLINT UNSIGNED NOT NULL DEFAULT 10000 AFTER `minTipAmount`;

UPDATE `Streamer` s
JOIN `DonationSetting` d ON d.`streamerId` = s.`id`
SET
  s.`defaultDonorName` = d.`defaultDonorName`,
  s.`defaultDonorAmount` = d.`defaultDonorAmount`,
  s.`defaultDonorAvatar` = d.`defaultDonorAvatar`,
  s.`isDonorCanCustomAvatar` = d.`isDonorCanCustomAvatar`,
  s.`currency` = d.`currency`,
  s.`minTipAmount` = d.`minTipAmount`,
  s.`maxTipAmount` = d.`maxTipAmount`;

DROP TABLE IF EXISTS `DonationSetting`;
