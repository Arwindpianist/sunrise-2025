-- PDPA marketing consent. Additive only. Existing users default to not opted in.
-- Apply on review/preview Neon branches only. Do not apply on main until release.

alter table public.users
  add column if not exists marketing_opt_in boolean not null default false,
  add column if not exists marketing_opt_in_at timestamptz,
  add column if not exists marketing_opt_in_source text;

alter table public.users
  drop constraint if exists users_marketing_opt_in_source_check;

alter table public.users
  add constraint users_marketing_opt_in_source_check
  check (
    marketing_opt_in_source is null
    or marketing_opt_in_source in ('register', 'settings')
  );

create index if not exists users_marketing_opt_in_idx
  on public.users (marketing_opt_in)
  where marketing_opt_in = true;
