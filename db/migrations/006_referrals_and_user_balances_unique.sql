-- Referrals table + user_balances.user_id uniqueness for signup ON CONFLICT.
-- Apply: psql "$DATABASE_URL" -f db/migrations/006_referrals_and_user_balances_unique.sql

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.users (id) on delete cascade,
  referred_email text not null,
  status text not null default 'pending'
    check (status in ('pending', 'completed', 'cancelled')),
  tokens_awarded integer not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_referrals_referrer_id
  on public.referrals (referrer_id);

create index if not exists idx_referrals_referred_email
  on public.referrals (lower(referred_email));

create index if not exists idx_referrals_status
  on public.referrals (status);

create unique index if not exists idx_referrals_referrer_email_unique
  on public.referrals (referrer_id, lower(referred_email));

-- Signup uses: insert into user_balances ... on conflict (user_id) do nothing
delete from public.user_balances where user_id is null;

delete from public.user_balances ub
using public.user_balances newer
where ub.user_id = newer.user_id
  and ub.ctid < newer.ctid;

alter table public.user_balances
  alter column user_id set not null;

create unique index if not exists user_balances_user_id_key
  on public.user_balances (user_id);
