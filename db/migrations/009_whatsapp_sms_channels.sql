-- Multi-channel sending and idempotent dispatch. Additive only.

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS send_whatsapp boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS send_sms boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS short_message_template text,
  -- Round 0 is the first send. Each explicit resend increments it.
  ADD COLUMN IF NOT EXISTS dispatch_round integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS whatsapp_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  channel text NOT NULL DEFAULT 'whatsapp' CHECK (channel = 'whatsapp'),
  dispatch_round integer NOT NULL DEFAULT 0,
  status text NOT NULL,
  error_message text,
  provider_message_id text,
  sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sms_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  channel text NOT NULL DEFAULT 'sms' CHECK (channel = 'sms'),
  dispatch_round integer NOT NULL DEFAULT 0,
  segments integer NOT NULL DEFAULT 1,
  status text NOT NULL,
  error_message text,
  provider_message_id text,
  sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_logs_dispatch_uidx
  ON whatsapp_logs (event_id, channel, contact_id, dispatch_round);
CREATE UNIQUE INDEX IF NOT EXISTS sms_logs_dispatch_uidx
  ON sms_logs (event_id, channel, contact_id, dispatch_round);

-- Existing history may contain duplicate sends, so legacy rows keep a NULL
-- dispatch_round and are excluded from the unique key.
ALTER TABLE email_logs
  ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'email',
  ADD COLUMN IF NOT EXISTS dispatch_round integer;
ALTER TABLE telegram_logs
  ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'telegram',
  ADD COLUMN IF NOT EXISTS dispatch_round integer;

CREATE UNIQUE INDEX IF NOT EXISTS email_logs_dispatch_uidx
  ON email_logs (event_id, channel, contact_id, dispatch_round)
  WHERE dispatch_round IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS telegram_logs_dispatch_uidx
  ON telegram_logs (event_id, channel, contact_id, dispatch_round)
  WHERE dispatch_round IS NOT NULL;
CREATE INDEX IF NOT EXISTS email_logs_event_idx ON email_logs (event_id);
CREATE INDEX IF NOT EXISTS telegram_logs_event_idx ON telegram_logs (event_id);

-- Discord and Slack post once per event, so their key has no contact.
ALTER TABLE discord_logs
  ADD COLUMN IF NOT EXISTS error_message text,
  ADD COLUMN IF NOT EXISTS dispatch_round integer;
ALTER TABLE slack_logs
  ADD COLUMN IF NOT EXISTS error_message text,
  ADD COLUMN IF NOT EXISTS dispatch_round integer;

CREATE UNIQUE INDEX IF NOT EXISTS discord_logs_dispatch_uidx
  ON discord_logs (event_id, dispatch_round) WHERE dispatch_round IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS slack_logs_dispatch_uidx
  ON slack_logs (event_id, dispatch_round) WHERE dispatch_round IS NOT NULL;

-- One holder per event and channel. A lease row survives pooled connections
-- and expires if a function dies mid-send.
CREATE TABLE IF NOT EXISTS channel_dispatch_locks (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  channel text NOT NULL,
  holder uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (event_id, channel)
);
