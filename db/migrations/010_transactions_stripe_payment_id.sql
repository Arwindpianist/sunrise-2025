-- Idempotent Stripe token credits. Apply on the target Neon branch only.
-- Apply: psql "$DATABASE_URL" -f db/migrations/010_transactions_stripe_payment_id.sql

alter table public.transactions
  add column if not exists stripe_payment_id text;

create unique index if not exists transactions_stripe_payment_id_key
  on public.transactions (stripe_payment_id);
