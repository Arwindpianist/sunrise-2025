-- Brand attribution for events/usage + cross-domain auth handoffs.
-- Run on Neon before deploying dashboard brand switch / statistics.

-- Events: stamp brand at creation (existing rows default to sunrise)
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS brand_id text NOT NULL DEFAULT 'sunrise';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'events_brand_id_check'
  ) THEN
    ALTER TABLE events
      ADD CONSTRAINT events_brand_id_check
      CHECK (brand_id IN ('sunrise', 'sunset'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS events_brand_created_idx
  ON events (brand_id, created_at DESC);

-- Usage ledger metadata (nullable for legacy / non-usage rows)
ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS brand_id text,
  ADD COLUMN IF NOT EXISTS channel text,
  ADD COLUMN IF NOT EXISTS event_id uuid,
  ADD COLUMN IF NOT EXISTS tokens numeric;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'transactions_brand_id_check'
  ) THEN
    ALTER TABLE transactions
      ADD CONSTRAINT transactions_brand_id_check
      CHECK (brand_id IS NULL OR brand_id IN ('sunrise', 'sunset'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'transactions_event_id_fkey'
  ) THEN
    ALTER TABLE transactions
      ADD CONSTRAINT transactions_event_id_fkey
      FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS transactions_brand_type_created_idx
  ON transactions (brand_id, type, created_at DESC)
  WHERE brand_id IS NOT NULL;

-- Ensure channel log tables exist (some Neon restores lacked them)
CREATE TABLE IF NOT EXISTS email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  status text NOT NULL,
  error_message text,
  sent_at timestamptz NOT NULL DEFAULT now(),
  opened_at timestamptz
);

CREATE TABLE IF NOT EXISTS telegram_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  status text NOT NULL,
  error_message text,
  sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS discord_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  webhook_url text,
  message_content text,
  status text NOT NULL DEFAULT 'sent',
  event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS slack_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  webhook_url text,
  channel text,
  message_content text,
  status text NOT NULL DEFAULT 'sent',
  event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Tie Discord / Slack broadcast logs to events for brand joins
ALTER TABLE discord_logs
  ADD COLUMN IF NOT EXISTS event_id uuid;

ALTER TABLE slack_logs
  ADD COLUMN IF NOT EXISTS event_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'discord_logs_event_id_fkey'
  ) THEN
    ALTER TABLE discord_logs
      ADD CONSTRAINT discord_logs_event_id_fkey
      FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE SET NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'slack_logs_event_id_fkey'
  ) THEN
    ALTER TABLE slack_logs
      ADD CONSTRAINT slack_logs_event_id_fkey
      FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS discord_logs_event_id_idx ON discord_logs (event_id)
  WHERE event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS slack_logs_event_id_idx ON slack_logs (event_id)
  WHERE event_id IS NOT NULL;

-- Single-use cross-domain auth handoff codes
CREATE TABLE IF NOT EXISTS auth_handoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  target_origin text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS auth_handoffs_code_hash_uidx ON auth_handoffs (code_hash);
CREATE INDEX IF NOT EXISTS auth_handoffs_expires_at_idx ON auth_handoffs (expires_at);
CREATE INDEX IF NOT EXISTS auth_handoffs_user_id_idx ON auth_handoffs (user_id);
