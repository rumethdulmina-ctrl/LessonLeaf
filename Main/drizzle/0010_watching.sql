-- One lease per account limits credit to one playing device at a time.
CREATE TABLE video_clock(
 owner TEXT PRIMARY KEY, recording TEXT NOT NULL, token TEXT NOT NULL,
 seq INTEGER NOT NULL, stamp INTEGER NOT NULL, elapsed INTEGER NOT NULL,
 active INTEGER NOT NULL
);
CREATE TABLE video_days(
 owner TEXT NOT NULL, recording TEXT NOT NULL, day INTEGER NOT NULL,
 millis INTEGER NOT NULL,
 PRIMARY KEY(owner,day,recording)
);
CREATE INDEX video_history ON video_days(owner,recording);
CREATE TRIGGER video_start AFTER INSERT ON video_clock
BEGIN
 INSERT OR IGNORE INTO study_clock(owner) VALUES (NEW.owner);
END;
-- A heartbeat can only earn observed playback since the previous sample,
-- capped at elapsed server time. Allocate midnight crossings to local days.
CREATE TRIGGER video_advance AFTER UPDATE ON video_clock
WHEN OLD.active=1 AND NEW.token=OLD.token AND NEW.recording=OLD.recording
 AND NEW.stamp>OLD.stamp AND NEW.stamp-OLD.stamp<=30000 AND NEW.elapsed>OLD.elapsed
BEGIN
 INSERT INTO video_days(owner,recording,day,millis)
 VALUES(NEW.owner,NEW.recording,(NEW.stamp+19800000)/86400000,
  min(NEW.elapsed-OLD.elapsed,NEW.stamp-OLD.stamp,(NEW.stamp+19800000)%86400000))
 ON CONFLICT(owner,day,recording) DO UPDATE SET millis=millis+excluded.millis;
 INSERT INTO video_days(owner,recording,day,millis)
 SELECT NEW.owner,NEW.recording,(OLD.stamp+19800000)/86400000,
  min(NEW.elapsed-OLD.elapsed,NEW.stamp-OLD.stamp)-(NEW.stamp+19800000)%86400000
 WHERE min(NEW.elapsed-OLD.elapsed,NEW.stamp-OLD.stamp)>(NEW.stamp+19800000)%86400000
 ON CONFLICT(owner,day,recording) DO UPDATE SET millis=millis+excluded.millis;
END;
