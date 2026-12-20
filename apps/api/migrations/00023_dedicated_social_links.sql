-- +goose Up
-- ============================================================================
-- DEDICATED FLEXIBLE SOCIAL LINKS TABLE (MULTI-OWNER, MULTI-PLATFORM)
-- Compact TINYINT UNSIGNED enums + full covering index (0 PK hops, 0 filesort)
-- Target: MariaDB Galera Cluster (InnoDB, utf8mb4_unicode_ci)
-- ============================================================================

CREATE TABLE IF NOT EXISTS `SocialLink` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ownerType` TINYINT UNSIGNED NOT NULL COMMENT '1=STREAMER, 2=ORG, 3=USER',
  `ownerId` BIGINT UNSIGNED NOT NULL,
  `platform` TINYINT UNSIGNED NOT NULL COMMENT '0=CUSTOM, 1=TWITCH, 2=YOUTUBE, 3=TWITTER, 4=FACEBOOK, 5=INSTAGRAM, 6=TIKTOK, 7=DISCORD, 8=REDDIT, 9=GITHUB',
  `label` VARCHAR(64) NULL DEFAULT NULL,
  `value` VARCHAR(320) NOT NULL,
  `sortOrder` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `disabledAt` TIMESTAMP(0) NULL DEFAULT NULL,
  `deletedAt` TIMESTAMP(0) NULL DEFAULT NULL,
  `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updatedAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0),
  PRIMARY KEY (`id`),
  INDEX `SocialLink_owner_cover_idx` (`ownerType`, `ownerId`, `deletedAt`, `sortOrder`, `id`, `platform`, `disabledAt`, `label`, `value`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Backfill existing legacy Streamer social columns (ownerType = 1, idempotent + column-guarded)
DROP PROCEDURE IF EXISTS `backfill_streamer_social_links`;
-- +goose StatementBegin
CREATE PROCEDURE `backfill_streamer_social_links`()
BEGIN
  IF (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'Streamer' AND column_name = 'twitch') > 0 THEN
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
        AND sl.`deletedAt` IS NULL
    );
  END IF;
END;
-- +goose StatementEnd
CALL `backfill_streamer_social_links`();
DROP PROCEDURE IF EXISTS `backfill_streamer_social_links`;

-- +goose Down
DROP TABLE IF EXISTS `SocialLink`;
