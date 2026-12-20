-- +goose Up
-- ============================================================================
-- O(1) MATERIALIZED COUNTERS & ACTIVITY TIMESTAMPS
-- Eliminates unbounded SessionUsage loads, OrganizationMember GROUP BY scans,
-- and O(N) COUNT(*) on Streamer transactions & audit logs.
-- Target: MariaDB Galera Cluster (InnoDB, instant/online DDL)
-- ============================================================================

ALTER TABLE `Session`
  ADD COLUMN IF NOT EXISTS `lastUsedAt` TIMESTAMP(0) NULL DEFAULT NULL;

SET @has_session_usage = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'SessionUsage');
SET @backfill_last_used_sql = IF(@has_session_usage > 0,
  'UPDATE `Session` s JOIN (SELECT `sessionId`, MAX(`createdAt`) AS lastUsedAt FROM `SessionUsage` GROUP BY `sessionId`) u ON u.`sessionId` = s.`id` SET s.`lastUsedAt` = u.`lastUsedAt`',
  'SELECT 1');
PREPARE stmt_backfill_last_used FROM @backfill_last_used_sql;
EXECUTE stmt_backfill_last_used;
DEALLOCATE PREPARE stmt_backfill_last_used;

ALTER TABLE `Organization`
  ADD COLUMN IF NOT EXISTS `memberCount` INT UNSIGNED NOT NULL DEFAULT 1;

UPDATE `Organization` o
LEFT JOIN (
  SELECT `orgId`, COUNT(*) AS cnt
  FROM `OrganizationMember`
  WHERE `isDeleted` IS NULL
  GROUP BY `orgId`
) m ON m.`orgId` = o.`id`
SET o.`memberCount` = COALESCE(m.cnt, 0);

ALTER TABLE `Streamer`
  ADD COLUMN IF NOT EXISTS `transactionCount` INT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `auditLogCount` INT UNSIGNED NOT NULL DEFAULT 0;

UPDATE `Streamer` s
LEFT JOIN (
  SELECT `streamerId`, COUNT(*) AS cnt
  FROM `TransactionLog`
  GROUP BY `streamerId`
) t ON t.`streamerId` = s.`id`
SET s.`transactionCount` = COALESCE(t.cnt, 0);

UPDATE `Streamer` s
LEFT JOIN (
  SELECT `targetId`, COUNT(*) AS cnt
  FROM `OrganizationAuditLog`
  WHERE `targetType` = 'STREAMER' AND `targetId` IS NOT NULL
  GROUP BY `targetId`
) a ON a.`targetId` = s.`id`
SET s.`auditLogCount` = COALESCE(a.cnt, 0);

-- +goose Down
ALTER TABLE `Streamer`
  DROP COLUMN IF EXISTS `auditLogCount`,
  DROP COLUMN IF EXISTS `transactionCount`;

ALTER TABLE `Organization`
  DROP COLUMN IF EXISTS `memberCount`;

ALTER TABLE `Session`
  DROP COLUMN IF EXISTS `lastUsedAt`;
