-- 00003 - Conversazioni e messaggi
-- I messaggi formano un albero (parent_id) per supportare rami, rigenerazioni e varianti.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Nuova conversazione',
  provider text not null default 'custom',
  model text not null default '',
  forked_from_id uuid references public.conversations (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Vincolo necessario per la chiave esterna composita sui messaggi.
alter table public.conversations drop constraint if exists conversations_id_user_key;
alter table public.conversations add constraint conversations_id_user_key unique (id, user_id);

create index if not exists conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);

comment on table public.conversations is 'Conversazioni private dell''utente.';

alter table public.conversations enable row level security;
alter table public.conversations force row level security;

drop policy if exists conversations_owner on public.conversations;
create policy conversations_owner on public.conversations
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  parent_id uuid references public.messages (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null default '',
  provider text,
  model text,
  usage jsonb,
  created_at timestamptz not null default now(),
  -- Un messaggio può appartenere solo a una conversazione dello stesso utente.
  constraint messages_conversation_owner_fk foreign key (conversation_id, user_id)
    references public.conversations (id, user_id) on delete cascade
);

create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at asc);
create index if not exists messages_parent_idx on public.messages (parent_id);

comment on table public.messages is 'Messaggi organizzati ad albero: parent_id identifica il messaggio precedente nel percorso.';

alter table public.messages enable row level security;
alter table public.messages force row level security;

drop policy if exists messages_owner on public.messages;
create policy messages_owner on public.messages
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- updated_at aggiornata automaticamente.
drop trigger if exists conversations_touch_updated_at on public.conversations;
create or replace function public.acm_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger conversations_touch_updated_at
  before update on public.conversations
  for each row execute function public.acm_touch_updated_at();
