begin;
create table if not exists public.paqui_christmas (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 image_path text not null unique,
 caption text not null default '' check (char_length(caption) <= 300),
 year integer not null default extract(year from timezone('Europe/Madrid',now()))::integer check (year between 2026 and 2100),
 created_at timestamptz not null default now(),
 check (split_part(image_path,'/',1)=user_id::text)
);
create index if not exists paqui_christmas_year_idx on public.paqui_christmas(year,created_at desc,id);
alter table public.paqui_christmas enable row level security;
revoke all on public.paqui_christmas from anon, authenticated;
grant select, delete on public.paqui_christmas to authenticated;
grant insert (image_path,caption) on public.paqui_christmas to authenticated;
drop policy if exists christmas_read on public.paqui_christmas;
create policy christmas_read on public.paqui_christmas for select to authenticated using (exists (select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active));
drop policy if exists christmas_insert on public.paqui_christmas;
create policy christmas_insert on public.paqui_christmas for insert to authenticated with check (exists (select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active) and user_id=(select auth.uid()));
drop policy if exists christmas_delete on public.paqui_christmas;
create policy christmas_delete on public.paqui_christmas for delete to authenticated using (exists (select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active) and (user_id=(select auth.uid()) or public.paqui_is_admin()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('paquillo-christmas','paquillo-christmas',false,2097152,array['image/jpeg'])
on conflict(id) do update set public=false,file_size_limit=2097152,allowed_mime_types=array['image/jpeg'];
-- Restrictive guards are required because other legacy policies allow broad storage access.
drop policy if exists christmas_guard_select on storage.objects;
create policy christmas_guard_select on storage.objects as restrictive for select to public using (not (bucket_id = 'paquillo-christmas') or (exists (select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active)));
drop policy if exists christmas_guard_insert on storage.objects;
create policy christmas_guard_insert on storage.objects as restrictive for insert to public with check (not (bucket_id = 'paquillo-christmas') or (exists (select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active) and split_part(name, '/', 1) = (select auth.uid())::text));
drop policy if exists christmas_guard_delete on storage.objects;
create policy christmas_guard_delete on storage.objects as restrictive for delete to public using (not (bucket_id = 'paquillo-christmas') or (exists (select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active) and (split_part(name, '/', 1) = (select auth.uid())::text or public.paqui_is_admin())));
drop policy if exists christmas_guard_update on storage.objects;
create policy christmas_guard_update on storage.objects as restrictive for update to public using (not (bucket_id = 'paquillo-christmas') or (false)) with check (not (bucket_id = 'paquillo-christmas'));
drop policy if exists christmas_storage_read on storage.objects;
create policy christmas_storage_read on storage.objects for select to authenticated using (bucket_id = 'paquillo-christmas' and exists (select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active));
drop policy if exists christmas_storage_insert on storage.objects;
create policy christmas_storage_insert on storage.objects for insert to authenticated with check (bucket_id = 'paquillo-christmas' and exists (select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active) and split_part(name, '/', 1) = (select auth.uid())::text);
drop policy if exists christmas_storage_delete on storage.objects;
create policy christmas_storage_delete on storage.objects for delete to authenticated using (bucket_id = 'paquillo-christmas' and exists (select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active) and (split_part(name, '/', 1) = (select auth.uid())::text or public.paqui_is_admin()));
commit;
