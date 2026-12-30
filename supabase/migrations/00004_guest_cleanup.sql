-- 00004 - Pulizia automatica delle sessioni ospiti inattive
-- Le sessioni anonime inactive da 30 giorni vengono rimosse insieme ai loro dati
-- (le chiavi esterne con on delete cascade eliminano conversazioni e messaggi).

create or replace function public.acm_purge_stale_guests(days integer default 30)
returns integer
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  removed integer;
begin
  with stale as (
    select id
    from auth.users
    where is_anonymous = true
      and coalesce(last_sign_in_at, created_at) < now() - make_interval(days => days)
  )
  delete from auth.users where id in (select id from stale);
  get diagnostics removed = row_count;
  return removed;
end;
$$;

comment on function public.acm_purge_stale_guests(integer) is
  'Elimina gli utenti ospiti anonimi inattivi da più di N giorni. Chiamata solo da pg_cron.';

revoke all on function public.acm_purge_stale_guests(integer) from public, anon, authenticated;
grant execute on function public.acm_purge_stale_guests(integer) to postgres;

-- Pianificazione giornaliera (pg_cron è disponibile nel piano gratuito).
create extension if not exists pg_cron with schema cron;

select cron.unschedule('acm-purge-stale-guests') where exists (
  select 1 from cron.job where jobname = 'acm-purge-stale-guests'
);

select cron.schedule(
  'acm-purge-stale-guests',
  '15 3 * * *',
  $$ select public.acm_purge_stale_guests(30); $$
);
