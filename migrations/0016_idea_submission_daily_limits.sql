CREATE TABLE idea_submission_daily_limits (
  ip_hash TEXT PRIMARY KEY NOT NULL,
  submission_date TEXT NOT NULL,
  submission_count INTEGER NOT NULL CHECK (submission_count BETWEEN 1 AND 2)
);

CREATE INDEX idea_submission_daily_limits_date_idx
  ON idea_submission_daily_limits (submission_date);
