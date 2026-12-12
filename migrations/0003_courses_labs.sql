-- Kurslar, virtual laboratoriyalar (video + transkripsiya, prezentatsiya, test), progress va ballar.
CREATE TABLE courses (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  slug            TEXT    NOT NULL UNIQUE,
  title_uz        TEXT    NOT NULL,
  title_ru        TEXT,
  description_uz  TEXT,
  description_ru  TEXT,
  category        TEXT    NOT NULL DEFAULT 'boshqa',
  cover_url       TEXT,
  teacher_id      INTEGER REFERENCES users (id) ON DELETE SET NULL,
  is_published    INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE labs (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id         INTEGER REFERENCES courses (id) ON DELETE CASCADE,
  title_uz          TEXT    NOT NULL,
  title_ru          TEXT,
  summary_uz        TEXT,
  summary_ru        TEXT,
  youtube_id        TEXT,                    -- Unlisted video ID (11 belgi)
  transcript_json   TEXT,                    -- [{"s":0.0,"e":4.2,"t":"..."}]
  presentation_url  TEXT,                    -- PDF yoki Google Slides embed havolasi
  simulation_url    TEXT,                    -- ixtiyoriy brauzer simulyatsiyasi (iframe)
  pass_percent      INTEGER NOT NULL DEFAULT 70,
  sort_order        INTEGER NOT NULL DEFAULT 0,
  is_published      INTEGER NOT NULL DEFAULT 0,
  created_by        INTEGER REFERENCES users (id) ON DELETE SET NULL,
  created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_labs_course ON labs (course_id, sort_order);

CREATE TABLE lab_questions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  lab_id        INTEGER NOT NULL REFERENCES labs (id) ON DELETE CASCADE,
  prompt_uz     TEXT    NOT NULL,
  prompt_ru     TEXT,
  options_json  TEXT    NOT NULL,            -- ["A", "B", "C", "D"]
  correct_index INTEGER NOT NULL,
  explanation   TEXT,
  sort_order    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_lab_questions_lab ON lab_questions (lab_id, sort_order);

CREATE TABLE enrollments (
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  course_id   INTEGER NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, course_id)
);
CREATE INDEX idx_enrollments_course_date ON enrollments (course_id, created_at);
CREATE INDEX idx_enrollments_date ON enrollments (created_at);

CREATE TABLE lab_progress (
  user_id           INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  lab_id            INTEGER NOT NULL REFERENCES labs (id) ON DELETE CASCADE,
  video_done_at     TEXT,
  slides_done_at    TEXT,
  best_score        INTEGER,                 -- foiz
  test_passed_at    TEXT,
  test_attempts     INTEGER NOT NULL DEFAULT 0,
  updated_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, lab_id)
);

-- Ballar jurnali: har bir mukofot bir marta (UNIQUE), jami ball SUM bilan hisoblanadi
CREATE TABLE points_ledger (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  source      TEXT    NOT NULL,              -- lab_video, lab_slides, lab_test, lab_sim, streak, ...
  ref_id      INTEGER NOT NULL DEFAULT 0,
  points      INTEGER NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, source, ref_id)
);
CREATE INDEX idx_points_user ON points_ledger (user_id, created_at);
CREATE INDEX idx_points_date ON points_ledger (created_at);
