-- Apple Santé : association limitée à l’écriture des nuits d’un profil.
create table public.kl_apple_pairs (
 owner uuid not null references auth.users(id) on delete cascade,
 profile text not null,
 token_hash bytea not null unique,
 created_at timestamptz not null default now(),
 last_received timestamptz,
 primary key(owner,profile)
);
alter table public.kl_apple_pairs enable row level security;
revoke all on public.kl_apple_pairs from public, anon, authenticated;

create table public.kl_apple_sleep (
 owner uuid not null references auth.users(id) on delete cascade,
 profile text not null,
 sleep_date date not null,
 minutes integer not null check(minutes between 1 and 1080),
 phases jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now(),
 primary key(owner,profile,sleep_date)
);
alter table public.kl_apple_sleep enable row level security;
revoke all on public.kl_apple_sleep from public, anon, authenticated;
grant select on public.kl_apple_sleep to authenticated;
create policy apple_sleep_own_read on public.kl_apple_sleep for select to authenticated using (owner = (select auth.uid()));

create function public.kl_pair_apple(p_profile text) returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); t text;
begin
 if u is null or p_profile is null or length(p_profile) not between 1 and 120 then
  raise exception 'Association invalide';
 end if;
 t := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
 insert into public.kl_apple_pairs(owner,profile,token_hash)
 values(u,p_profile,sha256(convert_to(t,'UTF8')))
 on conflict(owner,profile) do update set token_hash=excluded.token_hash,created_at=now(),last_received=null;
 return t;
end $$;
revoke all on function public.kl_pair_apple(text) from public, anon, authenticated;
grant execute on function public.kl_pair_apple(text) to authenticated;

create function public.kl_unpair_apple(p_profile text) returns void
language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null then raise exception 'Connexion requise'; end if;
 delete from public.kl_apple_pairs where owner=auth.uid() and profile=p_profile;
end $$;
revoke all on function public.kl_unpair_apple(text) from public, anon, authenticated;
grant execute on function public.kl_unpair_apple(text) to authenticated;

create function public.kl_receive_sleep(p_token text, p_date date, p_samples jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare pair public.kl_apple_pairs%rowtype; total integer; phases jsonb;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' or p_date is null
 or p_date < (now() at time zone 'UTC')::date - 8
 or p_date > (now() at time zone 'UTC')::date + 1
 or p_samples is null or jsonb_typeof(p_samples) <> 'array' then
  raise exception 'Données invalides';
 end if;
 if jsonb_array_length(p_samples) not between 1 and 600 then raise exception 'Nombre de mesures invalide'; end if;
 select * into pair from public.kl_apple_pairs
 where token_hash=sha256(convert_to(p_token,'UTF8')) for update;
 if not found then raise exception 'Association invalide'; end if;
 if pair.last_received is not null and pair.last_received > now()-interval '3 seconds' then
  raise exception 'Réessayer dans quelques secondes';
 end if;
 if exists (
  select 1 from jsonb_to_recordset(p_samples) as s(start timestamptz, "end" timestamptz, stage text)
  where s.start is null or s."end" is null or s."end" <= s.start
  or s."end"-s.start > interval '18 hours'
  or s.start < (p_date::timestamp at time zone 'UTC') - interval '18 hours'
  or s."end" > (p_date::timestamp at time zone 'UTC') + interval '36 hours'
  or s.stage is null or s.stage not in ('core','deep','rem','asleep','awake')
 ) then raise exception 'Mesures invalides'; end if;
 with samples as (
  select * from jsonb_to_recordset(p_samples) as s(start timestamptz, "end" timestamptz, stage text)
 ), ranges as (
  select stage,range_agg(tstzrange(start,"end",'[)')) as spans from samples group by stage
 ), lengths as (
  select stage,extract(epoch from upper(r)-lower(r))/60 as mins
  from ranges cross join lateral unnest(spans) as r
 ), all_sleep as (
  select range_agg(tstzrange(start,"end",'[)')) as spans from samples where stage <> 'awake'
 ), sums as (
  select coalesce(sum(extract(epoch from upper(r)-lower(r))/60),0)::integer as n
  from all_sleep cross join lateral unnest(spans) as r
 ), phase_sums as (
  select coalesce(jsonb_object_agg(stage,mins::integer),'{}'::jsonb) as obj
  from (select stage,sum(mins) as mins from lengths group by stage) a
 )
 select sums.n,phase_sums.obj into total,phases from sums,phase_sums;
 if total is null or total not between 1 and 1080 then raise exception 'Durée invalide'; end if;
 insert into public.kl_apple_sleep(owner,profile,sleep_date,minutes,phases,updated_at)
 values(pair.owner,pair.profile,p_date,total,phases,now())
 on conflict(owner,profile,sleep_date) do update set
 minutes=excluded.minutes,phases=excluded.phases,updated_at=now();
 update public.kl_apple_pairs set last_received=now() where owner=pair.owner and profile=pair.profile;
 return true;
end $$;
revoke all on function public.kl_receive_sleep(text,date,jsonb) from public, anon, authenticated;
grant execute on function public.kl_receive_sleep(text,date,jsonb) to anon, authenticated;
