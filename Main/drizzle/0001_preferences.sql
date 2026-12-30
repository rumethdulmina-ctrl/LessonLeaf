CREATE TABLE dashboard_settings (
  owner TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL,
  settings TEXT NOT NULL,
  previous TEXT
);
