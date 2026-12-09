-- Ensure user_balances.id auto-generates so inserts can omit id.
-- Apply: psql "$DATABASE_URL" -f db/migrations/007_user_balances_id_default.sql

alter table public.user_balances
  alter column id set default gen_random_uuid();
