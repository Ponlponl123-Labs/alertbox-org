-- +goose Up
-- Target: MariaDB Galera Cluster (InnoDB, utf8mb4_unicode_ci)
-- Purpose: Drop write-only SessionUsage table; session usage audit events now stream via
--          structured JSON stdout -> Promtail -> Loki, while Session.lastUsedAt stays O(1) on Session.
DROP TABLE IF EXISTS `SessionUsage`;

-- +goose Down
CREATE TABLE IF NOT EXISTS `SessionUsage` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sessionId` BIGINT UNSIGNED NOT NULL,
  `userId` BIGINT UNSIGNED NOT NULL,
  `ipAddress` VARCHAR(64) NOT NULL,
  `deletedAt` TIMESTAMP(0) NULL DEFAULT NULL,
  `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  PRIMARY KEY (`id`),
  KEY `SessionUsage_sessionId_createdAt_idx` (`sessionId`, `createdAt`),
  KEY `SessionUsage_userId_idx` (`userId`),
  CONSTRAINT `SessionUsage_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `Session` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `SessionUsage_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
