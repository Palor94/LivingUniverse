-- Story threads T3 (2026-11-24): which thread stage a Play conversation carried. The save-point
-- summary may only choose an exit of a stage recorded here, and only while it is still current.
CREATE TABLE IF NOT EXISTS story_thread_scenes(
  conversation_id TEXT NOT NULL,
  thread_id TEXT NOT NULL REFERENCES story_threads(id),
  stage_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  world_day TEXT NOT NULL,
  slot TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY(conversation_id,thread_id)
);
