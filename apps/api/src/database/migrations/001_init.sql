-- Initial schema. Rebuilt from the recovered legacy design (final DB design doc),
-- with the composite replacement foreign key and session versioning that the
-- legacy audit found missing. Requires PostgreSQL 15+ (ON DELETE SET NULL (col)).

CREATE TABLE "user" (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  username varchar(32),
  username_normalized varchar(32),
  display_name varchar(64),
  avatar_key varchar(255),
  preferred_language varchar(35),
  role varchar(16) NOT NULL DEFAULT 'user',
  status varchar(16) NOT NULL DEFAULT 'active',
  session_version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  pending_deletion_at timestamptz,
  deleted_at timestamptz,
  suspended_until timestamptz,
  CONSTRAINT pk_user PRIMARY KEY (id),
  CONSTRAINT ck_user_role CHECK (role IN ('user','admin')),
  CONSTRAINT ck_user_status CHECK (status IN ('active','suspended','banned','pending_deletion','deleted')),
  CONSTRAINT ck_user_username_pair CHECK ((username IS NULL) = (username_normalized IS NULL)),
  CONSTRAINT ck_user_username_format CHECK (username IS NULL OR username ~ '^[A-Za-z0-9_.-]{3,32}$'),
  CONSTRAINT ck_user_username_norm_sync CHECK (username IS NULL OR username_normalized = lower(btrim(username)))
);
CREATE UNIQUE INDEX uq_user_username_norm ON "user" (username_normalized) WHERE username_normalized IS NOT NULL;

CREATE TABLE user_credential (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type varchar(16) NOT NULL,
  password_hash varchar(255) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_user_credential PRIMARY KEY (id),
  CONSTRAINT fk_user_credential_user FOREIGN KEY (user_id) REFERENCES "user" (id) ON DELETE CASCADE,
  CONSTRAINT uq_user_credential_user_type UNIQUE (user_id, type),
  CONSTRAINT ck_user_credential_type CHECK (type IN ('password'))
);

CREATE TABLE oauth_account (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  provider varchar(16) NOT NULL,
  provider_subject_id varchar(255) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_oauth_account PRIMARY KEY (id),
  CONSTRAINT fk_oauth_account_user FOREIGN KEY (user_id) REFERENCES "user" (id) ON DELETE CASCADE,
  CONSTRAINT uq_oauth_account_provider_subject UNIQUE (provider, provider_subject_id),
  CONSTRAINT ck_oauth_account_provider CHECK (provider IN ('google'))
);
CREATE INDEX ix_oauth_account_user ON oauth_account (user_id);

CREATE TABLE refresh_token_family (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  CONSTRAINT pk_refresh_token_family PRIMARY KEY (id),
  CONSTRAINT fk_refresh_token_family_user FOREIGN KEY (user_id) REFERENCES "user" (id) ON DELETE CASCADE,
  CONSTRAINT uq_refresh_token_family_id_user UNIQUE (id, user_id)
);
CREATE INDEX ix_refresh_token_family_user ON refresh_token_family (user_id);

CREATE TABLE refresh_token (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL,
  user_id uuid NOT NULL,
  token_hash varchar(64) NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  replaced_by_token_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_refresh_token PRIMARY KEY (id),
  CONSTRAINT uq_refresh_token_hash UNIQUE (token_hash),
  CONSTRAINT uq_refresh_token_replaced_by UNIQUE (replaced_by_token_id),
  CONSTRAINT uq_refresh_token_id_family_user UNIQUE (id, family_id, user_id),
  CONSTRAINT fk_refresh_token_family FOREIGN KEY (family_id, user_id)
    REFERENCES refresh_token_family (id, user_id) ON DELETE CASCADE,
  CONSTRAINT fk_refresh_token_replaced_by FOREIGN KEY (replaced_by_token_id, family_id, user_id)
    REFERENCES refresh_token (id, family_id, user_id) ON DELETE SET NULL (replaced_by_token_id),
  CONSTRAINT ck_refresh_token_no_self CHECK (replaced_by_token_id IS NULL OR replaced_by_token_id <> id)
);
CREATE INDEX ix_refresh_token_family ON refresh_token (family_id);
CREATE INDEX ix_refresh_token_user ON refresh_token (user_id);
CREATE INDEX ix_refresh_token_expires ON refresh_token (expires_at);

CREATE TABLE purge_audit (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  action varchar(20) NOT NULL,
  action_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  purged_at timestamptz,
  performed_by varchar(128),
  reason varchar(255),
  CONSTRAINT pk_purge_audit PRIMARY KEY (id),
  CONSTRAINT ck_purge_audit_action CHECK (action IN ('delete','purge'))
);

