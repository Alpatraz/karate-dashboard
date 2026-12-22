create table if not exists public.karate_state (
 owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 version bigint not null default 1 check (version>0),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<8388608)
);
alter table public.karate_state enable row level security;
revoke all on public.karate_state from public,anon,authenticated;
grant select,insert,update on public.karate_state to authenticated;
create policy karate_owner on public.karate_state for all to authenticated
 using (owner=(select auth.uid())) with check (owner=(select auth.uid()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('karate-media','karate-media',false,50000000,ARRAY['video/mp4','video/quicktime','video/webm','video/x-m4v','video/ogg'])
on conflict(id) do nothing;
create policy karate_video_read on storage.objects for select to authenticated
 using (bucket_id='karate-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy karate_video_write on storage.objects for insert to authenticated
 with check (bucket_id='karate-media' and (storage.foldername(name))[1]=(select auth.uid())::text);