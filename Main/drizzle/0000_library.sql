CREATE TABLE recordings (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  body TEXT NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (owner, id)
);
