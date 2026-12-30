CREATE TABLE chat_people(
 owner TEXT PRIMARY KEY,code TEXT UNIQUE NOT NULL
);
CREATE TABLE chat_pairs(
 id TEXT PRIMARY KEY, sender TEXT NOT NULL, receiver TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('pending','accepted','declined','blocked')),
 created INTEGER NOT NULL, updated INTEGER NOT NULL,
 CHECK(sender<>receiver)
);
CREATE UNIQUE INDEX chat_peers ON chat_pairs(min(sender,receiver),max(sender,receiver));
CREATE INDEX chat_receiver ON chat_pairs(receiver,status);
CREATE INDEX chat_sender ON chat_pairs(sender,status);
CREATE TABLE chat_messages(
 n INTEGER PRIMARY KEY AUTOINCREMENT,
 channel TEXT NOT NULL,author TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL,
 client_id TEXT NOT NULL,
 UNIQUE(channel,author,client_id)
);
CREATE INDEX chat_recent ON chat_messages(channel,n);
CREATE INDEX chat_rate ON chat_messages(author,created);
