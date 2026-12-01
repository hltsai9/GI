-- 2026-11-30: admins can delete a test delivery and reset a location's starting count (test sites);
-- both are recorded in the audit log with this action.
ALTER TABLE audit_log MODIFY action ENUM('create','update','deactivate','restore','reclassify','delete') NOT NULL;
