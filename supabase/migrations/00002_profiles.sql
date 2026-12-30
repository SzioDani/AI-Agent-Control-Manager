-- 00002 - Profili
-- Il profilo viene creato dall'applicazione al primo utilizzo (nessun trigger su auth.users).

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Profilo privato di ogni utente, ospite anonimo o registrato.';

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

drop policy if exists profiles_owner on public.profiles;
create policy profiles_owner on public.profiles
  for all
  using (auth.uid() = id)
  with check (auth.uid() = id);
