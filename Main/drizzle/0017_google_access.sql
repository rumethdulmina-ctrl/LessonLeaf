CREATE TABLE google_library_access (
  google_id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL UNIQUE,
  account_hint TEXT NOT NULL,
  granted_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE google_library_requests (
  code_hash TEXT PRIMARY KEY NOT NULL,
  google_id TEXT NOT NULL UNIQUE,
  address TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX google_request_expiry ON google_library_requests(expires_at);
