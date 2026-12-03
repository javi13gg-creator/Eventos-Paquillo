-- Generic owner-only presentation module. No personal content or owner is seeded here.
begin;
create schema if not exists nav73_private;
revoke all on schema nav73_private from public,anon,authenticated;
create table if not exists nav73_private.owner_account(
 singleton boolean primary key default true check(singleton),
 user_id uuid not null references auth.users(id) on delete cascade
);
create table if not exists nav73_private.draft(
 singleton boolean primary key default true check(singleton),
 data jsonb not null default '{}'::jsonb
);
create table if not exists nav73_private.output(
 room text primary key references public.nav2_state(room),
 token uuid, data jsonb, started_at timestamptz, tv_seen timestamptz
);
insert into nav73_private.output(room) values('rehearsal'),('live') on conflict do nothing;
alter table nav73_private.owner_account enable row level security;
alter table nav73_private.draft enable row level security;
alter table nav73_private.output enable row level security;
revoke all on all tables in schema nav73_private from public,anon,authenticated;

create or replace function public.nav73_allowed() returns boolean language sql stable security definer set search_path='' as $f$
 select auth.uid() is not null and exists(select 1 from nav73_private.owner_account where user_id=auth.uid()) and public.navidad_is_host()
$f$;
revoke all on function public.nav73_allowed() from public,anon;
grant execute on function public.nav73_allowed() to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('nav-private-assets','nav-private-assets',false,52428800,array['audio/mpeg','audio/mp4','audio/wav','audio/x-wav','video/mp4','video/webm','image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- Restrictive rules also protect this bucket against broader permissive policies.
drop policy if exists nav73_private_guard on storage.objects;
create policy nav73_private_guard on storage.objects as restrictive for all to authenticated
using(bucket_id<>'nav-private-assets' or (public.nav73_allowed() and split_part(name,'/',1)=auth.uid()::text))
with check(bucket_id<>'nav-private-assets' or (public.nav73_allowed() and split_part(name,'/',1)=auth.uid()::text));
drop policy if exists nav73_private_anon on storage.objects;
create policy nav73_private_anon on storage.objects as restrictive for all to anon
using(bucket_id<>'nav-private-assets') with check(bucket_id<>'nav-private-assets');
drop policy if exists nav73_private_owner on storage.objects;
create policy nav73_private_owner on storage.objects for all to authenticated
using(bucket_id='nav-private-assets' and public.nav73_allowed() and split_part(name,'/',1)=auth.uid()::text)
with check(bucket_id='nav-private-assets' and public.nav73_allowed() and split_part(name,'/',1)=auth.uid()::text);

create or replace function public.nav73_save(p_data jsonb) returns boolean language plpgsql security definer set search_path='' as $f$
declare k text; v text; mt text; expected text; slides jsonb; item jsonb;
begin
 if not public.nav73_allowed() then raise exception 'Acceso denegado'; end if;
 if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>18000 then raise exception 'Configuración inválida';end if;
 if jsonb_typeof(p_data->'slides') is distinct from 'array' or jsonb_array_length(p_data->'slides') not between 1 and 8 then raise exception 'Entre una y ocho escenas';end if;
 for item in select value from jsonb_array_elements(p_data->'slides') loop
  if jsonb_typeof(item) is distinct from 'string' or length(item#>>'{}')>220 then raise exception 'Texto de escena inválido';end if;
 end loop;
 foreach k in array array['intro','headline','names','date','time','place','footer'] loop
  if coalesce(length(p_data->>k),0)>220 then raise exception 'Texto demasiado largo';end if;
 end loop;
 foreach k in array array['audio','video','photo'] loop
  v:=nullif(p_data->>k,'');if v is null then continue;end if;
  expected:=case when k='photo' then 'image' else k end;
  if split_part(v,'/',1)<>auth.uid()::text then raise exception 'Ruta no autorizada';end if;
  select metadata->>'mimetype' into mt from storage.objects where bucket_id='nav-private-assets' and name=v;
  if mt is null or split_part(mt,'/',1)<>expected then raise exception 'Archivo no disponible';end if;
 end loop;
 insert into nav73_private.draft(singleton,data) values(true,p_data)
 on conflict(singleton) do update set data=excluded.data;
 return true;
end;$f$;
create or replace function public.nav73_read(p_room text,p_screen boolean default false) returns jsonb language plpgsql security definer set search_path='' as $f$
declare o nav73_private.output%rowtype; d jsonb;
begin
 if not public.nav73_allowed() then return null;end if;
 if p_room not in ('rehearsal','live') or p_room is null then return null;end if;
 if p_screen then
  update nav73_private.output set tv_seen=clock_timestamp() where room=p_room returning * into o;
  return jsonb_build_object('token',o.token,'data',o.data,'started_at',o.started_at);
 end if;
 select * into o from nav73_private.output where room=p_room;
 select data into d from nav73_private.draft where singleton;
 return jsonb_build_object('draft',d,'token',o.token,'tv_seen',o.tv_seen,'started_at',o.started_at);
end;$f$;
create or replace function public.nav73_command(p_room text,p_action text) returns boolean language plpgsql security definer set search_path='' as $f$
declare o nav73_private.output%rowtype; d jsonb; opened boolean; ph text; st text;
begin
 if not public.nav73_allowed() then raise exception 'Acceso denegado';end if;
 if p_room is null or p_room not in ('rehearsal','live') then raise exception 'Sala inválida';end if;
 if p_action='stop' then
  update nav73_private.output set token=null,data=null,started_at=null where room=p_room;return true;
 end if;
 if p_action<>'play' or p_action is null then raise exception 'Orden inválida';end if;
 -- Same lock order as the existing timer to avoid a simultaneous automatic launch.
 select is_live into opened from public.nav2_gate where id=1 for update;
 if p_room='live' and not opened then raise exception 'Abre primero la sesión real';end if;
 select phase into ph from public.nav2_state where room=p_room for update;
 select status into st from public.nav6_session where room=p_room for update;
 select * into o from nav73_private.output where room=p_room for update;
 if o.tv_seen is null or o.tv_seen<clock_timestamp()-interval '10 seconds' then raise exception 'Abre la TV de esta sala con tu cuenta';end if;
 if ph='open' or st='playing' then raise exception 'Finaliza primero la prueba activa';end if;
 select data into d from nav73_private.draft where singleton;
 if d is null or jsonb_typeof(d->'slides') is distinct from 'array' then raise exception 'Guarda primero la presentación';end if;
 if st='running' then perform public.nav6_control(p_room,'pause','{}'::jsonb);end if;
 update public.nav4_armed set armed=false where room=p_room and armed;
 perform public.nav7_command(p_room,'stop','');
 perform public.nav7_command(p_room,'stop_sound','');
 update nav73_private.output set token=gen_random_uuid(),data=d,started_at=clock_timestamp() where room=p_room;
 return true;
end;$f$;
create or replace function public.nav73_gate_close() returns trigger language plpgsql security definer set search_path='' as $f$
begin
 if old.is_live and not new.is_live then update nav73_private.output set token=null,data=null,started_at=null where room='live';end if;
 return new;
end;$f$;
drop trigger if exists nav73_gate_close on public.nav2_gate;
create trigger nav73_gate_close after update of is_live on public.nav2_gate for each row execute function public.nav73_gate_close();
revoke all on function public.nav73_save(jsonb),public.nav73_read(text,boolean),public.nav73_command(text,text),public.nav73_gate_close() from public,anon,authenticated;
grant execute on function public.nav73_save(jsonb),public.nav73_read(text,boolean),public.nav73_command(text,text) to authenticated;
commit;
