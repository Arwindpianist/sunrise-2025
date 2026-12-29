-- Guest availability for the event creator clash check.
-- Additive only. Applied by the owning role (neondb_owner).

ALTER TABLE events ADD COLUMN IF NOT EXISTS template_key text;

CREATE INDEX IF NOT EXISTS contacts_email_lower_idx ON contacts (lower(email));
CREATE INDEX IF NOT EXISTS contacts_telegram_chat_id_idx ON contacts (telegram_chat_id)
  WHERE telegram_chat_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS contact_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  category text NOT NULL CHECK (category IN ('busy', 'travel', 'event')),
  note text CHECK (note IS NULL OR char_length(note) <= 140),
  source text NOT NULL CHECK (source IN ('sunrise_event', 'self_declared', 'calendar')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contact_availability_range_check CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS contact_availability_contact_range_idx
  ON contact_availability (contact_id, start_date, end_date);

-- Active, confirmed consent. Withdrawing deletes this row and the availability rows.
CREATE TABLE IF NOT EXISTS availability_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL UNIQUE REFERENCES contacts(id) ON DELETE CASCADE,
  confirmed_via text NOT NULL CHECK (confirmed_via IN ('email', 'telegram')),
  verified_email text,
  verified_telegram_chat_id text,
  brand_id text NOT NULL DEFAULT 'sunrise' CHECK (brand_id IN ('sunrise', 'sunset')),
  manage_token_hash text NOT NULL UNIQUE,
  notice_version text NOT NULL DEFAULT '2026-12',
  consented_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT availability_consents_identity_check CHECK (
    (confirmed_via = 'email' AND verified_email IS NOT NULL) OR
    (confirmed_via = 'telegram' AND verified_telegram_chat_id IS NOT NULL)
  )
);

-- Unconfirmed opt-ins from public forms. Nothing here is visible to organisers.
CREATE TABLE IF NOT EXISTS availability_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  confirm_via text NOT NULL CHECK (confirm_via IN ('email', 'telegram')),
  destination text NOT NULL,
  ranges jsonb NOT NULL DEFAULT '[]'::jsonb,
  brand_id text NOT NULL DEFAULT 'sunrise' CHECK (brand_id IN ('sunrise', 'sunset')),
  origin text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS availability_requests_destination_idx
  ON availability_requests (destination, created_at DESC);
CREATE INDEX IF NOT EXISTS availability_requests_contact_idx ON availability_requests (contact_id);

CREATE TABLE IF NOT EXISTS guest_calendar_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consent_id uuid NOT NULL REFERENCES availability_consents(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('google', 'microsoft')),
  refresh_token_encrypted text NOT NULL,
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (consent_id, provider)
);

ALTER TABLE availability_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE availability_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_calendar_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_availability ENABLE ROW LEVEL SECURITY;

-- Row level security for organiser reads. neondb_owner bypasses RLS, so the
-- clash API switches to this no-login role inside its transaction.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'clash_reader') THEN
    CREATE ROLE clash_reader NOLOGIN NOBYPASSRLS;
  END IF;
END $$;

GRANT clash_reader TO CURRENT_USER WITH SET TRUE;
GRANT USAGE ON SCHEMA public TO clash_reader;
-- Column-level grant: `note` is never readable by clash_reader.
GRANT SELECT (id, contact_id, start_date, end_date, category, source, created_at)
  ON contact_availability TO clash_reader;

CREATE OR REPLACE FUNCTION clash_owned_contact_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT c.id
  FROM contacts c
  JOIN availability_consents ac ON ac.contact_id = c.id
  WHERE c.user_id = nullif(current_setting('app.user_id', true), '')::uuid
    AND (
      (ac.confirmed_via = 'email' AND lower(c.email) = ac.verified_email) OR
      (ac.confirmed_via = 'telegram' AND c.telegram_chat_id = ac.verified_telegram_chat_id)
    );
$$;

REVOKE ALL ON FUNCTION clash_owned_contact_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION clash_owned_contact_ids() TO clash_reader;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'contact_availability' AND policyname = 'contact_availability_owner_read'
  ) THEN
    CREATE POLICY contact_availability_owner_read ON contact_availability
      FOR SELECT TO clash_reader
      USING (contact_id IN (SELECT clash_owned_contact_ids()));
  END IF;
END $$;

-- Cross-organiser event clashes. Returns only the caller's contact id, the day
-- and a wedding flag. No title, event id or organiser leaves this function.
CREATE OR REPLACE FUNCTION clash_event_commitments(p_contact_ids uuid[], p_from date, p_to date)
RETURNS TABLE (contact_id uuid, day date, is_wedding boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT mine.contact_id,
         ev.day,
         bool_or(coalesce(ev.template_key = 'wedding', ev.title ~* 'wedding'))
  FROM availability_consents mine
  JOIN contacts other ON (
    (mine.verified_email IS NOT NULL AND lower(other.email) = mine.verified_email) OR
    (mine.verified_telegram_chat_id IS NOT NULL AND other.telegram_chat_id = mine.verified_telegram_chat_id)
  )
  JOIN event_contacts ec ON ec.contact_id = other.id
  JOIN LATERAL (
    SELECT e.template_key,
           e.title,
           coalesce((e.metadata->>'local_date')::date, (e.event_date AT TIME ZONE 'UTC')::date) AS day
    FROM events e
    WHERE e.id = ec.event_id
      AND e.user_id = other.user_id
      AND e.status IN ('sent', 'scheduled')
  ) ev ON true
  WHERE mine.contact_id = ANY (p_contact_ids)
    AND mine.contact_id IN (SELECT clash_owned_contact_ids())
    AND ev.day BETWEEN p_from AND p_to
  GROUP BY mine.contact_id, ev.day;
$$;

REVOKE ALL ON FUNCTION clash_event_commitments(uuid[], date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION clash_event_commitments(uuid[], date, date) TO clash_reader;
