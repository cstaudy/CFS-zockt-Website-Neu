-- Local-only, unregistered draft. Do not add to the migration manifest or run against Production.
-- Reviewed Music Feedback projects reference existing owner-scoped audio assets.
CREATE TABLE creator_music_feedback_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, account_id)
);
CREATE INDEX creator_music_feedback_projects_account_idx
  ON creator_music_feedback_projects(account_id, updated_at DESC);

CREATE TABLE creator_music_feedback_tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  account_id uuid NOT NULL,
  asset_id uuid NOT NULL REFERENCES creator_assets(id) ON DELETE RESTRICT,
  position smallint NOT NULL CHECK (position BETWEEN 0 AND 9),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, asset_id),
  UNIQUE (project_id, position),
  UNIQUE (id, project_id, account_id),
  FOREIGN KEY (project_id, account_id)
    REFERENCES creator_music_feedback_projects(id, account_id) ON DELETE CASCADE
);
CREATE INDEX creator_music_feedback_tracks_owner_idx
  ON creator_music_feedback_tracks(account_id, project_id, position);

CREATE TABLE creator_music_feedback_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  account_id uuid NOT NULL,
  track_id uuid NOT NULL,
  time_ms integer NOT NULL CHECK (time_ms BETWEEN 0 AND 86400000),
  category text NOT NULL DEFAULT 'general'
    CHECK (category IN ('general','arrangement','mix','vocal','instrument','transition','strength')),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, project_id, account_id),
  FOREIGN KEY (project_id, account_id)
    REFERENCES creator_music_feedback_projects(id, account_id) ON DELETE CASCADE,
  FOREIGN KEY (track_id, project_id, account_id)
    REFERENCES creator_music_feedback_tracks(id, project_id, account_id) ON DELETE CASCADE
);
CREATE INDEX creator_music_feedback_notes_track_idx
  ON creator_music_feedback_notes(account_id, project_id, track_id, time_ms);
