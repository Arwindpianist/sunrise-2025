-- One referral reward per referred email. Apply on the target Neon branch only.
-- Apply: psql "$DATABASE_URL" -f db/migrations/011_referrals_referred_email_unique.sql

create unique index if not exists referrals_referred_email_unique
  on public.referrals (lower(referred_email));
