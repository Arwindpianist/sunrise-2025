-- Web Push subscriptions for in-app / PWA notifications (Neon / Postgres).
-- Apply: psql "$DATABASE_URL" -f db/migrations/007_push_subscriptions.sql

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  endpoint text not null,
  p256dh_key text not null,
  auth_key text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create index if not exists push_subscriptions_user_active_idx
  on public.push_subscriptions (user_id, is_active)
  where is_active = true;
