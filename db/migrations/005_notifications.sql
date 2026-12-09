-- In-app notifications inbox (Neon / Postgres).
-- Apply: psql "$DATABASE_URL" -f db/migrations/005_notifications.sql

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  type text not null,
  title text not null,
  message text not null,
  data jsonb,
  is_read boolean not null default false,
  priority text not null default 'normal',
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, is_read)
  where is_read = false;
