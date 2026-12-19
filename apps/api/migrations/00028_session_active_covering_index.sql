-- +goose Up
-- Target: MariaDB Galera Cluster (InnoDB, utf8mb4_unicode_ci)
-- Purpose: Replace Session_userId_disabledAt_expiresAt_idx with a covering index
--          to eliminate clustered-PK bookmark lookups on active-session queries.

CREATE INDEX IF NOT EXISTS `Session_userId_active_cover_idx`
  ON `Session`(`userId`, `disabledAt`, `expiresAt`, `createdAt`, `lastUsedAt`, `ipAddress`);

DROP INDEX IF EXISTS `Session_userId_disabledAt_expiresAt_idx` ON `Session`;

-- +goose Down
CREATE INDEX IF NOT EXISTS `Session_userId_disabledAt_expiresAt_idx`
  ON `Session`(`userId`, `disabledAt`, `expiresAt`);

DROP INDEX IF EXISTS `Session_userId_active_cover_idx` ON `Session`;
