-- +goose Up
-- ============================================================================
-- O(1) MATERIALIZED AUDIT LOG COUNTER ON ORGANIZATION
-- Eliminates O(N) B-Tree leaf scans for unfiltered OrganizationAuditLog COUNT(*)
-- Target: MariaDB Galera (InnoDB, online DDL)
-- ============================================================================

ALTER TABLE `Organization`
  ADD COLUMN `auditLogCount` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `violationLevel`,
  ALGORITHM=INPLACE, LOCK=NONE;

UPDATE `Organization` o
LEFT JOIN (
  SELECT `orgId`, COUNT(*) AS cnt
  FROM `OrganizationAuditLog`
  GROUP BY `orgId`
) a ON a.`orgId` = o.`id`
SET o.`auditLogCount` = COALESCE(a.cnt, 0);

-- +goose Down
ALTER TABLE `Organization`
  DROP COLUMN `auditLogCount`,
  ALGORITHM=INPLACE, LOCK=NONE;
