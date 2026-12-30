-- Existing consent covers watch time only. Total time is separately opt-in.
ALTER TABLE study_clock ADD COLUMN share_total INTEGER NOT NULL DEFAULT 0;
