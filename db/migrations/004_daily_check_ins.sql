-- Daily check-in streak rewards (Neon / Postgres).
-- Apply: psql "$DATABASE_URL" -f db/migrations/004_daily_check_ins.sql

create table if not exists public.daily_check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  check_in_date date not null,
  streak_day smallint not null check (streak_day between 1 and 7),
  tokens_awarded integer not null check (tokens_awarded > 0),
  created_at timestamptz not null default now(),
  unique (user_id, check_in_date)
);

create index if not exists daily_check_ins_user_created_idx
  on public.daily_check_ins (user_id, created_at desc);
