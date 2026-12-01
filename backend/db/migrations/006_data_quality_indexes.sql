-- 2026-12-01: faster Settings › Data quality as issue history grows (docs/RELEASE_NOTES.md, step 1 of the plan).
-- Without these, three parts of the page read the whole issue table or the whole barcode master on every visit.

-- "Unregistered per day": the index holds every column the query reads, so only the chosen days are read.
ALTER TABLE issue_import ADD KEY ix_issue_day_cover (issued_day, status, location_id, quality);

-- Barcode master rows that disagree (count and list): only the tied barcodes, newest first.
ALTER TABLE barcode_master ADD KEY ix_master_tied (tied, rectime);

-- Scans the barcode master had to decide or fill (several versions, or an empty value): a stored flag that is
-- 1 for those scans and NULL for all others, so the index holds just those few rows.
ALTER TABLE issue_import
  ADD COLUMN needs_master TINYINT AS (IF(conflict IS NOT NULL OR missing_values IS NOT NULL, 1, NULL)) PERSISTENT,
  ADD KEY ix_issue_needs_master (needs_master, status, conflict);
