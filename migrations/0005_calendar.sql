-- Kalendar: tadbirlar (jonli dars, konsultatsiya, muddat, e'lon), laboratoriya muddatlari va Telegram eslatmalari.
CREATE TABLE events (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  title         TEXT    NOT NULL,
  description   TEXT,
  kind          TEXT    NOT NULL DEFAULT 'event' CHECK (kind IN ('live', 'consultation', 'deadline', 'announcement', 'event')),
  starts_at     TEXT    NOT NULL,              -- ISO (UTC)
  ends_at       TEXT,
  all_day       INTEGER NOT NULL DEFAULT 0,
  location_url  TEXT,                          -- jonli dars havolasi (Zoom, Meet, Telegram)
  audience      TEXT    NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'students', 'teachers', 'course')),
  course_id     INTEGER REFERENCES courses (id) ON DELETE CASCADE,
  created_by    INTEGER REFERENCES users (id) ON DELETE SET NULL,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_events_start ON events (starts_at);
CREATE INDEX idx_events_course ON events (course_id, starts_at);

ALTER TABLE labs ADD COLUMN due_at TEXT;      -- ixtiyoriy topshirish muddati (ISO, UTC)
CREATE INDEX idx_labs_due ON labs (due_at);

-- Telegram eslatmasi bir marta yuborilishi uchun
CREATE TABLE reminder_log (
  user_id     INTEGER NOT NULL,
  ref         TEXT    NOT NULL,                -- 'event:12' yoki 'lab:5'
  sent_at     TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, ref)
);
