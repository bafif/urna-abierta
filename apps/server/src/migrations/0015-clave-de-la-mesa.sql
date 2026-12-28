-- The key each table has in the file it came from. Its name can change here; the key says it is still the same one when the roll is uploaded again.
ALTER TABLE polling_tables ADD COLUMN IF NOT EXISTS source_key text;
