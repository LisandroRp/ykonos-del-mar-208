ALTER TABLE ykonos.users
  ADD COLUMN IF NOT EXISTS active integer NOT NULL DEFAULT 1 CHECK (active IN (0, 1));

DROP INDEX IF EXISTS ykonos.only_one_superadmin;

-- Serialize account changes to preserve at least one active superadmin.
CREATE TABLE IF NOT EXISTS ykonos.account_guard (
  id integer PRIMARY KEY CHECK (id = 1)
);
INSERT INTO ykonos.account_guard (id) VALUES (1) ON CONFLICT(id) DO NOTHING;
ALTER TABLE ykonos.account_guard ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ykonos.account_guard FROM PUBLIC, anon, authenticated;
