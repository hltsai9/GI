-- 2026-12-02: site-wide options an admin can switch in Settings › Options.
-- line_entry: Receive › New delivery also offers "One line at a time" (default off: only the size × color grid).
CREATE TABLE app_option (
  name        VARCHAR(64)  NOT NULL PRIMARY KEY,
  value       VARCHAR(255) NOT NULL,
  updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by  BIGINT UNSIGNED NULL,
  CONSTRAINT fk_option_user FOREIGN KEY (updated_by) REFERENCES app_user(id)
) ENGINE=InnoDB;
