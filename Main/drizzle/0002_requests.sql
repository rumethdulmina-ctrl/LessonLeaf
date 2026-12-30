CREATE TABLE improvements (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  detail TEXT NOT NULL,
  created INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  answer TEXT,
  answered INTEGER
);
