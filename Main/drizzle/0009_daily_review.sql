CREATE INDEX IF NOT EXISTS review_owner_created ON improvements(owner,created);
INSERT OR IGNORE INTO improvements (id,owner,detail,created,review_key) VALUES ('00000000-0000-4000-8000-000000000005','__lessonleaf_self_test__','One-time release test',0,lower(hex(randomblob(32))));
