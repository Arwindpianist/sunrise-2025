-- Admin support enquiries (Neon / Postgres).
-- Apply: psql "$DATABASE_URL" -f db/migrations/006_user_enquiries.sql

create table if not exists public.user_enquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  subject text not null,
  message text not null,
  category text not null default 'general',
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'resolved', 'closed')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_enquiries_user_id_idx
  on public.user_enquiries (user_id);

create index if not exists user_enquiries_status_idx
  on public.user_enquiries (status);

create index if not exists user_enquiries_created_at_idx
  on public.user_enquiries (created_at desc);
