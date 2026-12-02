-- LOS JEFES · FASE 4. Ejecutar después de phase3.sql.
-- Archivos privados, programación supervisada y presentación de gala.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('navidad-media','navidad-media',false,26214400,array['image/jpeg','image/png','image/webp','image/gif','audio/mpeg','audio/mp4','audio/wav','audio/x-wav','audio/ogg','audio/webm','video/mp4','video/webm'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- Restrictivos: una política permisiva anterior de otro módulo no puede abrir este bucket.
drop policy if exists nav4_media_restrict on storage.objects;
create policy nav4_media_restrict on storage.objects as restrictive for all to authenticated
using(case when bucket_id='navidad-media' then public.navidad_is_host() else true end)
with check(case when bucket_id='navidad-media' then public.navidad_is_host() else true end);
drop policy if exists nav4_media_anon on storage.objects;
create policy nav4_media_anon on storage.objects as restrictive for all to anon
using(bucket_id<>'navidad-media') with check(bucket_id<>'navidad-media');
drop policy if exists nav4_media_no_update on storage.objects;
create policy nav4_media_no_update on storage.objects as restrictive for update to authenticated
using(bucket_id<>'navidad-media') with check(bucket_id<>'navidad-media');
drop policy if exists nav4_media_no_delete on storage.objects;
create policy nav4_media_no_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'navidad-media');
drop policy if exists nav4_media_select on storage.objects;
create policy nav4_media_select on storage.objects for select to authenticated
using(bucket_id='navidad-media' and public.navidad_is_host());
drop policy if exists nav4_media_insert on storage.objects;
create policy nav4_media_insert on storage.objects for insert to authenticated
with check(bucket_id='navidad-media' and public.navidad_is_host());
-- No se permite sobreescribir ni borrar desde la interfaz.
create table if not exists public.nav4_round_media(
 round_id uuid primary key references public.nav2_rounds(id) on delete cascade,
 object_path text not null, media_kind text not null check(media_kind in ('image','audio','video'))
);
create table if not exists public.nav4_schedule(
 id uuid primary key default gen_random_uuid(),
 room text not null check(room in ('rehearsal','live')),
 due_at timestamptz not null, payload jsonb not null,
 status text not null default 'pending' check(status in ('pending','launched','cancelled','error')),
 launched_at timestamptz, error_message text, created_by uuid references auth.users(id)
);
create table if not exists public.nav4_armed(
 room text primary key check(room in ('rehearsal','live')),
 armed boolean not null default false
);
insert into public.nav4_armed(room) values('rehearsal'),('live') on conflict do nothing;
create or replace function public.nav4_disarm_on_close() returns trigger
language plpgsql security definer set search_path='' as $nav4_disarm$
begin
 if old.is_live and not new.is_live then update public.nav4_armed set armed=false where room='live'; end if;
 return new;
end; $nav4_disarm$;
drop trigger if exists nav4_disarm_on_close on public.nav2_gate;
create trigger nav4_disarm_on_close after update of is_live on public.nav2_gate for each row execute function public.nav4_disarm_on_close();
revoke all on function public.nav4_disarm_on_close() from public,anon,authenticated;
alter table public.nav4_round_media enable row level security;
alter table public.nav4_schedule enable row level security;
alter table public.nav4_armed enable row level security;
revoke all on public.nav4_round_media,public.nav4_schedule,public.nav4_armed from anon,authenticated;
grant select on public.nav4_round_media,public.nav4_schedule,public.nav4_armed to authenticated;
drop policy if exists nav4_round_media_host on public.nav4_round_media;
create policy nav4_round_media_host on public.nav4_round_media for select to authenticated using(public.navidad_is_host());
drop policy if exists nav4_schedule_host on public.nav4_schedule;
create policy nav4_schedule_host on public.nav4_schedule for select to authenticated using(public.navidad_is_host());
drop policy if exists nav4_armed_host on public.nav4_armed;
create policy nav4_armed_host on public.nav4_armed for select to authenticated using(public.navidad_is_host());

create or replace function public.nav4_launch(p_room text,p_payload jsonb) returns void
language plpgsql security definer set search_path='' as $nav4_launch$
declare p text; k text; rid uuid; mt text;
begin
 if not public.navidad_is_host() then raise exception 'Solo los Jefes'; end if;
 if p_room is null or p_room not in ('rehearsal','live') then raise exception 'Sala inválida'; end if;
 p:=nullif(p_payload->>'media_path',''); k:=p_payload->>'media_kind';
 if p is not null then
   if k is null or k not in ('image','audio','video') then raise exception 'Tipo multimedia inválido'; end if;
   select o.metadata->>'mimetype' into mt from storage.objects o where o.bucket_id='navidad-media' and o.name=p;
   if not found or mt is null or split_part(mt,'/',1)<>k then raise exception 'Archivo multimedia no disponible o de tipo incorrecto'; end if;
 end if;
 -- Las funciones originales conservan validaciones, permisos y bloqueo de ronda.
 if p_payload->>'kind' in ('text','buzzer') then
   perform public.nav3_control(p_room,'launch',p_payload);
 else
   perform public.nav2_control(p_room,'launch',p_payload);
 end if;
 if p is not null then
   select round_id into rid from public.nav2_state where room=p_room;
   insert into public.nav4_round_media(round_id,object_path,media_kind) values(rid,p,k);
 end if;
end; $nav4_launch$;

create or replace function public.nav4_schedule_add(p_room text,p_due timestamptz,p_payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $nav4_add$
declare rid uuid;
begin
 if not public.navidad_is_host() then raise exception 'Solo los Jefes'; end if;
 if p_room is null or p_room not in ('rehearsal','live') or p_due is null or p_due<=clock_timestamp() or p_due>clock_timestamp()+interval '60 days' then raise exception 'Fecha de programación inválida'; end if;
 if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>20000 or length(trim(coalesce(p_payload->>'title',''))) not between 1 and 200 or coalesce(p_payload->>'kind','') not in ('vote','quiz','challenge','announcement','text','buzzer','draw') then raise exception 'Prueba inválida'; end if;
 insert into public.nav4_schedule(room,due_at,payload,created_by) values(p_room,p_due,p_payload,auth.uid()) returning id into rid;
 return rid;
end; $nav4_add$;

create or replace function public.nav4_schedule_cancel(p_room text,p_id uuid) returns void
language plpgsql security definer set search_path='' as $nav4_cancel$
begin
 if not public.navidad_is_host() then raise exception 'Solo los Jefes'; end if;
 perform 1 from public.nav2_gate where id=1 for update;
 update public.nav4_schedule set status='cancelled' where id=p_id and room=p_room and status='pending';
 if not found then raise exception 'La prueba ya no está pendiente'; end if;
end; $nav4_cancel$;

create or replace function public.nav4_arm(p_room text,p_enabled boolean) returns void
language plpgsql security definer set search_path='' as $nav4_arm$
begin
 if not public.navidad_is_host() then raise exception 'Solo los Jefes'; end if;
 if p_room is null or p_room not in ('rehearsal','live') or p_enabled is null then raise exception 'Sala inválida'; end if;
 perform 1 from public.nav2_gate where id=1 for update;
 update public.nav4_armed set armed=p_enabled where room=p_room;
end; $nav4_arm$;

create or replace function public.nav4_tick(p_room text) returns boolean
language plpgsql security definer set search_path='' as $nav4_tick$
declare s public.nav2_state%rowtype; q public.nav4_schedule%rowtype; live_open boolean;
begin
 if not public.navidad_is_host() then raise exception 'Solo los Jefes'; end if;
 if p_room is null or p_room not in ('rehearsal','live') then return false; end if;
 -- Evitar bloquear la sala cuando la agenda está desarmada; se vuelve a verificar bajo bloqueo.
 if not exists(select 1 from public.nav4_armed where room=p_room and armed) then return false; end if;
 -- Una sola ejecución por sala, aunque haya varios Jefes/TV conectados.
 select is_live into live_open from public.nav2_gate where id=1 for update;
 if p_room='live' and not live_open then return false; end if;
 if not exists(select 1 from public.nav4_armed where room=p_room and armed) then return false; end if;
 select * into s from public.nav2_state where room=p_room for update;
 -- No pisa pruebas ni resultados: solo se dispara desde la pantalla de espera.
 if s.phase<>'idle' then return false; end if;
 select * into q from public.nav4_schedule where room=p_room and status='pending' and due_at<=clock_timestamp() order by due_at,id limit 1 for update;
 if not found then return false; end if;
 begin
   perform public.nav4_launch(p_room,q.payload);
   update public.nav4_schedule set status='launched',launched_at=clock_timestamp() where id=q.id;
   return true;
 exception when others then
   update public.nav4_schedule set status='error',error_message=left(sqlerrm,500) where id=q.id;
   return false;
 end;
end; $nav4_tick$;

create or replace function public.nav4_ready() returns boolean language sql stable set search_path='' as $nav4_ready$select true$nav4_ready$;
revoke all on function public.nav4_launch(text,jsonb),public.nav4_schedule_add(text,timestamptz,jsonb),public.nav4_schedule_cancel(text,uuid),public.nav4_arm(text,boolean),public.nav4_tick(text),public.nav4_ready() from public,anon;
grant execute on function public.nav4_launch(text,jsonb),public.nav4_schedule_add(text,timestamptz,jsonb),public.nav4_schedule_cancel(text,uuid),public.nav4_arm(text,boolean),public.nav4_tick(text),public.nav4_ready() to authenticated;
commit;
