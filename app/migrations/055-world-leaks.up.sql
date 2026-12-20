-- 2026-12-02: a confidence Palor shared one-to-one, passed on by the man he told (rewindable).
CREATE TABLE IF NOT EXISTS world_leaks(
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  teller_id TEXT NOT NULL,
  listener_id TEXT NOT NULL,
  meeting_event_id TEXT NOT NULL,
  world_day TEXT NOT NULL,
  revealed_at TEXT,
  revealed_conversation_id TEXT,
  created_at TEXT NOT NULL,
  rewound_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS world_leaks_once ON world_leaks(event_id,teller_id) WHERE rewound_at IS NULL;
CREATE INDEX IF NOT EXISTS world_leaks_listener ON world_leaks(listener_id);
CREATE INDEX IF NOT EXISTS world_leaks_teller ON world_leaks(teller_id);