CREATE TABLE user_location (
  user_id uuid PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  country_code char(2) NOT NULL,
  region_code varchar(16),
  city_name varchar(96),
  source varchar(8) NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_user_location_source CHECK (source IN ('device','manual')),
  CONSTRAINT ck_user_location_country CHECK (country_code ~ '^[A-Z]{2}$')
);

CREATE TABLE conversation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a uuid NOT NULL REFERENCES "user" (id),
  user_b uuid NOT NULL REFERENCES "user" (id),
  room varchar(64) NOT NULL UNIQUE,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  CONSTRAINT ck_conversation_distinct CHECK (user_a <> user_b)
);
CREATE INDEX ix_conversation_user_a ON conversation (user_a, started_at DESC);
CREATE INDEX ix_conversation_user_b ON conversation (user_b, started_at DESC);

CREATE TABLE violation_category (
  key varchar(48) PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);
INSERT INTO violation_category (key, sort_order) VALUES
  ('nudity_sexual_exposure', 1), ('racism_racial_abuse', 2), ('harassment_threats', 3),
  ('violence', 4), ('animal_abuse', 5), ('human_abuse', 6),
  ('terrorist_promotion', 7), ('dangerous_extremism', 8), ('other_harmful_illegal', 9);

CREATE TABLE report (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES "user" (id),
  reported_user_id uuid NOT NULL REFERENCES "user" (id),
  conversation_id uuid NOT NULL REFERENCES conversation (id),
  category_key varchar(48) NOT NULL REFERENCES violation_category (key),
  description varchar(2000),
  state varchar(24) NOT NULL DEFAULT 'evidence_pending',
  evidence_object_key varchar(255),
  evidence_protected boolean NOT NULL DEFAULT true,
  idempotency_key varchar(64),
  abuse_flag boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CONSTRAINT uq_report_reporter_conversation UNIQUE (reporter_id, conversation_id),
  CONSTRAINT uq_report_idempotency UNIQUE (reporter_id, idempotency_key),
  CONSTRAINT ck_report_state CHECK (state IN ('submitted','evidence_pending','under_review','resolved','rejected')),
  CONSTRAINT ck_report_not_self CHECK (reporter_id <> reported_user_id)
);
CREATE INDEX ix_report_state ON report (state, created_at);

CREATE TABLE moderation_assessment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES report (id),
  source varchar(8) NOT NULL,
  category_key varchar(48),
  confidence numeric(4,3),
  summary varchar(2000) NOT NULL,
  requires_human_review boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_assessment_source CHECK (source IN ('ai','human'))
);

CREATE TABLE violation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  report_id uuid NOT NULL REFERENCES report (id),
  confirmed_by uuid NOT NULL REFERENCES "user" (id),
  sequence_number integer NOT NULL,
  punishment varchar(24) NOT NULL,
  suspended_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_violation_report UNIQUE (report_id),
  CONSTRAINT ck_violation_punishment CHECK (punishment IN ('suspension','ban'))
);

CREATE TABLE appeal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  violation_id uuid NOT NULL REFERENCES violation (id),
  user_id uuid NOT NULL REFERENCES "user" (id),
  text varchar(2000) NOT NULL,
  state varchar(16) NOT NULL DEFAULT 'open',
  decided_by uuid REFERENCES "user" (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  CONSTRAINT uq_appeal_violation UNIQUE (violation_id),
  CONSTRAINT ck_appeal_state CHECK (state IN ('open','upheld','overturned'))
);

CREATE TABLE app_setting (
  key varchar(64) PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by uuid REFERENCES "user" (id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO app_setting (key, value) VALUES
  ('punishment_ladder', '[{"punishment":"suspension","hours":24},{"punishment":"suspension","hours":48},{"punishment":"suspension","hours":720},{"punishment":"ban"}]'),
  ('recording_archive_limit', '10'),
  ('evidence_retention_days', '90'),
  ('deletion_grace_days', '14'),
  ('feature_flags', '{}');

-- Append-only admin audit log. Updates and deletes are rejected by trigger.
CREATE TABLE audit_log (
  id bigserial PRIMARY KEY,
  actor_id uuid REFERENCES "user" (id),
  action varchar(64) NOT NULL,
  target_type varchar(32),
  target_id varchar(64),
  detail jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION audit_log_immutable() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'audit_log is append-only'; END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER audit_log_no_change BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();
