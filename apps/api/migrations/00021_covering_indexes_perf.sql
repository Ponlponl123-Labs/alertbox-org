-- +goose Up
-- ============================================================================
-- COVERING INDEXES FOR ZERO-PK-HOP READS & ZERO-FILESORT QUERIES
-- Target: MariaDB Galera Cluster (InnoDB, online DDL)
-- ============================================================================

ALTER TABLE `SessionUsage`
  ADD INDEX `SessionUsage_sessionId_id_createdAt_idx` (`sessionId`, `id`, `createdAt`),
  ALGORITHM=INPLACE, LOCK=NONE;

ALTER TABLE `OrganizationMember`
  ADD INDEX `OrganizationMember_userId_cover_idx` (`userId`, `isDeleted`, `createdAt`, `orgId`, `role`, `permissions`),
  ADD INDEX `OrganizationMember_orgId_cover_idx` (`orgId`, `isDeleted`, `createdAt`, `userId`, `role`, `permissions`),
  ALGORITHM=INPLACE, LOCK=NONE;

ALTER TABLE `OrganizationInvite`
  ADD INDEX `OrganizationInvite_orgId_active_idx` (`orgId`, `acceptedAt`, `expiresAt`, `createdAt`),
  ALGORITHM=INPLACE, LOCK=NONE;

-- +goose Down
ALTER TABLE `OrganizationInvite`
  DROP INDEX `OrganizationInvite_orgId_active_idx`,
  ALGORITHM=INPLACE, LOCK=NONE;

ALTER TABLE `OrganizationMember`
  DROP INDEX `OrganizationMember_orgId_cover_idx`,
  DROP INDEX `OrganizationMember_userId_cover_idx`,
  ALGORITHM=INPLACE, LOCK=NONE;

ALTER TABLE `SessionUsage`
  DROP INDEX `SessionUsage_sessionId_id_createdAt_idx`,
  ALGORITHM=INPLACE, LOCK=NONE;
