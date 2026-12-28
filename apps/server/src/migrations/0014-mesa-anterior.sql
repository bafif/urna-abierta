-- The tables a poll watcher had before: someone moved, or relieved by another person. Their phone may still have things
-- to send for that table, marked with no signal, and hears that it is no longer theirs, so it lets go of its roll.
CREATE TABLE IF NOT EXISTS former_tables (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  table_id text NOT NULL REFERENCES polling_tables (id) ON DELETE CASCADE,
  moved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, table_id)
);

-- Here and not in each route, because a table changes hands in several: from the person, from the table, from the team.
-- When the person or the table itself is what goes away, there is nothing to remember.
CREATE OR REPLACE FUNCTION remember_former_table() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO former_tables (user_id, table_id)
    SELECT u.id, t.id FROM users u, polling_tables t WHERE u.id = OLD.user_id AND t.id = OLD.table_id
    ON CONFLICT (user_id, table_id) DO UPDATE SET moved_at = now();
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS role_assignment_moved ON role_assignments;
CREATE TRIGGER role_assignment_moved AFTER UPDATE OF table_id ON role_assignments
  FOR EACH ROW WHEN (OLD.role = 'fiscal' AND OLD.table_id IS NOT NULL AND OLD.table_id IS DISTINCT FROM NEW.table_id)
  EXECUTE FUNCTION remember_former_table();
DROP TRIGGER IF EXISTS role_assignment_removed ON role_assignments;
CREATE TRIGGER role_assignment_removed AFTER DELETE ON role_assignments
  FOR EACH ROW WHEN (OLD.role = 'fiscal' AND OLD.table_id IS NOT NULL)
  EXECUTE FUNCTION remember_former_table();
