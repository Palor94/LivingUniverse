CREATE TABLE IF NOT EXISTS play_initiatives(
 id TEXT PRIMARY KEY, decision_key TEXT NOT NULL UNIQUE,
 actor_id TEXT NOT NULL, target_id TEXT NOT NULL, audience_json TEXT NOT NULL,
 location_id TEXT NOT NULL, world_day TEXT NOT NULL, slot TEXT NOT NULL,
 kind TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('offered','accepted','declined','deferred','observed','expired','stopped')),
 evidence_json TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL,
 source_line_id TEXT, appointment_id TEXT UNIQUE, revision INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS play_initiative_scene ON play_initiatives(location_id,world_day,slot);
CREATE INDEX IF NOT EXISTS play_initiative_pair ON play_initiatives(actor_id,target_id,created_at);
