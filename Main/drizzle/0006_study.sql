CREATE TABLE study_clock(
 owner TEXT PRIMARY KEY,
 alias TEXT UNIQUE,
 stamp INTEGER NOT NULL DEFAULT 0,
 deadline INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE study_days(
 owner TEXT NOT NULL,
 day INTEGER NOT NULL,
 seconds INTEGER NOT NULL,
 PRIMARY KEY(owner,day)
);
CREATE INDEX study_range ON study_days(day,owner);
-- Each account has one clock across all devices. A stopped or abandoned
-- tab cannot credit the idle gap. Local day zero is UTC+05:30.
CREATE TRIGGER count_study AFTER UPDATE OF stamp ON study_clock
WHEN NEW.stamp>OLD.stamp AND NEW.stamp-OLD.stamp<=90 AND OLD.deadline>OLD.stamp
BEGIN
 INSERT INTO study_days(owner,day,seconds)
 VALUES(NEW.owner,(OLD.stamp+19800)/86400,
   min(NEW.stamp,OLD.deadline,((OLD.stamp+19800)/86400+1)*86400-19800)-OLD.stamp)
 ON CONFLICT(owner,day) DO UPDATE SET seconds=min(86400,seconds+excluded.seconds);
 INSERT INTO study_days(owner,day,seconds)
 SELECT NEW.owner,(NEW.stamp+19800)/86400,min(NEW.stamp,OLD.deadline)-(NEW.stamp+19800)/86400*86400+19800
 WHERE (OLD.stamp+19800)/86400 < (NEW.stamp+19800)/86400
   AND min(NEW.stamp,OLD.deadline) > (NEW.stamp+19800)/86400*86400-19800
 ON CONFLICT(owner,day) DO UPDATE SET seconds=min(86400,seconds+excluded.seconds);
END;
