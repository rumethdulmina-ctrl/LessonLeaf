UPDATE improvements SET review_key=lower(hex(randomblob(32))) WHERE status='pending' AND review_key IS NULL;
