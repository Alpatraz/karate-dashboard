create or replace function public.kl_receive_sleep(p_token text, p_date date, p_samples jsonb) returns boolean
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
 -- Accepter les libellés de Raccourcis en français et les codes existants.
 select coalesce(jsonb_agg(jsonb_set(x,'{stage}',to_jsonb(case lower(btrim(coalesce(x->>'stage','')))
  when 'profond' then 'deep'
  when 'fondamental' then 'core'
  when 'léger' then 'core'
  when 'paradoxal' then 'rem'
  when 'actif' then 'awake'
  when 'éveillé' then 'awake'
  when 'endormi' then 'asleep'
  else lower(btrim(coalesce(x->>'stage',''))) end))), '[]'::jsonb)
 into p_samples from jsonb_array_elements(p_samples) as e(x)
 where lower(btrim(coalesce(x->>'stage',''))) not in ('au lit','in bed');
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
 -- Preserve the original offsets for local clock estimates.
 select phases || jsonb_build_object('_bounds',jsonb_build_object(
  'start',(select x->>'start' from jsonb_array_elements(p_samples) x where x->>'stage' <> 'awake' order by (x->>'start')::timestamptz limit 1),
  'end',(select x->>'end' from jsonb_array_elements(p_samples) x where x->>'stage' <> 'awake' order by (x->>'end')::timestamptz desc limit 1)
 )) into phases;
 if total is null or total not between 1 and 1080 then raise exception 'Durée invalide'; end if;
 insert into public.kl_apple_sleep(owner,profile,sleep_date,minutes,phases,updated_at)
 values(pair.owner,pair.profile,p_date,total,phases,now())
 on conflict(owner,profile,sleep_date) do update set
 minutes=excluded.minutes,phases=excluded.phases,updated_at=now();
 update public.kl_apple_pairs set last_received=now() where owner=pair.owner and profile=pair.profile;
 return true;
end $$;
