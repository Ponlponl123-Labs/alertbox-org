-- +goose Up
-- SQL in section 'Up' is executed when this migration is applied.
-- Target: MariaDB Galera Cluster (InnoDB, utf8mb4_unicode_ci)
-- Non-blocking online DDL for Galera TOI safety
-- Deduplicate any colliding Streamer.name values (keeping active/oldest row untouched, zero row loss)
DROP PROCEDURE IF EXISTS `dedupe_streamer_names`;
-- +goose StatementBegin
CREATE PROCEDURE `dedupe_streamer_names`()
BEGIN
  DECLARE has_dupes INT DEFAULT 0;
  SELECT COUNT(*) INTO has_dupes
  FROM (
    SELECT `name` FROM `Streamer` GROUP BY `name` HAVING COUNT(*) > 1
  ) d;

  IF has_dupes > 0 THEN
    UPDATE `Streamer` s
    JOIN (
      SELECT `id`, `name`,
        ROW_NUMBER() OVER (PARTITION BY `name` ORDER BY (`deletedAt` IS NOT NULL) ASC, `id` ASC) AS rn
      FROM `Streamer`
    ) r ON r.`id` = s.`id`
    SET s.`name` = CONCAT(LEFT(s.`name`, 64 - CHAR_LENGTH(CONCAT('_', s.`id`))), '_', s.`id`)
    WHERE r.rn > 1;
  END IF;
END;
-- +goose StatementEnd
CALL `dedupe_streamer_names`();
DROP PROCEDURE IF EXISTS `dedupe_streamer_names`;

CREATE UNIQUE INDEX IF NOT EXISTS `Streamer_name_unique_idx`
  ON `Streamer`(`name`)
  ALGORITHM=INPLACE LOCK=NONE;

-- +goose Down
-- SQL in section 'Down' is executed when this migration is rolled back.
DROP INDEX IF EXISTS `Streamer_name_unique_idx` ON `Streamer`
  ALGORITHM=INPLACE LOCK=NONE;
